import type { APIRoute } from "astro";
import { createTripPoiMutationStore, transitionTripPoi } from "@/lib/trip-poi-mutations";
import { createClient } from "@/lib/supabase";

export const POST: APIRoute = async (context) => {
  if (!context.locals.user) {
    return Response.json({ error: "Sign in to continue planning." }, { status: 401 });
  }

  const tripId = context.params.tripId;
  const poiId = context.params.poiId;
  if (!tripId || !poiId) {
    return Response.json({ error: "Not found." }, { status: 404 });
  }

  const supabase = createClient(context.request.headers, context.cookies);
  if (!supabase) {
    return Response.json({ error: "Supabase is not configured." }, { status: 503 });
  }

  const result = await transitionTripPoi(createTripPoiMutationStore(supabase), {
    tripId,
    poiId,
    userId: context.locals.user.id,
    target: {
      kind: "bucket_list",
    },
  });

  if (!result.ok) {
    return Response.json({ error: result.message }, { status: result.status });
  }

  return Response.json({ poi: result.poi });
};
