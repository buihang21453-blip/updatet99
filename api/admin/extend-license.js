import { getSupabaseAdmin, requireAdmin } from "../../lib/supabase.js";
import { normalizeKey } from "../../lib/license.js";

export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ ok: false, message: "Method not allowed" });
  }

  try {
    requireAdmin(req);

    const key = normalizeKey(req.body?.license_key);
    const days = Math.max(1, Math.min(Number(req.body?.days) || 30, 3650));

    const supabase = getSupabaseAdmin();

    const { data: license, error: readError } = await supabase
      .from("licenses")
      .select("*")
      .eq("license_key", key)
      .single();

    if (readError) throw readError;

    const currentExpiry = license.expires_at ? new Date(license.expires_at) : new Date();
    const base = currentExpiry > new Date() ? currentExpiry : new Date();
    const next = new Date(base.getTime() + days * 86400000);

    const { error } = await supabase
      .from("licenses")
      .update({
        expires_at: next.toISOString(),
        is_active: true,
        revoked_at: null
      })
      .eq("id", license.id);

    if (error) throw error;

    return res.status(200).json({
      ok: true,
      expires_at: next.toISOString()
    });
  } catch (err) {
    if (err.statusCode === 401) {
      return res.status(401).json({ ok: false, message: "Unauthorized" });
    }
    console.error(err);
    return res.status(500).json({ ok: false, message: "Server error" });
  }
}
