import type { APIRoute } from "astro";
import { isOtpDisabledAuthError } from "@/lib/auth-otp";
import { getAuthBaseUrl, sanitizeNextPath } from "@/lib/auth-redirect";
import { createClient } from "@/lib/supabase";

function wantsJson(request: Request) {
  return (request.headers.get("accept") ?? "").includes("application/json");
}

function jsonOrRedirect(
  context: Parameters<APIRoute>[0],
  targetPath: string,
  payload: Record<string, unknown>,
  status = 200,
) {
  if (wantsJson(context.request)) {
    return Response.json(payload, { status });
  }

  return context.redirect(targetPath);
}

export const POST: APIRoute = async (context) => {
  const form = await context.request.formData();
  const email = form.get("email") as string;
  const password = form.get("password") as string;
  const authMode = form.get("authMode") === "password" ? "password" : "otp";
  const nextPath = sanitizeNextPath(form.get("next") as string | null);
  const successRedirect = nextPath ?? "/";

  const supabase = createClient(context.request.headers, context.cookies);
  if (!supabase) {
    return jsonOrRedirect(
      context,
      `/auth/signup?error=${encodeURIComponent("Supabase is not configured")}`,
      { error: "Supabase is not configured" },
      503,
    );
  }

  if (authMode === "password") {
    const emailRedirectTo = new URL("/api/auth/callback", getAuthBaseUrl(context.url));
    if (nextPath) {
      emailRedirectTo.searchParams.set("next", nextPath);
    }

    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        emailRedirectTo: emailRedirectTo.toString(),
      },
    });

    if (error) {
      return jsonOrRedirect(
        context,
        `/auth/signup?error=${encodeURIComponent(error.message)}`,
        { error: error.message },
        400,
      );
    }

    const redirectTo = data.session ? successRedirect : "/auth/confirm-email";
    return jsonOrRedirect(context, redirectTo, { redirectTo });
  }

  const emailRedirectTo = new URL("/api/auth/callback", getAuthBaseUrl(context.url));
  if (nextPath) {
    emailRedirectTo.searchParams.set("next", nextPath);
  }
  const { error } = await supabase.auth.signInWithOtp({
    email,
    options: {
      emailRedirectTo: emailRedirectTo.toString(),
      shouldCreateUser: true,
    },
  });

  if (error) {
    const payload = {
      error: error.message,
      fallbackToPassword: isOtpDisabledAuthError(error),
    };

    return jsonOrRedirect(
      context,
      `/auth/signup?error=${encodeURIComponent(error.message)}`,
      payload,
      error.status ?? 400,
    );
  }

  return jsonOrRedirect(context, "/auth/check-email", { redirectTo: "/auth/check-email" });
};
