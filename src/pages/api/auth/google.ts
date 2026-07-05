import type { APIRoute } from "astro";
import { getAuthBaseUrl, sanitizeNextPath } from "@/lib/auth-redirect";
import { createClient } from "@/lib/supabase";

export const GET: APIRoute = async (context) => {
  const nextPath = sanitizeNextPath(context.url.searchParams.get("next"));
  const supabase = createClient(context.request.headers, context.cookies);
  if (!supabase) {
    return context.redirect(`/auth/signin?error=${encodeURIComponent("Supabase is not configured")}`);
  }

  const redirectTo = new URL("/api/auth/callback", getAuthBaseUrl(context.url));
  if (nextPath) {
    redirectTo.searchParams.set("next", nextPath);
  }
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: {
      redirectTo: redirectTo.toString(),
    },
  });

  if (error || !data.url) {
    return context.redirect(`/auth/signin?error=${encodeURIComponent(error?.message ?? "Google sign-in failed")}`);
  }

  return context.redirect(data.url);
};
