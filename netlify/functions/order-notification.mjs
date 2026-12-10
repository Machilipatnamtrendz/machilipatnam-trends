
export default async (request) => {
  if (request.method !== "POST") {
    return new Response("Method not allowed", { status: 405 });
  }

  try {
    const apiKey = process.env.RESEND_API_KEY;

    if (!apiKey) {
      return Response.json(
        { error: "Email service is not configured." },
        { status: 500 }
      );
    }

    const order = await request.json();

    if (
      !order.name ||
      !order.phone ||
      !order.address ||
      !Array.isArray(order.items) ||
      order.items.length === 0 ||
      order.items.length > 30
    ) {
      return Response.json(
        { error: "Invalid order details." },
        { status: 400 }
      );
    }

    const safe = (value) =>
      String(value ?? "").replace(/[&<>"']/g, (char) => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
      })[char]);

    const itemRows = order.items.map((item) => `
      <tr>
        <td>${safe(item.name)}</td>
        <td>${Number(item.quantity)}</td>
        <td>₹${Number(item.price).toFixed(2)}</td>
      </tr>
    `).join("");

    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${apiKey}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        from: "Machilipatnam Trends <onboarding@resend.dev>",
        to: ["machilipatnamtrendz@gmail.com"],
        subject: "New customer order - Machilipatnam Trends",
        html: `
          <h2>New Order Received!</h2>
          <p><strong>Customer:</strong> ${safe(order.name)}</p>
          <p><strong>Phone:</strong> ${safe(order.phone)}</p>
          <p><strong>Email:</strong> ${safe(order.email || "Not provided")}</p>
          <p><strong>Address:</strong> ${safe(order.address)}</p>
          <p><strong>Order type:</strong> ${safe(order.orderType)}</p>
          <h3>Products</h3>
          <table border="1" cellpadding="8" cellspacing="0">
            <tr>
              <th>Product</th>
              <th>Quantity</th>
              <th>Price</th>
            </tr>
            ${itemRows}
          </table>
          <h3>Subtotal: ₹${Number(order.subtotal).toFixed(2)}</h3>
          <p>Status: Pending confirmation</p>
        `
      })
    });

    const result = await response.json();

    if (!response.ok) {
      console.error("Resend error:", result);
      return Response.json(
        { error: "Unable to send notification email." },
        { status: 502 }
      );
    }

    return Response.json({ success: true });

  } catch (error) {
    console.error("Notification error:", error);

    return Response.json(
      { error: "Email notification failed." },
      { status: 500 }
    );
  }
};
