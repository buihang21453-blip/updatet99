import { getSupabaseAdmin } from "../lib/supabase.js";

export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ ok: false, message: "Method not allowed" });
  }

  try {
    const hardwareId = String(req.body?.hardware_id || "").trim();
    const machineName = String(req.body?.machine_name || "").trim().slice(0, 100);
    const customerName = String(req.body?.customer_name || "").trim().slice(0, 120);

    if (!/^[A-F0-9]{64}$/.test(hardwareId)) {
      return res.status(400).json({ ok: false, message: "HardwareID không hợp lệ." });
    }

    const supabase = getSupabaseAdmin();
    const now = new Date().toISOString();

    const { data: existing, error: readError } = await supabase
      .from("device_requests")
      .select("*")
      .eq("hardware_id", hardwareId)
      .maybeSingle();

    if (readError) throw readError;

    let device;

    if (!existing) {
      const { data, error } = await supabase
        .from("device_requests")
        .insert({
          hardware_id: hardwareId,
          customer_name: customerName || null,
          machine_name: machineName || null,
          status: "pending",
          first_seen_at: now,
          last_seen_at: now
        })
        .select()
        .single();

      if (error) throw error;
      device = data;
    } else {
      const patch = {
        customer_name: customerName || existing.customer_name || null,
        machine_name: machineName || existing.machine_name || null,
        last_seen_at: now
      };

      const { data, error } = await supabase
        .from("device_requests")
        .update(patch)
        .eq("id", existing.id)
        .select()
        .single();

      if (error) throw error;
      device = data;
    }

    // Nếu máy đã có License từ trước, đồng bộ tên người dùng mới vào License.
    // Nhờ vậy trường hợp License cũ đang mang tên máy sẽ tự đổi thành tên người dùng.
    if (customerName) {
      let q = supabase
        .from("licenses")
        .update({
          customer_name: customerName,
          machine_name: machineName || null,
          last_seen_at: now
        })
        .eq("hardware_id", hardwareId);

      const { error: syncError } = await q;
      if (syncError) throw syncError;
    }

    return res.status(200).json({
      ok: true,
      status: device.status,
      customer_name: device.customer_name || customerName || null,
      license_key: device.license_key || null
    });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ ok: false, message: "Server error" });
  }
}
