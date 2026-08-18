import crypto from "node:crypto";
import { getSupabaseAdmin, requireAdmin } from "../../lib/supabase.js";

export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ ok: false, message: "Method not allowed" });
  }

  try {
    requireAdmin(req);

    const supabase = getSupabaseAdmin();
    const bucket = process.env.T99_SUPABASE_BUCKET || "pes-updates";
    const storagePath = String(req.body?.storage_path || "EDIT00000000").trim();
    const notes = String(req.body?.notes || "").trim();

    if (!storagePath) {
      return res.status(400).json({ ok: false, message: "Thiếu storage_path." });
    }

    // Download file trực tiếp từ private bucket bằng server secret.
    const { data: blob, error: downloadError } = await supabase.storage
      .from(bucket)
      .download(storagePath);

    if (downloadError) throw downloadError;
    if (!blob) throw new Error("Không tải được EDIT từ Supabase Storage.");

    const arrayBuffer = await blob.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    if (!buffer.length) {
      return res.status(400).json({ ok: false, message: "File EDIT trên Storage rỗng." });
    }

    const sha256 = crypto.createHash("sha256").update(buffer).digest("hex");
    const sizeBytes = buffer.length;

    // Version tự sinh theo thời gian UTC, đủ duy nhất và dễ đọc.
    const now = new Date();
    const pad = n => String(n).padStart(2, "0");
    const version =
      `${now.getUTCFullYear()}.` +
      `${pad(now.getUTCMonth()+1)}.` +
      `${pad(now.getUTCDate())}.` +
      `${pad(now.getUTCHours())}${pad(now.getUTCMinutes())}${pad(now.getUTCSeconds())}`;

    // Nếu hash trùng bản active hiện tại thì không tạo bản thừa.
    const { data: current, error: currentError } = await supabase
      .from("pes_updates")
      .select("*")
      .eq("is_active", true)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (currentError) throw currentError;

    if (
      current &&
      String(current.sha256 || "").toLowerCase() === sha256.toLowerCase() &&
      current.storage_path === storagePath
    ) {
      return res.status(200).json({
        ok: true,
        unchanged: true,
        message: "EDIT hiện tại đã được đồng bộ, không có thay đổi.",
        update: current
      });
    }

    await supabase
      .from("pes_updates")
      .update({ is_active: false })
      .eq("is_active", true);

    const { data: update, error: insertError } = await supabase
      .from("pes_updates")
      .insert({
        version,
        storage_path: storagePath,
        sha256,
        size_bytes: sizeBytes,
        notes,
        is_active: true
      })
      .select()
      .single();

    if (insertError) throw insertError;

    return res.status(200).json({
      ok: true,
      unchanged: false,
      message: "Đã đồng bộ EDIT từ Supabase.",
      update
    });

  } catch (err) {
    if (err?.statusCode === 401) {
      return res.status(401).json({ ok: false, message: "Unauthorized" });
    }

    console.error(err);
    return res.status(500).json({
      ok: false,
      message: err?.message || "Server error"
    });
  }
}
