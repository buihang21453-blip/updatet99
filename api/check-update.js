import { getSupabaseAdmin } from "../lib/supabase.js";
import { validateLicense } from "../lib/license.js";

export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ ok: false, message: "Method not allowed" });
  }

  try {
    const { license_key, hardware_id, machine_name } = req.body || {};

    const validation = await validateLicense({
      licenseKey: license_key,
      hardwareId: hardware_id,
      bindIfEmpty: false,
      machineName: machine_name
    });

    if (!validation.ok) {
      return res.status(403).json(validation);
    }

    const supabase = getSupabaseAdmin();

    const { data: update, error } = await supabase
      .from("pes_updates")
      .select("*")
      .eq("is_active", true)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (error) throw error;

    if (!update) {
      return res.status(404).json({
        ok: false,
        code: "NO_UPDATE",
        message: "Server chưa có bản EDIT để cập nhật."
      });
    }

    const bucket = process.env.T99_T99_SUPABASE_BUCKET || "pes-updates";
    const ttl = Number(process.env.T99_T99_SIGNED_URL_TTL_SECONDS || 300);

    const { data: signed, error: signedError } = await supabase.storage
      .from(bucket)
      .createSignedUrl(update.storage_path, ttl);

    if (signedError) throw signedError;

    return res.status(200).json({
      ok: true,
      license: {
        expires_at: validation.license.expires_at
      },
      update: {
        version: update.version,
        notes: update.notes || "",
        sha256: update.sha256,
        size_bytes: update.size_bytes,
        download_url: signed.signedUrl,
        signed_url_expires_in: ttl
      }
    });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ ok: false, message: "Server error" });
  }
}
