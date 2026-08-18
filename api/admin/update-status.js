import { getSupabaseAdmin, requireAdmin } from "../../lib/supabase.js";

export default async function handler(req, res) {
  if (req.method !== "GET") {
    return res.status(405).json({ ok: false, message: "Method not allowed" });
  }

  try {
    requireAdmin(req);
    const supabase = getSupabaseAdmin();
    const bucket = process.env.T99_SUPABASE_BUCKET || "pes-updates";

    const { data: update, error } = await supabase
      .from("pes_updates")
      .select("*")
      .eq("is_active", true)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (error) throw error;

    return res.status(200).json({
      ok: true,
      bucket,
      update: update || null
    });
  } catch (err) {
    if (err?.statusCode === 401) {
      return res.status(401).json({ ok: false, message: "Unauthorized" });
    }
    console.error(err);
    return res.status(500).json({ ok: false, message: "Server error" });
  }
}
