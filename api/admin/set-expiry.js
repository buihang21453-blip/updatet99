import { getSupabaseAdmin, requireAdmin } from "../../lib/supabase.js";
import { normalizeKey } from "../../lib/license.js";

export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ ok: false, message: "Method not allowed" });
  }

  try {
    requireAdmin(req);

    const key = normalizeKey(req.body?.license_key);
    const raw = String(req.body?.expires_at || "").trim();

    if (!key || !raw) {
      return res.status(400).json({ ok: false, message: "Thiếu license_key hoặc expires_at." });
    }

    const date = new Date(raw);
    if (Number.isNaN(date.getTime())) {
      return res.status(400).json({ ok: false, message: "Ngày hết hạn không hợp lệ." });
    }

    const supabase = getSupabaseAdmin();
    const { error } = await supabase
      .from("licenses")
      .update({
        expires_at: date.toISOString(),
        is_active: true,
        revoked_at: null
      })
      .eq("license_key", key);

    if (error) throw error;

    return res.status(200).json({
      ok: true,
      expires_at: date.toISOString(),
      message: "Đã cập nhật ngày hết hạn."
    });
  } catch (err) {
    if (err?.statusCode === 401) return res.status(401).json({ ok: false, message: "Unauthorized" });
    console.error(err);
    return res.status(500).json({ ok: false, message: "Server error" });
  }
}
