import crypto from "node:crypto";
import { createClient } from "@supabase/supabase-js";

export function getSupabaseAdmin() {
  const url = process.env.T99_SUPABASE_URL;
  const secret = process.env.T99_SUPABASE_SECRET_KEY;

  if (!url || !secret) {
    throw new Error("Missing T99_SUPABASE_URL or T99_SUPABASE_SECRET_KEY");
  }

  return createClient(url, secret, {
    auth: {
      persistSession: false,
      autoRefreshToken: false
    }
  });
}

function parseCookies(req) {
  const header = req.headers.cookie || "";
  const out = {};
  for (const part of header.split(";")) {
    const i = part.indexOf("=");
    if (i < 0) continue;
    const key = part.slice(0, i).trim();
    const value = part.slice(i + 1).trim();
    if (key) out[key] = decodeURIComponent(value);
  }
  return out;
}

function signSession(payload) {
  const secret = process.env.T99_ADMIN_SECRET;
  if (!secret) throw new Error("Missing T99_ADMIN_SECRET");
  return crypto.createHmac("sha256", secret).update(payload).digest("hex");
}

export function makeAdminSession(days = 30) {
  const expires = Date.now() + days * 24 * 60 * 60 * 1000;
  const payload = String(expires);
  const sig = signSession(payload);
  return `${payload}.${sig}`;
}

export function verifyAdminSession(token) {
  try {
    if (!token) return false;
    const [payload, sig] = String(token).split(".");
    if (!payload || !sig) return false;

    const expires = Number(payload);
    if (!Number.isFinite(expires) || expires <= Date.now()) return false;

    const expected = signSession(payload);
    const a = Buffer.from(sig, "hex");
    const b = Buffer.from(expected, "hex");
    if (a.length !== b.length) return false;

    return crypto.timingSafeEqual(a, b);
  } catch {
    return false;
  }
}

export function requireAdmin(req) {
  // Vẫn hỗ trợ Admin Tool cũ bằng x-admin-secret.
  const expected = process.env.T99_ADMIN_SECRET;
  const provided = req.headers["x-admin-secret"];

  if (expected && provided && provided === expected) {
    return true;
  }

  // Dashboard web dùng cookie HttpOnly.
  const cookies = parseCookies(req);
  if (verifyAdminSession(cookies.t99_admin_session)) {
    return true;
  }

  const err = new Error("UNAUTHORIZED");
  err.statusCode = 401;
  throw err;
}
