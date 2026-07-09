import type { APIRoute } from "astro";
import { createCustomTripPoi, createSuggestedTripPoi, createTripCustomPoiStore } from "@/lib/trip-custom-poi";
import { createClient } from "@/lib/supabase";
import type { PlaceSuggestion, SuggestedPoi } from "@/types";

interface CreateCustomPlacePayload {
  place?: PlaceSuggestion;
  suggestedPoi?: SuggestedPoi;
  target?: { kind?: "bucket_list" | "planned"; dayId?: string };
}

export const POST: APIRoute = async (context) => {
  if (!context.locals.user) {
    return Response.json({ error: "Sign in to continue planning." }, { status: 401 });
  }

  const tripId = context.params.tripId;
  if (!tripId) {
    return Response.json({ error: "Not found." }, { status: 404 });
  }

  const supabase = createClient(context.request.headers, context.cookies);
  if (!supabase) {
    return Response.json({ error: "Supabase is not configured." }, { status: 503 });
  }

  const payload = (await context.request.json()) as CreateCustomPlacePayload;
  if (!payload.target?.kind || (!payload.place && !payload.suggestedPoi)) {
    return Response.json({ error: "Choose a place before adding it to your trip." }, { status: 400 });
  }

  const target =
    payload.target.kind === "planned"
      ? {
          kind: "planned",
          dayId: typeof payload.target.dayId === "string" ? payload.target.dayId : "",
        }
      : {
          kind: "bucket_list",
        };

  const store = createTripCustomPoiStore(supabase);
  const result = payload.suggestedPoi
    ? await createSuggestedTripPoi(store, {
        tripId,
        userId: context.locals.user.id,
        input: {
          place: payload.suggestedPoi,
          target,
        },
      })
    : await createCustomTripPoi(store, {
        tripId,
        userId: context.locals.user.id,
        input: {
          place: payload.place,
          target,
        },
      });

  if (!result.ok) {
    return Response.json({ error: result.message }, { status: result.status });
  }

  return Response.json({ poi: result.poi });
};
