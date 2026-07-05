import { defineMiddleware } from "astro:middleware";
import { createClient } from "@/lib/supabase";
import { withNext } from "@/lib/auth-redirect";

const PROTECTED_ROUTES = ["/dashboard"];

export const onRequest = defineMiddleware(async (context, next) => {
  const supabase = createClient(context.request.headers, context.cookies);

  if (supabase) {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    context.locals.user = user ?? null;
  } else {
    context.locals.user = null;
  }

  const isProtectedTripRoute = context.url.pathname.startsWith("/trips/") && context.url.pathname !== "/trips/new";

  if (PROTECTED_ROUTES.some((route) => context.url.pathname.startsWith(route)) || isProtectedTripRoute) {
    if (!context.locals.user) {
      return context.redirect(withNext("/auth/signin", `${context.url.pathname}${context.url.search}`));
    }
  }

  return next();
});
