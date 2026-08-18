import { getSupabaseAdmin } from "../lib/supabase.js";

export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ ok: false, message: "Method not allowed" });
  }

  try {
    const hardwareId = String(req.body?.hardware_id || "").trim();
    const machineName = String(req.body?.machine_name || "").trim().slice(0, 100);

    // Client gửi SHA-256 uppercase 64 ký tự.
    if (!/^[A-F0-9]{64}$/.test(hardwareId)) {
      return res.status(400).json({ ok: false, message: "HardwareID không hợp lệ." });
    }

    const supabase = getSupabaseAdmin();
    const now = new Date().toISOString();

    const { data: existing, error: readError } = await supabase
      .from("device_requests")
      .select("*")
      .eq("hardware_id", hardwareId)
      .maybeSingle();

    if (readError) throw readError;

    if (!existing) {
      const { data, error } = await supabase
        .from("device_requests")
        .insert({
          hardware_id: hardwareId,
          machine_name: machineName || null,
          status: "pending",
          first_seen_at: now,
          last_seen_at: now
        })
        .select()
        .single();

      if (error) throw error;

      return res.status(200).json({
        ok: true,
        status: data.status,
        license_key: data.license_key || null
      });
    }

    const patch = {
      machine_name: machineName || existing.machine_name || null,
      last_seen_at: now
    };

    const { data, error } = await supabase
      .from("device_requests")
      .update(patch)
      .eq("id", existing.id)
      .select()
      .single();

    if (error) throw error;

    return res.status(200).json({
      ok: true,
      status: data.status,
      license_key: data.license_key || null
    });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ ok: false, message: "Server error" });
  }
}
