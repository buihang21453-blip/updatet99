import { getSupabaseAdmin, requireAdmin } from "../../lib/supabase.js";
import { generateLicenseKey } from "../../lib/license.js";

export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ ok: false, message: "Method not allowed" });
  }

  try {
    requireAdmin(req);

    const {
      days = 30,
      note = "",
      customer_name = "",
      hardware_id = null
    } = req.body || {};

    const durationDays = Math.max(1, Math.min(Number(days) || 30, 3650));
    const expiresAt = new Date(Date.now() + durationDays * 86400000).toISOString();
    const licenseKey = generateLicenseKey();
    const hwid = hardware_id ? String(hardware_id).trim() : null;

    if (hwid && !/^[A-F0-9]{64}$/.test(hwid)) {
      return res.status(400).json({ ok: false, message: "HardwareID không hợp lệ." });
    }

    const supabase = getSupabaseAdmin();

    let machineName = null;
    let deviceCustomerName = null;
    if (hwid) {
      const { data: device, error: deviceError } = await supabase
        .from("device_requests")
        .select("*")
        .eq("hardware_id", hwid)
        .maybeSingle();

      if (deviceError) throw deviceError;
      if (device) {
        machineName = device.machine_name || null;
        deviceCustomerName = device.customer_name || null;
      }
    }

    const { data, error } = await supabase
      .from("licenses")
      .insert({
        license_key: licenseKey,
        customer_name: String(customer_name || deviceCustomerName || machineName || "").trim(),
        note,
        expires_at: expiresAt,
        is_active: true,
        hardware_id: hwid,
        machine_name: machineName,
        activated_at: hwid ? new Date().toISOString() : null
      })
      .select()
      .single();

    if (error) throw error;

    if (hwid) {
      const { error: markError } = await supabase
        .from("device_requests")
        .upsert({
          hardware_id: hwid,
          customer_name: String(customer_name || deviceCustomerName || machineName || "").trim() || null,
          machine_name: machineName,
          status: "licensed",
          license_key: licenseKey,
          last_seen_at: new Date().toISOString()
        }, { onConflict: "hardware_id" });

      if (markError) throw markError;
    }

    return res.status(200).json({
      ok: true,
      license_key: data.license_key,
      expires_at: data.expires_at,
      hardware_id: data.hardware_id
    });
  } catch (err) {
    if (err.statusCode === 401) {
      return res.status(401).json({ ok: false, message: "Unauthorized" });
    }
    console.error(err);
    return res.status(500).json({ ok: false, message: "Server error" });
  }
}
