// Integration helper for the React storefront. This is not wired into the demo checkout yet.
// Call startSecureCheckout({ customer, mode, cartItems, onMessage }) from your checkout submit handler.

function loadRazorpayCheckout() {
  return new Promise((resolve, reject) => {
    if (window.Razorpay) return resolve(true);
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.onload = () => resolve(true);
    script.onerror = () => reject(new Error('Could not load secure payment checkout.'));
    document.body.appendChild(script);
  });
}

export async function startSecureCheckout({ customer, mode, cartItems, onMessage }) {
  // Send product IDs + quantities only. The server must calculate prices from its database.
  const items = cartItems.map(item => ({ productId: Number(item.id), quantity: Number(item.qty) }));
  const createResponse = await fetch(`${import.meta.env.VITE_API_BASE_URL}/api/checkout/create-order`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ customer, mode, items })
  });
  const order = await createResponse.json();
  if (!createResponse.ok) throw new Error(order.error || 'Unable to start checkout.');
  await loadRazorpayCheckout();

  return new Promise((resolve, reject) => {
    const checkout = new window.Razorpay({
      key: order.keyId, order_id: order.razorpayOrderId, amount: order.amount,
      currency: order.currency, name: 'Machilipatnam Trends',
      description: mode === 'Wholesale' ? 'Wholesale order' : 'Retail order',
      prefill: order.customer,
      theme: { color: '#713b35' },
      handler: async response => {
        try {
          const verifyResponse = await fetch(`${import.meta.env.VITE_API_BASE_URL}/api/checkout/verify-payment`, {
            method: 'POST', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ internalOrderId: order.internalOrderId, ...response })
          });
          const result = await verifyResponse.json();
          if (!verifyResponse.ok) throw new Error(result.error || 'Payment verification failed.');
          onMessage?.('Payment submitted. Please wait for server confirmation before dispatch.');
          resolve(result);
        } catch (error) { reject(error); }
      },
      modal: { ondismiss: () => reject(new Error('Payment window closed. Your order may still be pending.')) }
    });
    checkout.on('payment.failed', () => onMessage?.('Payment failed or was not completed. Check your order status before retrying.'));
    checkout.open();
  });
}
