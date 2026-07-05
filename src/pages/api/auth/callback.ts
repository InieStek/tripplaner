import type { APIRoute } from "astro";
import { sanitizeNextPath } from "@/lib/auth-redirect";
import { createClient } from "@/lib/supabase";

export const GET: APIRoute = async (context) => {
  const code = context.url.searchParams.get("code");
  const nextPath = sanitizeNextPath(context.url.searchParams.get("next"));

  if (!code) {
    return context.redirect(`/auth/signin?error=${encodeURIComponent("Missing auth code")}`);
  }

  const supabase = createClient(context.request.headers, context.cookies);
  if (!supabase) {
    return context.redirect(`/auth/signin?error=${encodeURIComponent("Supabase is not configured")}`);
  }

  const { error } = await supabase.auth.exchangeCodeForSession(code);
  if (error) {
    return context.redirect(`/auth/signin?error=${encodeURIComponent(error.message)}`);
  }

  return context.redirect(nextPath ?? "/");
};
