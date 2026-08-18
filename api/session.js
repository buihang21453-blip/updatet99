import { requireAdmin } from "../lib/supabase.js";

export default async function handler(req, res) {
  if (req.method !== "GET") {
    return res.status(405).json({ ok: false, message: "Method not allowed" });
  }

  try {
    requireAdmin(req);
    return res.status(200).json({ ok: true });
  } catch (err) {
    return res.status(401).json({ ok: false });
  }
}
