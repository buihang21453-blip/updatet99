import { createClient } from "@supabase/supabase-js";

export function getSupabaseAdmin() {
  const url = process.env.T99_T99_SUPABASE_URL;
  const secret = process.env.T99_T99_SUPABASE_SECRET_KEY;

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

export function requireAdmin(req) {
  const expected = process.env.T99_T99_ADMIN_SECRET;
  const provided = req.headers["x-admin-secret"];

  if (!expected || !provided || provided !== expected) {
    const err = new Error("UNAUTHORIZED");
    err.statusCode = 401;
    throw err;
  }
}
