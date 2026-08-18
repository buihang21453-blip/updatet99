import { getSupabaseAdmin, requireAdmin } from "../../lib/supabase.js";

export default async function handler(req, res) {
  if (req.method !== "GET") {
    return res.status(405).json({ ok: false, message: "Method not allowed" });
  }

  try {
    requireAdmin(req);

    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from("device_requests")
      .select("*")
      .order("last_seen_at", { ascending: false })
      .limit(300);

    if (error) throw error;

    return res.status(200).json({ ok: true, devices: data || [] });
  } catch (err) {
    if (err.statusCode === 401) {
      return res.status(401).json({ ok: false, message: "Unauthorized" });
    }
    console.error(err);
    return res.status(500).json({ ok: false, message: "Server error" });
  }
}
