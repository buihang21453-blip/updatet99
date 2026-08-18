import { getSupabaseAdmin, requireAdmin } from "../../lib/supabase.js";

export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ ok: false, message: "Method not allowed" });
  }

  try {
    requireAdmin(req);

    const hardwareId = String(req.body?.hardware_id || "").trim();
    const licenseKey = String(req.body?.license_key || "").trim();

    if (!hardwareId && !licenseKey) {
      return res.status(400).json({ ok: false, message: "Thiếu hardware_id hoặc license_key." });
    }

    const supabase = getSupabaseAdmin();

    let hwid = hardwareId;

    // Nếu chỉ có key, lấy HWID trước.
    if (!hwid && licenseKey) {
      const { data: lic, error: licReadError } = await supabase
        .from("licenses")
        .select("hardware_id")
        .eq("license_key", licenseKey)
        .maybeSingle();

      if (licReadError) throw licReadError;
      hwid = lic?.hardware_id || "";
    }

    // Xóa license theo key hoặc HWID.
    if (licenseKey) {
      const { error } = await supabase
        .from("licenses")
        .delete()
        .eq("license_key", licenseKey);
      if (error) throw error;
    } else if (hwid) {
      const { error } = await supabase
        .from("licenses")
        .delete()
        .eq("hardware_id", hwid);
      if (error) throw error;
    }

    // Xóa device request.
    if (hwid) {
      const { error } = await supabase
        .from("device_requests")
        .delete()
        .eq("hardware_id", hwid);
      if (error) throw error;
    }

    return res.status(200).json({ ok: true, message: "Đã xóa người dùng." });
  } catch (err) {
    if (err?.statusCode === 401) {
      return res.status(401).json({ ok: false, message: "Unauthorized" });
    }
    console.error(err);
    return res.status(500).json({ ok: false, message: "Server error" });
  }
}
