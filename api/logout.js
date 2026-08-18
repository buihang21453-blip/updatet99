export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ ok: false, message: "Method not allowed" });
  }

  res.setHeader(
    "Set-Cookie",
    "t99_admin_session=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Lax"
  );
  return res.status(200).json({ ok: true });
}
