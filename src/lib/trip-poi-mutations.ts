import { mapTripPoi } from "./trips";
import type { TripPoiRecord } from "../types";

type Row = Record<string, unknown>;

interface BucketListTarget {
  kind: "bucket_list";
}

interface PlannedTarget {
  kind: "planned";
  dayId: string;
}

interface RemovedTarget {
  kind: "removed";
}

export type TripPoiTransitionTarget = BucketListTarget | PlannedTarget | RemovedTarget;

export interface TripPoiTransitionRequest {
  tripId: string;
  poiId: string;
  userId: string;
  target: TripPoiTransitionTarget;
}

export type TripPoiTransitionResult =
  | { ok: true; poi: TripPoiRecord }
  | { ok: false; status: 400 | 404 | 409 | 500; message: string };

export interface TripPoiMutationStore {
  getOwnedTrip(tripId: string, userId: string): Promise<Row | null>;
  getTripPoi(tripId: string, poiId: string): Promise<Row | null>;
  getTripDay(tripId: string, dayId: string): Promise<Row | null>;
  updateTripPoi(
    tripId: string,
    poiId: string,
    patch: {
      status: "bucket_list" | "planned" | "removed";
      day_id: string | null;
    },
    expectedStatus?: TripPoiRecord["status"],
  ): Promise<Row | null>;
}

export async function transitionTripPoi(
  store: TripPoiMutationStore,
  request: TripPoiTransitionRequest,
): Promise<TripPoiTransitionResult> {
  const ownedTrip = await store.getOwnedTrip(request.tripId, request.userId);
  if (!ownedTrip) {
    return {
      ok: false,
      status: 404,
      message: "Trip not found.",
    };
  }

  const poiRow = await store.getTripPoi(request.tripId, request.poiId);
  if (!poiRow) {
    return {
      ok: false,
      status: 404,
      message: "Attraction not found.",
    };
  }

  if (request.target.kind === "planned") {
    const trimmedDayId = request.target.dayId.trim();
    if (!trimmedDayId) {
      return {
        ok: false,
        status: 400,
        message: "Choose a trip day before assigning this attraction.",
      };
    }

    const tripDay = await store.getTripDay(request.tripId, trimmedDayId);
    if (!tripDay) {
      return {
        ok: false,
        status: 404,
        message: "Trip day not found.",
      };
    }
  }

  const currentPoi = mapTripPoi(poiRow);
  if (request.target.kind === "removed" && currentPoi.status !== "planned" && currentPoi.status !== "removed") {
    return {
      ok: false,
      status: 409,
      message: "Only planned attractions can be removed.",
    };
  }

  const nextStatus = request.target.kind;
  const nextDayId = request.target.kind === "planned" ? request.target.dayId.trim() : null;

  if (currentPoi.status === nextStatus && currentPoi.dayId === nextDayId) {
    return {
      ok: true,
      poi: currentPoi,
    };
  }

  const updatedPoi = await store.updateTripPoi(
    request.tripId,
    request.poiId,
    {
      status: nextStatus,
      day_id: nextDayId,
    },
    request.target.kind === "removed" ? "planned" : undefined,
  );

  if (!updatedPoi) {
    if (request.target.kind === "removed") {
      const latestRow = await store.getTripPoi(request.tripId, request.poiId);
      if (!latestRow) {
        return {
          ok: false,
          status: 404,
          message: "Attraction not found.",
        };
      }

      const latestPoi = mapTripPoi(latestRow);
      if (latestPoi.status === "removed" && latestPoi.dayId === null) {
        return {
          ok: true,
          poi: latestPoi,
        };
      }

      if (latestPoi.status !== "planned") {
        return {
          ok: false,
          status: 409,
          message: "Only planned attractions can be removed.",
        };
      }
    }

    return {
      ok: false,
      status: 500,
      message: "We could not update this attraction right now.",
    };
  }

  return {
    ok: true,
    poi: mapTripPoi(updatedPoi),
  };
}

interface QueryResult {
  data: Row | null;
  error: unknown;
}

interface SelectChain {
  eq(column: string, value: unknown): SelectChain;
  single(): Promise<QueryResult>;
}

interface UpdateSelectChain {
  single(): Promise<QueryResult>;
}

interface UpdateChain {
  eq(column: string, value: unknown): UpdateChain;
  select(columns: string): UpdateSelectChain;
}

interface SupabaseQueryTable {
  select(columns: string): SelectChain;
  update(values: Record<string, unknown>): UpdateChain;
}

interface SupabaseLikeClient {
  from(table: string): SupabaseQueryTable;
}

export function createTripPoiMutationStore(supabase: SupabaseLikeClient) {
  return {
    async getOwnedTrip(tripId: string, userId: string) {
      const result = await supabase.from("trips").select("id").eq("id", tripId).eq("user_id", userId).single();
      return result.error ? null : result.data;
    },
    async getTripPoi(tripId: string, poiId: string) {
      const result = await supabase.from("trip_pois").select("*").eq("trip_id", tripId).eq("id", poiId).single();
      return result.error ? null : result.data;
    },
    async getTripDay(tripId: string, dayId: string) {
      const result = await supabase.from("trip_days").select("*").eq("trip_id", tripId).eq("id", dayId).single();
      return result.error ? null : result.data;
    },
    async updateTripPoi(
      tripId: string,
      poiId: string,
      patch: {
        status: "bucket_list" | "planned" | "removed";
        day_id: string | null;
      },
      expectedStatus?: TripPoiRecord["status"],
    ) {
      let query = supabase.from("trip_pois").update(patch).eq("trip_id", tripId).eq("id", poiId);

      if (expectedStatus) {
        query = query.eq("status", expectedStatus);
      }

      const result = await query.select("*").single();

      return result.error ? null : result.data;
    },
  } satisfies TripPoiMutationStore;
}
