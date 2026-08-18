import { getSupabaseAdmin, requireAdmin } from "../../lib/supabase.js";
import { normalizeKey } from "../../lib/license.js";

export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ ok: false, message: "Method not allowed" });
  }

  try {
    requireAdmin(req);

    const key = normalizeKey(req.body?.license_key);
    if (!key) {
      return res.status(400).json({ ok: false, message: "Missing license_key" });
    }

    const supabase = getSupabaseAdmin();
    const { error } = await supabase
      .from("licenses")
      .update({ is_active: false, revoked_at: new Date().toISOString() })
      .eq("license_key", key);

    if (error) throw error;

    return res.status(200).json({ ok: true, message: "Đã thu hồi license." });
  } catch (err) {
    if (err.statusCode === 401) {
      return res.status(401).json({ ok: false, message: "Unauthorized" });
    }
    console.error(err);
    return res.status(500).json({ ok: false, message: "Server error" });
  }
}
