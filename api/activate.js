import { validateLicense } from "../lib/license.js";

export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ ok: false, message: "Method not allowed" });
  }

  try {
    const { license_key, hardware_id, machine_name } = req.body || {};

    const result = await validateLicense({
      licenseKey: license_key,
      hardwareId: hardware_id,
      bindIfEmpty: true,
      machineName: machine_name
    });

    if (!result.ok) {
      const status = result.code === "INVALID_KEY" ? 404 : 403;
      return res.status(status).json(result);
    }

    return res.status(200).json({
      ok: true,
      message: "Kích hoạt thành công.",
      license: {
        expires_at: result.license.expires_at,
        hardware_id: result.license.hardware_id
      }
    });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ ok: false, message: "Server error" });
  }
}
