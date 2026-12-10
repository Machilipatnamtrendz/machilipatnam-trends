import React, { useEffect, useMemo, useState } from "react";
import { createRoot } from "react-dom/client";
import AdminLogin from "./AdminLogin";
import AdminDashboard from "./AdminDashboard";
import { addDoc, collection, onSnapshot, query as firestoreQuery, serverTimestamp, where } from "firebase/firestore";
import { db } from "./firebase";
import { Search, ShoppingBag, Menu, Heart, ChevronDown, Sparkles, Truck, ShieldCheck, PackageCheck, X, Plus, Minus } from "lucide-react";
import "./styles.css";

const products = [
  { id: 1, name: "Traditional Gold-Finish Necklace Set", category: "Jewellery", price: 1299, wholesale: 850, tag: "Bestseller", tone: "gold", symbol: "✧" },
  { id: 2, name: "Temple-Style Jhumka Earrings", category: "Earrings", price: 499, wholesale: 290, tag: "New", tone: "rose", symbol: "❋" },
  { id: 3, name: "Classic Imitation Bangles Set", category: "Bangles", price: 699, wholesale: 420, tag: "Popular", tone: "green", symbol: "◉" },
  { id: 4, name: "Bridal Jewellery Combo", category: "Bridal", price: 2499, wholesale: 1750, tag: "Festive pick", tone: "wine", symbol: "✺" },
  { id: 5, name: "Everyday Fashion Earrings", category: "Earrings", price: 299, wholesale: 160, tag: "", tone: "peach", symbol: "✿" },
  { id: 6, name: "Fashion Hair Accessories Set", category: "Accessories", price: 349, wholesale: 190, tag: "", tone: "yellow", symbol: "❋" }
];
const categories = ["All", "Jewellery", "Bangles", "Earrings", "Bridal", "Accessories"];
const money = n => "₹" + n.toLocaleString("en-IN");
const whatsappNumber = "918179124648";
const whatsappLink = (message = "Hi, I'm interested in your products. Please share the details.") =>
  `https://wa.me/${whatsappNumber}?text=${encodeURIComponent(message)}`;

function App() {
  const [adminUser, setAdminUser] = useState(null);
  const [showAdminLogin, setShowAdminLogin] = useState(false);
  const [category, setCategory] = useState("All");
  const [query, setQuery] = useState("");
  const [mode, setMode] = useState("Retail");
  const [cart, setCart] = useState([]);
  const [cartOpen, setCartOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [notice, setNotice] = useState("");
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [orderLoading, setOrderLoading] = useState(false);
  const [customer, setCustomer] = useState({ name: "", phone: "", address: "", email: "" });
  const [firebaseProducts, setFirebaseProducts] = useState([]);
  useEffect(() => {
  const productsQuery = query(
  collection(db, "products"),
  where("status", "==", "active")
);

const unsubscribe = onSnapshot(productsQuery, (snapshot) => {
  const items = snapshot.docs
    .map((doc) => ({
      id: doc.id,
      ...doc.data(),
      wholesale: doc.data().wholesale ?? doc.data().price
    }))
    .filter((product) => product.visibility !== "hidden");

  setFirebaseProducts(items);
});

return () => unsubscribe();
}, []);
  
const allProducts = [...products, ...firebaseProducts];

const filtered = useMemo(() => allProducts.filter(p =>
  (category === "All" || p.category === category) &&
  (p.name.toLowerCase().includes(query.toLowerCase()) ||
   p.category.toLowerCase().includes(query.toLowerCase()))
), [category, query, firebaseProducts]);
  const totalCount = cart.reduce((n, item) => n + item.qty, 0);
  const total = cart.reduce((n, item) => n + item.qty * (mode === "Wholesale" ? item.wholesale : item.price), 0);
  const add = product => {
    setCart(old => {
      const found = old.find(x => x.id === product.id);
      return found ? old.map(x => x.id === product.id ? { ...x, qty: x.qty + 1 } : x) : [...old, { ...product, qty: 1 }];
    });
    setNotice(`${product.name} added to bag`);
    setTimeout(() => setNotice(""), 2400);
  };
  const changeQty = (id, delta) => setCart(old => old.map(x => x.id === id ? { ...x, qty: x.qty + delta } : x).filter(x => x.qty > 0));
  
const submitOrder = async (e) => {
  e.preventDefault();

  if (orderLoading) return;

  if (cart.length === 0) {
    setNotice("Your shopping bag is empty.");
    return;
  }

  const phone = customer.phone.replace(/\D/g, "");

  if (phone.length !== 10) {
    setNotice("Please enter a valid 10-digit mobile number.");
    return;
  }

  setOrderLoading(true);

  try {
    const orderItems = cart.map((item) => ({
      productId: String(item.id),
      name: item.name,
      category: item.category,
      price: Number(mode === "Wholesale" ? item.wholesale : item.price),
      quantity: Number(item.qty)
    }));

    await addDoc(collection(db, "orders"), {
      name: customer.name.trim(),
      phone,
      email: customer.email.trim(),
      address: customer.address.trim(),
      items: orderItems,
      subtotal: Number(total),
      orderType: mode,
      status: "pending",
      createdAt: serverTimestamp()
    });

    setCart([]);
    setCheckoutOpen(false);
    setNotice("Your order request has been submitted! We will contact you to confirm it.");
    setCustomer({ name: "", phone: "", address: "", email: "" });
  } catch (error) {
    console.error("Order submission failed:", error);
    setNotice("We couldn't submit your order. Please try again.");
  } finally {
    setOrderLoading(false);
  }
};

  if (showAdminLogin && !adminUser) {
  return (
    <AdminLogin
      onLogin={(user) => {
        setAdminUser(user);
        setShowAdminLogin(false);
      }}
    />
  );
}
  if (adminUser) {
  return (
    <AdminDashboard
      onLogout={() => setAdminUser(null)}
    />
  );
}
  return <div className="app">
    {!adminUser && (
  <button
    onClick={() => setShowAdminLogin(true)}
    style={{
      position: "fixed",
      top: "12px",
      right: "12px",
      zIndex: 9999,
      padding: "8px 14px",
      background: "#722f37",
      color: "#fff",
      border: "none",
      borderRadius: "6px",
      cursor: "pointer"
    }}
  >
    Admin Login
  </button>
)}
    <div className="announcement">Inspired by Machilipatnam • Traditional style, everyday prices • Shipping across India</div>
    <header className="header">
      <button className="icon-btn mobile-menu" aria-label="Open menu" onClick={() => setMenuOpen(!menuOpen)}><Menu /></button>
      <a className="brand" href="#" onClick={e => {e.preventDefault(); setCategory("All"); window.scrollTo({top:0,behavior:"smooth"});}}>
        <span className="brand-mark">MT</span><span><strong>Machilipatnam</strong><small>T R E N D S</small></span>
      </a>
      
<nav className={menuOpen ? "nav nav-open" : "nav"}>
  <a href="#shop" onClick={() => setMenuOpen(false)}>Shop all</a>
  <a href="#shop" onClick={() => {setCategory("Jewellery");setMenuOpen(false)}}>Jewellery</a>
  <a href="#shop" onClick={() => {setCategory("Bridal");setMenuOpen(false)}}>Bridal edit</a>
  <a href="#wholesale" onClick={() => setMenuOpen(false)}>Wholesale</a>
  <a href="#about" onClick={() => setMenuOpen(false)}>About Us</a>
</nav>

      <div className="header-actions">
        <label className="search-box"><Search size={17}/><input aria-label="Search products" value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search styles..."/></label>
        <button className="bag-btn" onClick={() => setCartOpen(true)} aria-label="Open shopping bag"><ShoppingBag size={19}/><span>Bag</span><b>{totalCount}</b></button>
      </div>
    </header>

    <main>
      <section className="hero">
        <div className="hero-copy">
  <div className="eyebrow"><Sparkles size={15}/> ROOTED IN TRADITION</div>

  <h1>Tradition you love.<br/><em>Jewellery that tells your story.</em></h1>

  <p>Discover beautiful imitation jewellery inspired by the timeless artistry of Machilipatnam and Chilakalapudi. Explore traditional necklaces, bangles, earrings, bridal collections and fashion accessories.</p>

  <div className="hero-actions">
    <a className="primary-btn" href="#shop">Explore jewellery <span>↗</span></a>
    <a className="text-link" href="#wholesale">Buying for your store? →</a>
  </div>
  <div className="hero-note">
  <span className="tiny-flower">✳</span> Retail and wholesale enquiries welcome
</div>
</div>

<div className="hero-art" aria-label="Decorative jewellery-inspired artwork">
  <div className="art-circle circle-one"></div>
  <div className="art-circle circle-two"></div>
  <div className="hero-sun">✺</div>
  <div className="hero-necklace">◦<br/>◦<br/>◦<br/>✧</div>
  <div className="art-label">
    <span>THE JEWELLERY EDIT</span>
    <strong>Made to be<br/>remembered.</strong>
  </div>
  <div className="art-caption">INDIAN CRAFT · MODERN MOOD</div>
</div>
</section>

  <div className="hero-note"><span className="tiny-flower">✳</span> Retail and wholesale enquiries welcome</div>
</div>
      </section>

      <section className="trust-row">
        <div><Truck/><span><strong>Pan-India shipping</strong><small>Delivery options at checkout</small></span></div>
        <div><ShieldCheck/><span><strong>Carefully selected styles</strong><small>Quality checked before dispatch</small></span></div>
        <div><PackageCheck/><span><strong>Wholesale friendly</strong><small>Bulk order enquiries welcome</small></span></div>
      </section>

      <section className="shop-section" id="shop">
        <div className="section-heading"><div><span className="eyebrow">FIND YOUR NEXT FAVOURITE</span><h2>Shop the collection</h2><p>Little details. Big celebration energy.</p></div>
          <div className="mode-switch" aria-label="Shopping mode"><button className={mode==="Retail"?"active":""} onClick={()=>setMode("Retail")}>Retail</button><button className={mode==="Wholesale"?"active":""} onClick={()=>setMode("Wholesale")}>Wholesale</button></div>
        </div>
        {mode === "Wholesale" && <div className="wholesale-banner" id="wholesale"><strong>Buying for a boutique or store?</strong><span>Wholesale prices are sample prices for this demo. Confirm minimum quantities and final rates with the store before launch.</span></div>}
        <div className="category-tabs">{categories.map(c=><button key={c} className={category===c?"selected":""} onClick={()=>setCategory(c)}>{c}</button>)}</div>
        <div className="results-line"><span>{filtered.length} styles to explore</span><span>Prices shown in INR · {mode.toLowerCase()} view</span></div>
        <div className="product-grid">
          {filtered.map((p,i)=><article className="product-card" key={p.id}>
            <div className={`product-image tone-${p.tone}`}>
              {p.tag && <span className="product-tag">{p.tag}</span>}<button className="heart-btn" aria-label={`Save ${p.name}`} onClick={()=>setNotice("Wishlist will be available when customer accounts are added.")}><Heart size={17}/></button>
              {p.imageUrl ? (
  <img
    src={p.imageUrl}
    alt={p.name}
    style={{
      width: "100%",
      height: "100%",
      objectFit: "contain",
      background: "#fff"
    }}
  />
) : (
  <div className="product-art">
    <span className="ornament">{p.symbol}</span>
    <span className="ornament-small">{p.symbol}　{p.symbol}</span>
  </div>
)}
              <span className="image-label">MACHILIPATNAM TRENDS</span>
            </div>
            <div className="product-info"><span className="product-category">{p.category}</span><h3>{p.name}</h3><div className="product-bottom"><div><strong>{money(mode==="Wholesale"?p.wholesale:p.price)}</strong>{mode==="Wholesale"&&<small>per unit · indicative</small>}</div><button className="add-btn" onClick={()=>add(p)} aria-label={`Add ${p.name} to bag`}><Plus size={17}/></button></div></div>
          </article>)}
        </div>
        {filtered.length===0 && <div className="empty-state">No styles found. Try another search or category.</div>}
      </section>
        <section className="about-section" id="about">
  <div className="about-content">
    <span className="eyebrow">OUR STORY · OUR HERITAGE</span>

    <h2>Celebrating the beauty of tradition.</h2>

    <p>
      Machilipatnam Trends brings you beautiful imitation jewellery
      inspired by the rich artistic heritage of Machilipatnam and
      Chilakalapudi.
    </p>

    <p>
      From elegant necklaces and traditional bangles to statement
      earrings, bridal jewellery and fashion accessories, we bring
      together styles that make every occasion special.
    </p>

    <p>
      Whether you are shopping for yourself or buying for your
      boutique, we welcome both retail and wholesale enquiries
      across India.
    </p>

    <strong>Machilipatnam Trends — Tradition, beauty and timeless style.</strong>
  </div>
</section>

      <section className="story-section">
        <div className="story-symbol">✺</div><div><span className="eyebrow">A LITTLE LOCAL LOVE</span><h2>From Machilipatnam,<br/><em>for your everyday celebrations.</em></h2><p>Our vision is to bring beautiful imitation jewellery and accessories inspired by the rich heritage of Machilipatnam and Chilakalapudi to customers across India.</p> </div><a className="outline-btn" href={whatsappLink("Hi, I am interested in a product from Machilipatnam Trends. Please share the details.")} target="_blank" rel="noopener noreferrer">Ask about a product on WhatsApp ↗</a>
      </section>
      <section className="wholesale-cta" id="wholesale-cta"><div><span className="eyebrow">FOR RESELLERS & BOUTIQUES</span><h2>Stock styles your customers will love.</h2><p>Planning a bulk order? Share the product types and quantities you need to request a wholesale quote.</p></div><a className="primary-btn" href={whatsappLink("Hi, I am interested in wholesale orders from Machilipatnam Trends. Please share pricing and minimum quantities.")} target="_blank" rel="noopener noreferrer">Request wholesale pricing ↗</a></section>
    </main>

    
    
<footer>
  <a className="brand footer-brand" href="#">
    <span className="brand-mark">MT</span>
    <span>
      <strong>Machilipatnam</strong>
      <small>T R E N D S</small>
    </span>
  </a>

  <p>Traditional inspiration. Your personal style.</p>

  <small>© {new Date().getFullYear()} Machilipatnam Trends. All rights reserved.</small>

  <div className="footer-links">
    <a href="#shop">Shop</a>
    <a href="#wholesale">Wholesale</a>
    <a href="#about">About Us</a>
    <a href={whatsappLink("Hi, I would like to contact Machilipatnam Trends.")} target="_blank" rel="noopener noreferrer">WhatsApp</a>
  </div>
</footer>

      <a
      href={whatsappLink()}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Chat with Machilipatnam Trends on WhatsApp"
      style={{
        position: "fixed",
        right: "20px",
        bottom: "85px",
        zIndex: 99999,
        display: "flex",
        alignItems: "center",
        gap: "8px",
        backgroundColor: "#25D366",
        color: "#ffffff",
        padding: "15px 20px",
        borderRadius: "40px",
        fontSize: "16px",
        fontWeight: "bold",
        textDecoration: "none",
        boxShadow: "0 4px 12px rgba(0,0,0,0.25)"
      }}
    >
      <span>☏</span>
      <span>WhatsApp</span>
    </a>

    {notice && <div className="toast" role="status">{notice}<button onClick={()=>setNotice("")} aria-label="Dismiss"><X size={15}/></button></div>}
    {cartOpen && <div className="overlay" onClick={()=>setCartOpen(false)}><aside className="cart-drawer" onClick={e=>e.stopPropagation()}><div className="drawer-head"><div><span className="eyebrow">YOUR SELECTION</span><h2>Shopping bag ({totalCount})</h2></div><button className="icon-btn" onClick={()=>setCartOpen(false)} aria-label="Close bag"><X/></button></div>
      {cart.length===0 ? <div className="cart-empty"><ShoppingBag size={34}/><h3>Your bag is waiting</h3><p>Add a few favourite styles to get started.</p><button className="primary-btn" onClick={()=>setCartOpen(false)}>Explore collection</button></div> :
      <><div className="cart-items">{cart.map(item=><div className="cart-item" key={item.id}><div className={`mini-art tone-${item.tone}`}>{item.symbol}</div><div className="cart-item-detail"><strong>{item.name}</strong><span>{money(mode==="Wholesale"?item.wholesale:item.price)}</span><div className="qty"><button onClick={()=>changeQty(item.id,-1)} aria-label="Decrease quantity"><Minus size={13}/></button><span>{item.qty}</span><button onClick={()=>changeQty(item.id,1)} aria-label="Increase quantity"><Plus size={13}/></button></div></div></div>)}</div><div className="cart-summary"><div><span>Subtotal</span><strong>{money(total)}</strong></div><small>Shipping and final charges are confirmed before payment.</small><button className="primary-btn full" onClick={()=>{setCartOpen(false);setCheckoutOpen(true)}}>Continue to checkout ↗</button></div></>}
    </aside></div>}

    {checkoutOpen && <div className="overlay" onClick={()=>setCheckoutOpen(false)}><section className="checkout-modal" onClick={e=>e.stopPropagation()}><div className="drawer-head"><div><span className="eyebrow">ALMOST THERE</span><h2>Checkout details</h2></div><button className="icon-btn" onClick={()=>setCheckoutOpen(false)} aria-label="Close checkout"><X/></button></div><p className="checkout-warning">
  Submit your order request here. We will contact you to confirm availability and delivery details. Payment is not collected on this website.
</p><form onSubmit={submitOrder}>{e.preventDefault();setNotice("Demo only — connect an order backend and payment gateway before accepting orders.");setCheckoutOpen(false);}}><label>Full name<input required value={customer.name} onChange={e=>setCustomer({...customer,name:e.target.value})} placeholder="Your name"/></label><label>Phone number<input required inputMode="tel" value={customer.phone} onChange={e=>setCustomer({...customer,phone:e.target.value})} placeholder="10-digit mobile number"/></label><label>Email (optional)<input type="email" value={customer.email} onChange={e=>setCustomer({...customer,email:e.target.value})} placeholder="you@example.com"/></label><label>Delivery address<textarea required value={customer.address} onChange={e=>setCustomer({...customer,address:e.target.value})} placeholder="House, street, city, state and PIN code"/></label><div className="checkout-total"><span>Order subtotal</span><strong>{money(total)}</strong></div><button className="primary-btn full" type="submit" disabled={orderLoading}>
  {orderLoading ? "Submitting order..." : "Place order"}
</button> </form></section></div>}

  </div>;
}
createRoot(document.getElementById("root")).render(<App />);
