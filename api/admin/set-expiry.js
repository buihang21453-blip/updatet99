import { getSupabaseAdmin, requireAdmin } from "../../lib/supabase.js";
import { normalizeKey } from "../../lib/license.js";

export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ ok: false, message: "Method not allowed" });
  }

  try {
    requireAdmin(req);

    const key = normalizeKey(req.body?.license_key);
    const permanent = req.body?.permanent === true;
    const raw = req.body?.expires_at;

    if (!key) {
      return res.status(400).json({ ok: false, message: "Thiếu license_key." });
    }

    let expiresAt = null;

    if (!permanent) {
      const value = String(raw || "").trim();
      if (!value) {
        return res.status(400).json({ ok: false, message: "Thiếu expires_at." });
      }

      const date = new Date(value);
      if (Number.isNaN(date.getTime())) {
        return res.status(400).json({ ok: false, message: "Ngày hết hạn không hợp lệ." });
      }

      expiresAt = date.toISOString();
    }

    const supabase = getSupabaseAdmin();

    const { data: license, error: readError } = await supabase
      .from("licenses")
      .select("*")
      .eq("license_key", key)
      .maybeSingle();

    if (readError) throw readError;
    if (!license) {
      return res.status(404).json({ ok: false, message: "Không tìm thấy License." });
    }

    const { error } = await supabase
      .from("licenses")
      .update({
        expires_at: expiresAt,
        is_active: true,
        revoked_at: null
      })
      .eq("id", license.id);

    if (error) throw error;

    if (license.hardware_id) {
      await supabase
        .from("device_requests")
        .update({
          status: "licensed",
          license_key: key,
          last_seen_at: new Date().toISOString()
        })
        .eq("hardware_id", license.hardware_id);
    }

    return res.status(200).json({
      ok: true,
      permanent,
      expires_at: expiresAt,
      message: permanent ? "Đã đặt Vĩnh viễn." : "Đã cập nhật thời hạn."
    });
  } catch (err) {
    if (err?.statusCode === 401) {
      return res.status(401).json({ ok: false, message: "Unauthorized" });
    }
    console.error(err);
    return res.status(500).json({ ok: false, message: "Server error" });
  }
}
