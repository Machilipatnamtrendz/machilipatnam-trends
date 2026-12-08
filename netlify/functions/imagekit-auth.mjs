import { createHmac, randomUUID } from "node:crypto";

export default async (req) => {
  if (req.method !== "POST") {
    return new Response("Method not allowed", { status: 405 });
  }

  try {
    const authHeader = req.headers.get("authorization");
    const idToken = authHeader?.startsWith("Bearer ")
      ? authHeader.slice(7)
      : null;

    if (!idToken) {
      return new Response("Unauthorized", { status: 401 });
    }

    const apiKey = process.env["FIREBASE_" + "API_KEY"];
    const adminUid = process.env.FIREBASE_ADMIN_UID;
    const privateKey = process.env.IMAGEKIT_PRIVATE_KEY;

    if (!apiKey || !adminUid || !privateKey) {
      return new Response("Server configuration missing", {
        status: 500
      });
    }

    const verifyResponse = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${apiKey}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ idToken })
      }
    );

    if (!verifyResponse.ok) {
      return new Response("Invalid login", { status: 401 });
    }

    const userData = await verifyResponse.json();
    const user = userData.users?.[0];

    if (!user || user.localId !== adminUid || user.disabled === true) {
      return new Response("Admin access required", { status: 403 });
    }

    const token = randomUUID();
    const expire = Math.floor(Date.now() / 1000) + 300;

    const signature = createHmac("sha1", privateKey)
      .update(token + expire)
      .digest("hex");

    return Response.json({ token, expire, signature });

  } catch (error) {
    return new Response("Upload authorization failed", {
      status: 500
    });
  }
};
