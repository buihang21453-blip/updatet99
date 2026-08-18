import { getSupabaseAdmin, requireAdmin } from "../../lib/supabase.js";

export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ ok: false, message: "Method not allowed" });
  }

  try {
    requireAdmin(req);

    const {
      version,
      storage_path = "EDIT00000000",
      sha256,
      size_bytes = null,
      notes = ""
    } = req.body || {};

    if (!version || !sha256) {
      return res.status(400).json({
        ok: false,
        message: "version và sha256 là bắt buộc."
      });
    }

    const supabase = getSupabaseAdmin();

    await supabase
      .from("pes_updates")
      .update({ is_active: false })
      .eq("is_active", true);

    const { data, error } = await supabase
      .from("pes_updates")
      .insert({
        version,
        storage_path,
        sha256: String(sha256).toLowerCase(),
        size_bytes,
        notes,
        is_active: true
      })
      .select()
      .single();

    if (error) throw error;

    return res.status(200).json({ ok: true, update: data });
  } catch (err) {
    if (err.statusCode === 401) {
      return res.status(401).json({ ok: false, message: "Unauthorized" });
    }
    console.error(err);
    return res.status(500).json({ ok: false, message: "Server error" });
  }
}
