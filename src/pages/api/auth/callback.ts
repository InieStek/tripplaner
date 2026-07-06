import type { APIRoute } from "astro";
import { normalizeEmailOtpType } from "@/lib/auth-otp";
import { sanitizeNextPath } from "@/lib/auth-redirect";
import { createClient } from "@/lib/supabase";

export const GET: APIRoute = async (context) => {
  const code = context.url.searchParams.get("code");
  const tokenHash = context.url.searchParams.get("token_hash");
  const otpType = normalizeEmailOtpType(context.url.searchParams.get("type"));
  const nextPath = sanitizeNextPath(context.url.searchParams.get("next"));

  if (!code && !(tokenHash && otpType)) {
    return context.redirect(`/auth/signin?error=${encodeURIComponent("Missing auth token")}`);
  }

  const supabase = createClient(context.request.headers, context.cookies);
  if (!supabase) {
    return context.redirect(`/auth/signin?error=${encodeURIComponent("Supabase is not configured")}`);
  }

  let error: Error | null = null;

  if (code) {
    ({ error } = await supabase.auth.exchangeCodeForSession(code));
  } else if (tokenHash && otpType) {
    ({ error } = await supabase.auth.verifyOtp({
      token_hash: tokenHash,
      type: otpType,
    }));
  }

  if (error) {
    return context.redirect(`/auth/signin?error=${encodeURIComponent(error.message)}`);
  }

  return context.redirect(nextPath ?? "/");
};
