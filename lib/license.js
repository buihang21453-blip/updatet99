import crypto from "node:crypto";
import { getSupabaseAdmin } from "./supabase.js";

export function normalizeKey(value = "") {
  return String(value).trim().toUpperCase();
}

export function generateLicenseKey() {
  const raw = crypto.randomBytes(15).toString("hex").toUpperCase();
  return `PES-${raw.slice(0,5)}-${raw.slice(5,10)}-${raw.slice(10,15)}-${raw.slice(15,20)}`;
}

export async function validateLicense({ licenseKey, hardwareId, bindIfEmpty = false, machineName = null }) {
  const supabase = getSupabaseAdmin();
  const key = normalizeKey(licenseKey);
  const hwid = String(hardwareId || "").trim();

  if (!key || !hwid) {
    return { ok: false, code: "MISSING_DATA", message: "Thiếu License Key hoặc HardwareID." };
  }

  const { data: license, error } = await supabase
    .from("licenses")
    .select("*")
    .eq("license_key", key)
    .maybeSingle();

  if (error) throw error;

  if (!license) {
    return { ok: false, code: "INVALID_KEY", message: "License Key không tồn tại." };
  }

  if (!license.is_active) {
    return { ok: false, code: "REVOKED", message: "License đã bị thu hồi hoặc khóa." };
  }

  const now = new Date();
  if (license.expires_at && new Date(license.expires_at) <= now) {
    return { ok: false, code: "EXPIRED", message: "License đã hết hạn." };
  }

  if (license.hardware_id && license.hardware_id !== hwid) {
    return {
      ok: false,
      code: "HWID_MISMATCH",
      message: "License này đã được kích hoạt trên một máy khác."
    };
  }

  if (!license.hardware_id && bindIfEmpty) {
    const update = {
      hardware_id: hwid,
      machine_name: machineName || null,
      activated_at: now.toISOString(),
      last_seen_at: now.toISOString()
    };

    const { error: bindError } = await supabase
      .from("licenses")
      .update(update)
      .eq("id", license.id)
      .is("hardware_id", null);

    if (bindError) throw bindError;

    // Đọc lại để tránh race condition.
    const { data: rebound, error: reboundError } = await supabase
      .from("licenses")
      .select("*")
      .eq("id", license.id)
      .single();

    if (reboundError) throw reboundError;

    if (rebound.hardware_id !== hwid) {
      return {
        ok: false,
        code: "HWID_MISMATCH",
        message: "License vừa được kích hoạt trên một máy khác."
      };
    }

    return { ok: true, license: rebound };
  }

  await supabase
    .from("licenses")
    .update({ last_seen_at: now.toISOString() })
    .eq("id", license.id);

  return { ok: true, license };
}
