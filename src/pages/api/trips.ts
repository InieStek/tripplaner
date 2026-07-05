import type { APIRoute } from "astro";
import type { CitySuggestion } from "@/types";
import { buildTripDays, parseCitySelection, toTripPoiInsert, validateDateRange } from "@/lib/trips";
import { fetchSuggestedPoisForPlanning } from "@/lib/trip-planning-service";
import { createClient } from "@/lib/supabase";

function readFormString(form: FormData, key: string) {
  const value = form.get(key);
  return typeof value === "string" ? value : "";
}

export const POST: APIRoute = async (context) => {
  if (!context.locals.user) {
    return context.redirect("/auth/signin?error=Sign%20in%20to%20start%20planning");
  }

  const supabase = createClient(context.request.headers, context.cookies);
  if (!supabase) {
    return context.redirect("/auth/signin?error=Supabase%20is%20not%20configured");
  }

  const form = await context.request.formData();
  const startDate = readFormString(form, "startDate");
  const endDate = readFormString(form, "endDate");
  const dateError = validateDateRange(startDate, endDate);

  if (dateError) {
    return context.redirect(`/trips/new?error=${encodeURIComponent(dateError)}`);
  }

  let city: CitySuggestion;
  try {
    city = parseCitySelection(readFormString(form, "citySelection"));
  } catch (error) {
    const message = error instanceof Error ? error.message : "Choose a city from autocomplete.";
    return context.redirect(`/trips/new?error=${encodeURIComponent(message)}`);
  }

  const poiResult = await fetchSuggestedPoisForPlanning(city);
  if (!poiResult.ok) {
    return context.redirect(`/trips/new?error=${encodeURIComponent(poiResult.message)}`);
  }

  const tripInsert = await supabase
    .from("trips")
    .insert({
      user_id: context.locals.user.id,
      city_query: city.query,
      city_name: city.cityName,
      city_country: city.countryName,
      city_display_name: city.displayName,
      city_provider: "openstreetmap",
      city_source_id: city.sourceId,
      city_source_type: city.sourceType,
      city_lat: city.lat,
      city_lon: city.lon,
      start_date: startDate,
      end_date: endDate,
      status: "draft",
      poi_fetch_status: "succeeded",
      poi_fetch_error: null,
    })
    .select("id")
    .single();
  const tripId = typeof tripInsert.data?.id === "string" ? tripInsert.data.id : null;

  if (tripInsert.error || !tripId) {
    return context.redirect("/trips/new?error=We%20could%20not%20create%20your%20trip");
  }

  const dayInsert = await supabase.from("trip_days").insert(
    buildTripDays(startDate, endDate).map((day) => ({
      trip_id: tripId,
      day_number: day.dayNumber,
      trip_date: day.tripDate,
    })),
  );

  if (dayInsert.error) {
    await supabase.from("trips").delete().eq("id", tripId);
    return context.redirect("/trips/new?error=We%20could%20not%20create%20your%20trip");
  }

  const poiInsert = await supabase.from("trip_pois").insert(toTripPoiInsert(tripId, poiResult.suggestions));

  if (poiInsert.error) {
    await supabase.from("trips").delete().eq("id", tripId);
    return context.redirect("/trips/new?error=We%20could%20not%20create%20your%20trip");
  }

  return context.redirect(`/trips/${tripId}`);
};
