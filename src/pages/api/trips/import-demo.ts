import type { APIRoute } from "astro";
import { normalizeGuestTripImport, toGuestTripImportRpcPois } from "@/lib/guest-trip-import";
import {
  hasOversizedGuestTripImportBody,
  isGuestTripImportSaveKeyConflict,
} from "@/lib/guest-trip-import-route-contract";
import { createClient } from "@/lib/supabase";

function jsonError(error: string, status: number, code?: string) {
  return Response.json({ error, ...(code ? { code } : {}) }, { status });
}

export const POST: APIRoute = async (context) => {
  if (!context.locals.user) {
    return jsonError("Authentication is required to save this trip.", 401, "unauthenticated");
  }

  const supabase = createClient(context.request.headers, context.cookies);
  if (!supabase) {
    return jsonError("Supabase is not configured.", 503, "configuration");
  }

  if (hasOversizedGuestTripImportBody(context.request.headers)) {
    return jsonError("The guest snapshot is too large to import.", 400, "invalid_snapshot");
  }

  let payload: unknown;
  try {
    payload = await context.request.json();
  } catch {
    return jsonError("The guest snapshot must be valid JSON.", 400, "invalid_snapshot");
  }

  const tripId = crypto.randomUUID();
  const normalized = normalizeGuestTripImport(payload, { persistedTripId: tripId });
  if (!normalized.ok) {
    return jsonError(normalized.message, 400, normalized.code);
  }

  const result = await supabase.rpc("import_guest_trip_atomically", {
    p_trip_id: normalized.tripId,
    p_save_key: normalized.saveKey,
    p_city_query: normalized.trip.cityQuery,
    p_city_name: normalized.trip.cityName,
    p_city_country: normalized.trip.cityCountry,
    p_city_display_name: normalized.trip.cityDisplayName,
    p_city_provider: normalized.trip.cityProvider,
    p_city_source_id: normalized.trip.citySourceId,
    p_city_source_type: normalized.trip.citySourceType,
    p_city_lat: normalized.trip.cityLat,
    p_city_lon: normalized.trip.cityLon,
    p_start_date: normalized.trip.startDate,
    p_end_date: normalized.trip.endDate,
    p_pois: toGuestTripImportRpcPois(normalized.pois),
  });

  if (result.error) {
    if (isGuestTripImportSaveKeyConflict(result.error)) {
      return jsonError("This guest snapshot conflicts with an existing saved trip.", 409, "state_conflict");
    }

    return jsonError("We could not persist this trip right now.", 500, "persistence_failure");
  }

  const persistedTripId = typeof result.data === "string" ? result.data : null;
  if (!persistedTripId) {
    return jsonError("The save completed without a persisted trip ID.", 500, "persistence_failure");
  }

  return Response.json({ tripId: persistedTripId });
};
