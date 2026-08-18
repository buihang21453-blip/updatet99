import { getSupabaseAdmin, requireAdmin } from "../../lib/supabase.js";

export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ ok: false, message: "Method not allowed" });
  }

  try {
    requireAdmin(req);

    const hwid = String(req.body?.hardware_id || "").trim();
    if (!/^[A-F0-9]{64}$/.test(hwid)) {
      return res.status(400).json({ ok: false, message: "HardwareID không hợp lệ." });
    }

    const supabase = getSupabaseAdmin();
    const { error } = await supabase
      .from("device_requests")
      .update({ status: "blocked", last_seen_at: new Date().toISOString() })
      .eq("hardware_id", hwid);

    if (error) throw error;
    return res.status(200).json({ ok: true });
  } catch (err) {
    if (err.statusCode === 401) {
      return res.status(401).json({ ok: false, message: "Unauthorized" });
    }
    console.error(err);
    return res.status(500).json({ ok: false, message: "Server error" });
  }
}
