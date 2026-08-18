import { makeAdminSession } from "../lib/supabase.js";

export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ ok: false, message: "Method not allowed" });
  }

  try {
    const password = String(req.body?.password || "");
    const expected = process.env.T99_WEB_PASSWORD || "111111";

    if (password !== expected) {
      return res.status(401).json({ ok: false, message: "Sai mật khẩu." });
    }

    const maxAge = 30 * 24 * 60 * 60;
    const token = makeAdminSession(30);

    res.setHeader(
      "Set-Cookie",
      `t99_admin_session=${encodeURIComponent(token)}; Path=/; Max-Age=${maxAge}; HttpOnly; Secure; SameSite=Lax`
    );

    return res.status(200).json({ ok: true, remember_days: 30 });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ ok: false, message: "Server error" });
  }
}
