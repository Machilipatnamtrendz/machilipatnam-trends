import 'dotenv/config';
import crypto from 'node:crypto';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import Razorpay from 'razorpay';
import { createClient } from '@supabase/supabase-js';
import { z } from 'zod';

const required = ['SUPABASE_URL','SUPABASE_SERVICE_ROLE_KEY','RAZORPAY_KEY_ID','RAZORPAY_KEY_SECRET','RAZORPAY_WEBHOOK_SECRET'];
for (const name of required) if (!process.env[name]) throw new Error(`Missing environment variable: ${name}`);

const supabase = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, {
  auth: { persistSession: false, autoRefreshToken: false }
});
const razorpay = new Razorpay({ key_id: process.env.RAZORPAY_KEY_ID, key_secret: process.env.RAZORPAY_KEY_SECRET });
const app = express();
app.disable('x-powered-by');
app.use(helmet());
app.use(cors({ origin: (process.env.FRONTEND_ORIGIN || '').split(',').map(x => x.trim()).filter(Boolean), methods: ['GET','POST'], allowedHeaders: ['Content-Type'] }));
app.use('/api', rateLimit({ windowMs: 60_000, limit: 60, standardHeaders: 'draft-7', legacyHeaders: false }));

// Webhooks must receive the exact raw bytes for signature verification.
app.post('/api/payments/razorpay-webhook', express.raw({ type: 'application/json', limit: '1mb' }), async (req, res) => {
  try {
    const signature = req.header('x-razorpay-signature') || '';
    const expected = crypto.createHmac('sha256', process.env.RAZORPAY_WEBHOOK_SECRET).update(req.body).digest('hex');
    if (!safeEqual(signature, expected)) return res.status(400).send('Invalid webhook signature');
    const event = JSON.parse(req.body.toString('utf8'));
    if (event.event === 'payment.captured') {
      const payment = event.payload?.payment?.entity;
      const gatewayOrderId = payment?.order_id;
      if (gatewayOrderId) {
        const { error } = await supabase.from('orders').update({ status: 'paid', razorpay_payment_id: payment.id, paid_at: new Date().toISOString() }).eq('razorpay_order_id', gatewayOrderId).in('status', ['pending','payment_verification_pending']);
        if (error) throw error;
      }
    } else if (event.event === 'payment.failed') {
      const payment = event.payload?.payment?.entity;
      if (payment?.order_id) await supabase.from('orders').update({ status: 'payment_failed' }).eq('razorpay_order_id', payment.order_id).in('status', ['pending','payment_verification_pending']);
    }
    return res.json({ received: true });
  } catch (err) {
    console.error('Webhook processing error:', err.message);
    return res.status(500).send('Webhook processing failed');
  }
});
app.use(express.json({ limit: '100kb' }));

const checkoutSchema = z.object({
  customer: z.object({
    name: z.string().trim().min(2).max(100),
    phone: z.string().trim().regex(/^[6-9]\d{9}$/),
    email: z.string().trim().email().max(254).optional().or(z.literal('')),
    address: z.string().trim().min(10).max(1000)
  }),
  mode: z.enum(['Retail','Wholesale']),
  items: z.array(z.object({ productId: z.number().int().positive(), quantity: z.number().int().min(1).max(100) })).min(1).max(30)
});

app.get('/api/health', (_req, res) => res.json({ ok: true }));

// Public catalogue endpoint: only active products and safe fields are returned.
app.get('/api/products', async (_req, res) => {
  const { data, error } = await supabase.from('products')
    .select('id,sku,name,category,description,image_url,retail_price,wholesale_price,wholesale_min_qty,stock_quantity,active')
    .eq('active', true).order('name');
  if (error) return res.status(500).json({ error: 'Could not load products' });
  return res.json({ products: data });
});

app.post('/api/checkout/create-order', async (req, res) => {
  const parsed = checkoutSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Please check the customer details and cart.' });
  try {
    const { customer, mode, items } = parsed.data;
    const combined = new Map();
    for (const item of items) combined.set(item.productId, (combined.get(item.productId) || 0) + item.quantity);
    const ids = [...combined.keys()];
    const { data: products, error: productError } = await supabase.from('products')
      .select('id,sku,name,retail_price,wholesale_price,wholesale_min_qty,stock_quantity,active')
      .in('id', ids).eq('active', true);
    if (productError) throw productError;
    if (!products || products.length !== ids.length) return res.status(400).json({ error: 'One or more products are unavailable.' });

    const orderItems = [];
    let totalRupees = 0;
    for (const product of products) {
      const quantity = combined.get(product.id);
      if (quantity > product.stock_quantity) return res.status(409).json({ error: `${product.name} has only ${product.stock_quantity} in stock.` });
      if (mode === 'Wholesale' && quantity < product.wholesale_min_qty) {
        return res.status(400).json({ error: `${product.name} requires a wholesale minimum of ${product.wholesale_min_qty} units.` });
      }
      const unitPrice = Number(mode === 'Wholesale' ? product.wholesale_price : product.retail_price);
      if (!Number.isFinite(unitPrice) || unitPrice <= 0) throw new Error(`Invalid configured price for product ${product.id}`);
      totalRupees += unitPrice * quantity;
      orderItems.push({ product_id: product.id, sku: product.sku, product_name: product.name, quantity, unit_price: unitPrice });
    }
    // Add delivery/tax here only after your business rules are confirmed and displayed to the customer.
    const amountPaise = Math.round(totalRupees * 100);
    if (amountPaise < 100) return res.status(400).json({ error: 'Order total is below the gateway minimum.' });

    const { data: order, error: insertError } = await supabase.from('orders').insert({
      customer_name: customer.name, customer_phone: customer.phone, customer_email: customer.email || null,
      shipping_address: customer.address, mode, subtotal: totalRupees, total: totalRupees, currency: 'INR', status: 'pending'
    }).select('id').single();
    if (insertError) throw insertError;
    const { error: itemsError } = await supabase.from('order_items').insert(orderItems.map(item => ({ ...item, order_id: order.id })));
    if (itemsError) throw itemsError;

    const gatewayOrder = await razorpay.orders.create({ amount: amountPaise, currency: 'INR', receipt: `mt_${order.id}`, notes: { internal_order_id: String(order.id), mode } });
    const { error: updateError } = await supabase.from('orders').update({ razorpay_order_id: gatewayOrder.id }).eq('id', order.id);
    if (updateError) throw updateError;
    return res.status(201).json({ internalOrderId: order.id, razorpayOrderId: gatewayOrder.id, amount: amountPaise, currency: 'INR', keyId: process.env.RAZORPAY_KEY_ID, customer: { name: customer.name, email: customer.email || '', contact: customer.phone } });
  } catch (err) {
    console.error('Create order error:', err.message);
    return res.status(500).json({ error: 'We could not start checkout. Please try again.' });
  }
});

app.post('/api/checkout/verify-payment', async (req, res) => {
  const schema = z.object({ internalOrderId: z.string().uuid(), razorpay_order_id: z.string().min(5).max(100), razorpay_payment_id: z.string().min(5).max(100), razorpay_signature: z.string().min(20).max(200) });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Invalid payment verification request.' });
  const { internalOrderId, razorpay_order_id, razorpay_payment_id, razorpay_signature } = parsed.data;
  try {
    const { data: order, error } = await supabase.from('orders').select('id,status,razorpay_order_id').eq('id', internalOrderId).single();
    if (error || !order || order.razorpay_order_id !== razorpay_order_id) return res.status(400).json({ error: 'Order could not be verified.' });
    const expected = crypto.createHmac('sha256', process.env.RAZORPAY_KEY_SECRET).update(`${razorpay_order_id}|${razorpay_payment_id}`).digest('hex');
    if (!safeEqual(razorpay_signature, expected)) return res.status(400).json({ error: 'Payment signature is invalid.' });
    // Signature verifies the checkout response; webhook/payment API reconciliation is still required before dispatch.
    const { error: updateError } = await supabase.from('orders').update({ razorpay_payment_id: razorpay_payment_id, status: 'payment_verification_pending' }).eq('id', internalOrderId).neq('status', 'paid');
    if (updateError) throw updateError;
    return res.json({ ok: true, status: 'payment_verification_pending', message: 'Payment response received. Wait for server confirmation before dispatch.' });
  } catch (err) {
    console.error('Payment verification error:', err.message);
    return res.status(500).json({ error: 'Could not verify payment. Contact support if money was deducted.' });
  }
});

function safeEqual(a, b) {
  const left = Buffer.from(String(a)); const right = Buffer.from(String(b));
  return left.length === right.length && crypto.timingSafeEqual(left, right);
}

const port = Number(process.env.PORT || 4242);
app.listen(port, () => console.log(`Machilipatnam Trends API listening on ${port}`));
