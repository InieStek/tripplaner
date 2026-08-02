import type { APIRoute } from "astro";
import { createClient } from "@/lib/supabase";

export const POST: APIRoute = async (context) => {
  if (!context.locals.user) return context.redirect("/auth/signin");
  const supabase = createClient(context.request.headers, context.cookies);
  if (!supabase) return context.redirect("/dashboard?error=Supabase%20is%20not%20configured");
  const tripIds = (await context.request.formData())
    .getAll("tripIds")
    .filter((value): value is string => typeof value === "string" && value.length > 0);
  if (tripIds.length === 0) return context.redirect("/dashboard");
  const { error } = await supabase.from("trips").delete().in("id", tripIds).eq("user_id", context.locals.user.id);
  return context.redirect(error ? "/dashboard?error=We%20could%20not%20delete%20the%20selected%20trips" : "/dashboard");
};
