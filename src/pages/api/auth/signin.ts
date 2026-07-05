import type { APIRoute } from "astro";
import { getAuthBaseUrl, sanitizeNextPath } from "@/lib/auth-redirect";
import { createClient } from "@/lib/supabase";

export const POST: APIRoute = async (context) => {
  const form = await context.request.formData();
  const email = form.get("email") as string;
  const nextPath = sanitizeNextPath(form.get("next") as string | null);

  const supabase = createClient(context.request.headers, context.cookies);
  if (!supabase) {
    return context.redirect(`/auth/signin?error=${encodeURIComponent("Supabase is not configured")}`);
  }
  const emailRedirectTo = new URL("/api/auth/callback", getAuthBaseUrl(context.url));
  if (nextPath) {
    emailRedirectTo.searchParams.set("next", nextPath);
  }
  const { error } = await supabase.auth.signInWithOtp({
    email,
    options: {
      emailRedirectTo: emailRedirectTo.toString(),
      shouldCreateUser: false,
    },
  });

  if (error) {
    return context.redirect(`/auth/signin?error=${encodeURIComponent(error.message)}`);
  }

  return context.redirect("/auth/check-email?mode=signin");
};
