import { getSupabaseAdmin, requireAdmin } from "../../lib/supabase.js";
import { normalizeKey } from "../../lib/license.js";

export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ ok: false, message: "Method not allowed" });
  }

  try {
    requireAdmin(req);

    const key = normalizeKey(req.body?.license_key);
    if (!key) return res.status(400).json({ ok: false, message: "Thiếu license_key." });

    const supabase = getSupabaseAdmin();

    const { data: license, error: readError } = await supabase
      .from("licenses")
      .select("*")
      .eq("license_key", key)
      .maybeSingle();

    if (readError) throw readError;
    if (!license) return res.status(404).json({ ok: false, message: "Không tìm thấy License." });

    if (license.hardware_id) {
      await supabase
        .from("device_requests")
        .update({
          status: "pending",
          license_key: null,
          last_seen_at: new Date().toISOString()
        })
        .eq("hardware_id", license.hardware_id);
    }

    const { error } = await supabase
      .from("licenses")
      .update({
        hardware_id: null,
        machine_name: null,
        activated_at: null
      })
      .eq("id", license.id);

    if (error) throw error;

    return res.status(200).json({ ok: true, message: "Đã reset HardwareID." });
  } catch (err) {
    if (err?.statusCode === 401) return res.status(401).json({ ok: false, message: "Unauthorized" });
    console.error(err);
    return res.status(500).json({ ok: false, message: "Server error" });
  }
}
