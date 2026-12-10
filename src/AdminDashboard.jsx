import React, { useEffect, useState } from "react";
import { signOut } from "firebase/auth";
import {
  addDoc,
  collection,
  serverTimestamp,
  onSnapshot,
  updateDoc,
deleteDoc,
doc,
runTransaction
} from "firebase/firestore";
import { auth, db } from "./firebase";

export default function AdminDashboard({ onLogout }) {
  const [name, setName] = useState("");
  const [category, setCategory] = useState("Jewellery");
  const [description, setDescription] = useState("");
  const [price, setPrice] = useState("");
  const [stock, setStock] = useState("");
  const [photo, setPhoto] = useState(null);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [products, setProducts] = useState([]);
  const [orders, setOrders] = useState([]);

useEffect(() => {
  const unsubscribe = onSnapshot(
    collection(db, "products"),
    (snapshot) => {
      setProducts(
        snapshot.docs.map((item) => ({
          id: item.id,
          ...item.data()
        }))
      );
    },
    (error) => {
      console.error(error);
      setMessage("Unable to load products.");
    }
  );

  return () => unsubscribe();
}, []);
  
useEffect(() => {
  const unsubscribe = onSnapshot(
    collection(db, "orders"),
    (snapshot) => {
      const orderList = snapshot.docs.map((item) => ({
        id: item.id,
        ...item.data()
      }));

      orderList.sort((a, b) => {
        const dateA = a.createdAt?.toMillis?.() || 0;
        const dateB = b.createdAt?.toMillis?.() || 0;
        return dateB - dateA;
      });

      setOrders(orderList);
    },
    (error) => {
      console.error(error);
      setMessage("Unable to load customer orders.");
    }
  );

  return () => unsubscribe();
}, []);
  
const confirmOrder = async (order) => {
  if (order.status !== "pending") {
    setMessage("This order has already been processed.");
    return;
  }

  if (!window.confirm(`Confirm order from ${order.name}? Stock will be reduced.`)) {
    return;
  }

  try {
    await runTransaction(db, async (transaction) => {
      const orderRef = doc(db, "orders", order.id);
      const orderSnapshot = await transaction.get(orderRef);

      if (!orderSnapshot.exists() || orderSnapshot.data().status !== "pending") {
        throw new Error("This order has already been processed.");
      }
      
const rejectOrder = async (order) => {
  if (order.status !== "pending") {
    setMessage("This order has already been processed.");
    return;
  }

  if (!window.confirm(`Reject order from ${order.name}?`)) {
    return;
  }

  try {
    await runTransaction(db, async (transaction) => {
      const orderRef = doc(db, "orders", order.id);
      const orderSnapshot = await transaction.get(orderRef);

      if (!orderSnapshot.exists() || orderSnapshot.data().status !== "pending") {
        throw new Error("This order has already been processed.");
      }

      transaction.update(orderRef, {
        status: "rejected",
        rejectedAt: serverTimestamp()
      });
    });

    setMessage("Order rejected. Product stock remains unchanged.");
  } catch (error) {
    console.error(error);
    setMessage(error.message || "Unable to reject order.");
  }
};


      const productUpdates = [];

      for (const item of order.items) {
        const productRef = doc(db, "products", item.productId);
        const productSnapshot = await transaction.get(productRef);

        if (!productSnapshot.exists()) {
          throw new Error(`${item.name} is not available in inventory.`);
        }

        const currentStock = Number(productSnapshot.data().stock || 0);
        const quantity = Number(item.quantity);

        if (!Number.isInteger(quantity) || quantity <= 0 || currentStock < quantity) {
          throw new Error(`Insufficient stock for ${item.name}. Available: ${currentStock}.`);
        }

        productUpdates.push({
          ref: productRef,
          stock: currentStock - quantity
        });
      }

      productUpdates.forEach((product) => {
        transaction.update(product.ref, {
          stock: product.stock,
          status: product.stock > 0 ? "active" : "sold_out"
        });
      });

      transaction.update(orderRef, {
        status: "confirmed",
        confirmedAt: serverTimestamp()
      });
    });

    setMessage("Order confirmed and stock updated successfully!");
  } catch (error) {
    console.error(error);
    setMessage(error.message || "Unable to confirm order.");
  }
};


  const addProduct = async (e) => {
    e.preventDefault();
    setMessage("");

    if (!photo) {
      setMessage("Please select a product photo.");
      return;
    }

    if (!auth.currentUser) {
      setMessage("Please log in again.");
      return;
    }

    setLoading(true);

    try {
      const idToken = await auth.currentUser.getIdToken();

      const authResponse = await fetch(
        "/.netlify/functions/imagekit-auth",
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${idToken}`
          }
        }
      );

      if (!authResponse.ok) {
        throw new Error("Image authorization failed.");
      }

      const credentials = await authResponse.json();

      const formData = new FormData();
      formData.append("file", photo);
      formData.append("fileName", photo.name);
      formData.append("publicKey", import.meta.env.VITE_IMAGEKIT_PUBLIC_KEY);
      formData.append("token", credentials.token);
      formData.append("expire", credentials.expire);
      formData.append("signature", credentials.signature);

      const imageResponse = await fetch(
        "https://upload.imagekit.io/api/v1/files/upload",
        {
          method: "POST",
          body: formData
        }
      );

      const imageData = await imageResponse.json();

      if (!imageResponse.ok || !imageData.url) {
        throw new Error("Image upload failed.");
      }

      const quantity = Number(stock);
      const productPrice = Number(price);

      await addDoc(collection(db, "products"), {
        name: name.trim(),
        category,
        description: description.trim(),
        price: productPrice,
        stock: quantity,
        status: quantity > 0 ? "active" : "sold_out",
        imageUrl: imageData.url,
        createdAt: serverTimestamp()
      });

      setMessage("Product added successfully!");
      setName("");
      setDescription("");
      setPrice("");
      setStock("");
      setPhoto(null);
      e.target.reset();

    } catch (error) {
      console.error(error);
      setMessage(error.message || "Unable to add product.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{
      maxWidth: "600px",
      margin: "30px auto",
      padding: "20px",
      fontFamily: "Arial"
    }}>
      
<h2>Machilipatnam Trends</h2>

<h3>Customer Orders ({orders.length})</h3>

<div style={{
  display: "grid",
  gridTemplateColumns: "repeat(2, 1fr)",
  gap: "10px",
  margin: "20px 0"
}}>
  <div style={{ padding: "15px", background: "#fff3e0", borderRadius: "8px" }}>
    <h3>{orders.filter(o => o.status === "pending").length}</h3>
    <p>Pending Orders</p>
  </div>

  <div style={{ padding: "15px", background: "#e8f5e9", borderRadius: "8px" }}>
    <h3>{orders.filter(o => o.status === "confirmed").length}</h3>
    <p>Confirmed Orders</p>
  </div>
</div>

<h3>Admin Product Dashboard</h3>

      <div style={{
  display: "grid",
  gridTemplateColumns: "repeat(2, 1fr)",
  gap: "10px",
  margin: "20px 0"
}}>
  <div style={{ padding: "15px", background: "#f3e8eb", borderRadius: "8px" }}>
    <h3>{products.length}</h3>
    <p>Total Products</p>
  </div>

  <div style={{ padding: "15px", background: "#e8f5e9", borderRadius: "8px" }}>
    <h3>{products.filter(p => p.status === "active" && p.visibility !== "hidden").length}</h3>
    <p>Active Products</p>
  </div>

  <div style={{ padding: "15px", background: "#fff3e0", borderRadius: "8px" }}>
    <h3>{products.filter(p => p.status === "sold_out").length}</h3>
    <p>Sold Out</p>
  </div>

  <div style={{ padding: "15px", background: "#eeeeee", borderRadius: "8px" }}>
    <h3>{products.filter(p => p.visibility === "hidden").length}</h3>
    <p>Hidden Products</p>
  </div>

  <div style={{ padding: "15px", background: "#e3f2fd", borderRadius: "8px", gridColumn: "span 2" }}>
    <h3>{products.reduce((total, p) => total + (Number(p.stock) || 0), 0)}</h3>
    <p>Total Stock Quantity</p>
  </div>
</div>

      <button
  onClick={async () => {
    await signOut(auth);
    onLogout();
  }}
>
  Logout
</button>

      <hr />

      <h3>Add New Product</h3>

      <form onSubmit={addProduct}>
        <p>Product Name</p>
        <input
          value={name}
          onChange={e => setName(e.target.value)}
          required
          style={{ width: "100%", padding: "10px" }}
        />

        <p>Category</p>
        <select
  value={category}
  onChange={e => setCategory(e.target.value)}
  style={{ width: "100%", padding: "10px" }}
>
  <option>Jewellery</option>
  <option>Bangles</option>
  <option>Necklaces</option>
  <option>Earrings</option>
  <option>Bridal</option>
  <option>Accessories</option>
</select>

        <p>Description</p>
        <textarea
          value={description}
          onChange={e => setDescription(e.target.value)}
          style={{ width: "100%", padding: "10px" }}
        />

        <p>Price (₹)</p>
        <input
          type="number"
          min="0.01"
          step="0.01"
          value={price}
          onChange={e => setPrice(e.target.value)}
          required
          style={{ width: "100%", padding: "10px" }}
        />

        <p>Available Stock</p>
        <input
          type="number"
          min="0"
          step="1"
          value={stock}
          onChange={e => setStock(e.target.value)}
          required
          style={{ width: "100%", padding: "10px" }}
        />

        <p>Product Photo</p>
        <input
          type="file"
          accept="image/*"
          onChange={e => setPhoto(e.target.files[0] || null)}
          required
        />

        <br /><br />

        <button
          type="submit"
          disabled={loading}
          style={{
            width: "100%",
            padding: "14px",
            background: "#722f37",
            color: "white",
            border: "none",
            borderRadius: "6px"
          }}
        >
          {loading ? "Uploading..." : "Upload and Add Product"}
        </button>
      </form>
      <hr />

<h3>Manage Products</h3>
    
<div style={{ marginBottom: "25px" }}>
  {orders.length === 0 ? (
    <p>No customer orders received yet.</p>
  ) : (
    orders.map((order) => (
      <div
        key={order.id}
        style={{
          border: "1px solid #ddd",
          padding: "15px",
          marginBottom: "15px",
          borderRadius: "10px",
          background: "#fff"
        }}
      >
        <h4>Order #{order.id.slice(0, 8)}</h4>

        <p><strong>Customer:</strong> {order.name}</p>
        <p><strong>Phone:</strong> {order.phone}</p>
        <p><strong>Email:</strong> {order.email || "Not provided"}</p>
        <p><strong>Address:</strong> {order.address}</p>
        <p><strong>Order type:</strong> {order.orderType}</p>

        <h4>Ordered Products</h4>

        {order.items?.map((item, index) => (
          <p key={index}>
            {item.name} — Qty: {item.quantity} — ₹{item.price}
          </p>
        ))}

        <h4>Subtotal: ₹{order.subtotal}</h4>

        <p>
          <strong>Status:</strong>{" "}
          {order.status?.toUpperCase()}
          {order.status === "pending" && (
  <div style={{ display: "flex", gap: "10px", margin: "15px 0" }}>
    <button onClick={() => confirmOrder(order)}>
      Confirm Order
    </button>

    <button onClick={() => rejectOrder(order)}>
      Reject Order
    </button>
  </div>
)}
        </p>

        <small>
          {order.createdAt?.toDate
            ? order.createdAt.toDate().toLocaleString("en-IN")
            : "Date pending"}
        </small>
      </div>
    ))
  )}
</div>

{products.length === 0 ? (
  <p>No products added yet.</p>
) : (
  products.map((product) => (
    <div
      key={product.id}
      style={{
        border: "1px solid #ddd",
        padding: "14px",
        marginBottom: "12px",
        borderRadius: "8px"
      }}
    >
      <h4>{product.name}</h4>
      {product.imageUrl && (
  <img
    src={product.imageUrl}
    alt={product.name}
    style={{
      width: "120px",
      height: "120px",
      objectFit: "contain",
      border: "1px solid #ddd",
      borderRadius: "8px",
      background: "#fff",
      marginBottom: "10px"
    }}
  />
)}
      <input
  type="file"
  accept="image/*"
  onChange={async (e) => {
    const newPhoto = e.target.files?.[0];
    if (!newPhoto) return;

    try {
      setMessage("Uploading replacement photo...");

      const idToken = await auth.currentUser.getIdToken();

      const authResponse = await fetch(
        "/.netlify/functions/imagekit-auth",
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${idToken}`
          }
        }
      );

      if (!authResponse.ok) {
        throw new Error("Image authorization failed.");
      }

      const credentials = await authResponse.json();

      const formData = new FormData();
      formData.append("file", newPhoto);
      formData.append("fileName", newPhoto.name);
      formData.append("publicKey", import.meta.env.VITE_IMAGEKIT_PUBLIC_KEY);
      formData.append("token", credentials.token);
      formData.append("expire", credentials.expire);
      formData.append("signature", credentials.signature);

      const imageResponse = await fetch(
        "https://upload.imagekit.io/api/v1/files/upload",
        {
          method: "POST",
          body: formData
        }
      );

      const imageData = await imageResponse.json();

      if (!imageResponse.ok || !imageData.url) {
        throw new Error("Image upload failed.");
      }

      await updateDoc(doc(db, "products", product.id), {
        imageUrl: imageData.url
      });

      setMessage("Product photo replaced successfully!");
    } catch (error) {
      setMessage(error.message || "Unable to replace photo.");
    } finally {
      e.target.value = "";
    }
  }}
/>

      <p>Category: {product.category}</p>
      <p>Price: ₹{product.price}</p>
      <p>Stock: {product.stock}</p>
      <p>Status: {product.status}</p>
      <button
  onClick={async () => {
    const name = window.prompt("Product name:", product.name);
    if (name === null || !name.trim()) return;

    const category = window.prompt("Category:", product.category);
    if (category === null || !category.trim()) return;

    const description = window.prompt(
      "Description:",
      product.description || ""
    );
    if (description === null) return;

    const price = window.prompt("Selling price:", String(product.price));
    if (price === null) return;

    const amount = Number(price);

    if (!Number.isFinite(amount) || amount <= 0) {
      setMessage("Please enter a valid price.");
      return;
    }

    await updateDoc(doc(db, "products", product.id), {
      name: name.trim(),
      category: category.trim(),
      description: description.trim(),
      price: amount
    });

    setMessage("Product details updated successfully.");
  }}
>
  Edit Details
</button>
      {product.status === "active" ? (
        <button
          onClick={async () => {
            await updateDoc(doc(db, "products", product.id), {
              stock: 0,
              status: "sold_out"
            });
            setMessage("Product marked as sold out.");
          }}
        >
          Mark Sold Out
        </button>
      ) : (
        <button
          onClick={async () => {
            await updateDoc(doc(db, "products", product.id), {
              stock: 1,
              status: "active"
            });
            setMessage("Product is active again. Stock set to 1.");
          }}
        >
          Reactivate
        </button>
      )}
            <button
        onClick={async () => {
          const action = product.visibility === "hidden" ? "show" : "hide";

if (!window.confirm(`Are you sure you want to ${action} ${product.name}?`)) {
  return;
}
          const newStatus =
            product.visibility === "hidden" ? "active" : "hidden";

          await updateDoc(doc(db, "products", product.id), {
            visibility: newStatus
          });

          setMessage(
            newStatus === "hidden"
              ? "Product hidden from customers."
              : "Product visible to customers again."
          );
        }}
      >
        {product.visibility === "hidden" ? "Show Product" : "Hide Product"}
      </button>

      {" "}

      <button
        onClick={async () => {
          if (window.confirm(`Are you sure you want to permanently delete ${product.name}?`)) {
            await deleteDoc(doc(db, "products", product.id));
            setMessage("Product deleted.");
          }
        }}
        style={{ color: "red" }}
      >
        Delete
      </button>
    </div>
  ))
)}
      {message && <p>{message}</p>}
    </div>
  );
}
