import { getSupabaseAdmin, requireAdmin } from "../../lib/supabase.js";
import { generateLicenseKey } from "../../lib/license.js";

export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ ok: false, message: "Method not allowed" });
  }

  try {
    requireAdmin(req);

    const { days = 30, note = "", customer_name = "" } = req.body || {};
    const durationDays = Math.max(1, Math.min(Number(days) || 30, 3650));

    const expiresAt = new Date(Date.now() + durationDays * 86400000).toISOString();
    const licenseKey = generateLicenseKey();

    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from("licenses")
      .insert({
        license_key: licenseKey,
        customer_name,
        note,
        expires_at: expiresAt,
        is_active: true
      })
      .select()
      .single();

    if (error) throw error;

    return res.status(200).json({
      ok: true,
      license_key: data.license_key,
      expires_at: data.expires_at
    });
  } catch (err) {
    if (err.statusCode === 401) {
      return res.status(401).json({ ok: false, message: "Unauthorized" });
    }
    console.error(err);
    return res.status(500).json({ ok: false, message: "Server error" });
  }
}
