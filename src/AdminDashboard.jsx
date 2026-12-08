import React, { useState } from "react";
import { signOut } from "firebase/auth";
import {
  addDoc,
  collection,
  serverTimestamp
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
      <h3>Admin Product Dashboard</h3>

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
          <option>Sarees</option>
          <option>Kurtis</option>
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

      {message && <p>{message}</p>}
    </div>
  );
}
