import { getSupabaseAdmin, requireAdmin } from "../../lib/supabase.js";

export default async function handler(req, res) {
  if (req.method !== "GET") {
    return res.status(405).json({ ok: false, message: "Method not allowed" });
  }

  try {
    requireAdmin(req);
    const supabase = getSupabaseAdmin();

    const { data: licenses, error } = await supabase
      .from("licenses")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(500);

    if (error) throw error;

    const { data: devices, error: deviceError } = await supabase
      .from("device_requests")
      .select("*");

    if (deviceError) throw deviceError;

    const byHwid = new Map((devices || []).map(d => [d.hardware_id, d]));

    const rows = (licenses || []).map(l => {
      const d = l.hardware_id ? byHwid.get(l.hardware_id) : null;
      return {
        ...l,
        customer_name: d?.customer_name || l.customer_name || l.machine_name || "",
        device_status: d?.status || null,
        device_first_seen_at: d?.first_seen_at || null,
        device_last_seen_at: d?.last_seen_at || l.last_seen_at || null
      };
    });

    return res.status(200).json({ ok: true, licenses: rows });
  } catch (err) {
    if (err?.statusCode === 401) {
      return res.status(401).json({ ok: false, message: "Unauthorized" });
    }
    console.error(err);
    return res.status(500).json({ ok: false, message: "Server error" });
  }
}
