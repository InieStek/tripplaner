import type { APIRoute } from "astro";
import { createCustomTripPoi, createTripCustomPoiStore } from "@/lib/trip-custom-poi";
import { createClient } from "@/lib/supabase";
import type { PlaceSuggestion } from "@/types";

interface CreateCustomPlacePayload {
  place?: PlaceSuggestion;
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
  if (!payload.place || !payload.target?.kind) {
    return Response.json({ error: "Choose a place before adding it to your trip." }, { status: 400 });
  }

  const result = await createCustomTripPoi(createTripCustomPoiStore(supabase), {
    tripId,
    userId: context.locals.user.id,
    input: {
      place: payload.place,
      target:
        payload.target.kind === "planned"
          ? {
              kind: "planned",
              dayId: typeof payload.target.dayId === "string" ? payload.target.dayId : "",
            }
          : {
              kind: "bucket_list",
            },
    },
  });

  if (!result.ok) {
    return Response.json({ error: result.message }, { status: result.status });
  }

  return Response.json({ poi: result.poi });
};
