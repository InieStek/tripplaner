import type { APIRoute } from "astro";
import { createClient } from "@/lib/supabase";
import { fetchSuggestedPoisForPlanning, toStoredCitySuggestion } from "@/lib/trip-planning-service";
export const POST: APIRoute = async (context) => {
  if (!context.locals.user) {
    return context.redirect("/auth/signin?error=Sign%20in%20to%20continue");
  }

  const tripId = context.params.tripId;
  if (!tripId) {
    return new Response("Not found", { status: 404 });
  }

  const supabase = createClient(context.request.headers, context.cookies);
  if (!supabase) {
    return context.redirect(`/trips/${tripId}?error=Supabase%20is%20not%20configured`);
  }

  const tripQuery = await supabase
    .from("trips")
    .select("*")
    .eq("id", tripId)
    .eq("user_id", context.locals.user.id)
    .single();

  if (tripQuery.error) {
    return new Response("Not found", { status: 404 });
  }

  const trip = tripQuery.data as Record<string, unknown>;
  await supabase
    .from("trips")
    .update({
      poi_fetch_status: "pending",
      poi_fetch_error: null,
    })
    .eq("id", tripId);

  const poiResult = await fetchSuggestedPoisForPlanning(toStoredCitySuggestion(trip));

  if (!poiResult.ok) {
    await supabase
      .from("trips")
      .update({
        poi_fetch_status: "failed",
        poi_fetch_error: poiResult.message,
      })
      .eq("id", tripId);

    return context.redirect(`/trips/${tripId}`);
  }

  const replaceResult = await supabase.rpc("replace_suggested_trip_pois", {
    p_trip_id: tripId,
    p_pois: poiResult.suggestions,
  });
  if (replaceResult.error) {
    await supabase
      .from("trips")
      .update({
        poi_fetch_status: "failed",
        poi_fetch_error: "We could not save the refreshed suggested attractions.",
      })
      .eq("id", tripId);

    return context.redirect(`/trips/${tripId}`);
  }

  const { error: finalizeError } = await supabase
    .from("trips")
    .update({
      poi_fetch_status: "succeeded",
      poi_fetch_error: null,
    })
    .eq("id", tripId);
  if (finalizeError) {
    await supabase
      .from("trips")
      .update({
        poi_fetch_status: "failed",
        poi_fetch_error: "We refreshed your suggestions, but could not finalize the retry state.",
      })
      .eq("id", tripId);

    return context.redirect(`/trips/${tripId}`);
  }

  return context.redirect(`/trips/${tripId}`);
};
