import { mapTripPoi } from "./trips";
import type { PlaceSuggestion, SuggestedPoi, TripPoiRecord } from "@/types";

type Row = Record<string, unknown>;

interface BucketListTarget {
  kind: "bucket_list";
}

interface PlannedTarget {
  kind: "planned";
  dayId: string;
}

export type CreateCustomTripPoiTarget = BucketListTarget | PlannedTarget;

export interface CreateCustomTripPoiRequest {
  tripId: string;
  userId: string;
  input: {
    place: PlaceSuggestion;
    target: CreateCustomTripPoiTarget;
  };
}

export type CreateCustomTripPoiResult =
  | { ok: true; poi: TripPoiRecord }
  | { ok: false; status: 400 | 401 | 404 | 409 | 500; message: string };

export interface TripCustomPoiStore {
  getOwnedTrip(tripId: string, userId: string): Promise<Row | null>;
  getTripDay(tripId: string, dayId: string): Promise<Row | null>;
  getTripPoiBySource(tripId: string, sourceProvider: "openstreetmap", sourceId: string): Promise<Row | null>;
  getNextSuggestionRank(tripId: string): Promise<number>;
  insertTripPoi(
    tripId: string,
    row: {
      source_provider: "openstreetmap";
      source_id: string;
      source_type: string;
      status: "bucket_list" | "planned";
      day_id: string | null;
      suggestion_rank: number;
      name: string;
      category: string;
      summary: string | null;
      lat: number;
      lon: number;
      raw_payload: Record<string, unknown>;
    },
  ): Promise<Row | null>;
  updateTripPoi(
    tripId: string,
    poiId: string,
    patch: {
      source_type: string;
      status: "bucket_list" | "planned";
      day_id: string | null;
      name: string;
      category: string;
      summary: string | null;
      lat: number;
      lon: number;
      raw_payload: Record<string, unknown>;
    },
  ): Promise<Row | null>;
}

interface TripPoiInsertRow {
  source_provider: "openstreetmap";
  source_id: string;
  source_type: string;
  status: "bucket_list" | "planned";
  day_id: string | null;
  suggestion_rank: number;
  name: string;
  category: string;
  summary: string | null;
  lat: number;
  lon: number;
  raw_payload: Record<string, unknown>;
}

type TripSuggestedPoiInsertRow = TripPoiInsertRow & {
  status: "suggested" | "bucket_list" | "planned";
};

export interface TripSuggestedPoiStore extends TripCustomPoiStore {
  insertSuggestedTripPoi(tripId: string, row: TripSuggestedPoiInsertRow): Promise<Row | null>;
}

function isValidCoordinate(lat: number, lon: number) {
  return Number.isFinite(lat) && Number.isFinite(lon) && Math.abs(lat) <= 90 && Math.abs(lon) <= 180;
}

export function buildCustomSourceId(tripId: string, place: PlaceSuggestion) {
  const roundedLat = Math.round(place.lat * 100_000);
  const roundedLon = Math.round(place.lon * 100_000);
  return `custom:${tripId}:${place.sourceType}:${place.sourceId}:${roundedLat}:${roundedLon}`;
}

export async function createCustomTripPoi(
  store: TripCustomPoiStore,
  request: CreateCustomTripPoiRequest,
): Promise<CreateCustomTripPoiResult> {
  const ownedTrip = await store.getOwnedTrip(request.tripId, request.userId);
  if (!ownedTrip) {
    return {
      ok: false,
      status: 404,
      message: "Trip not found.",
    };
  }

  const name = request.input.place.name.trim();
  if (!name) {
    return {
      ok: false,
      status: 400,
      message: "Choose a place before adding it to your trip.",
    };
  }

  if (!isValidCoordinate(request.input.place.lat, request.input.place.lon)) {
    return {
      ok: false,
      status: 400,
      message: "Chosen place is missing valid coordinates.",
    };
  }

  let dayId: string | null = null;
  if (request.input.target.kind === "planned") {
    dayId = request.input.target.dayId.trim();
    if (!dayId) {
      return {
        ok: false,
        status: 400,
        message: "Choose a trip day before assigning this place.",
      };
    }

    const tripDay = await store.getTripDay(request.tripId, dayId);
    if (!tripDay) {
      return {
        ok: false,
        status: 404,
        message: "Trip day not found.",
      };
    }
  }

  const sourceId = buildCustomSourceId(request.tripId, request.input.place);
  const poiFields = {
    source_type: request.input.place.sourceType,
    status: request.input.target.kind,
    day_id: dayId,
    name,
    category: request.input.place.sourceCategory || "Custom place",
    summary: request.input.place.displayName.trim() || null,
    lat: request.input.place.lat,
    lon: request.input.place.lon,
    raw_payload: {
      origin: "user_created",
      customPlace: true,
      displayName: request.input.place.displayName,
      query: request.input.place.query,
      sourceClass: request.input.place.sourceClass,
      sourceCategory: request.input.place.sourceCategory,
      countryName: request.input.place.countryName,
    },
  } as const;
  const existingRow = await store.getTripPoiBySource(request.tripId, "openstreetmap", sourceId);

  if (existingRow) {
    const existingPoi = mapTripPoi(existingRow);
    if (!existingPoi.isCustom || existingPoi.status !== "removed") {
      return {
        ok: false,
        status: 409,
        message: "This place is already in your trip.",
      };
    }

    const updatedPoi = await store.updateTripPoi(request.tripId, existingPoi.id, poiFields);
    if (!updatedPoi) {
      const latestRow = await store.getTripPoiBySource(request.tripId, "openstreetmap", sourceId);
      if (latestRow) {
        const latestPoi = mapTripPoi(latestRow);
        if (!latestPoi.isCustom || latestPoi.status !== "removed") {
          return {
            ok: false,
            status: 409,
            message: "This place is already in your trip.",
          };
        }
      }

      return {
        ok: false,
        status: 500,
        message: "We could not add this place right now.",
      };
    }

    return {
      ok: true,
      poi: mapTripPoi(updatedPoi),
    };
  }

  const nextSuggestionRank = await store.getNextSuggestionRank(request.tripId);
  const insertedPoi = await store.insertTripPoi(request.tripId, {
    source_provider: "openstreetmap",
    source_id: sourceId,
    suggestion_rank: nextSuggestionRank,
    ...poiFields,
  });

  if (!insertedPoi) {
    return {
      ok: false,
      status: 500,
      message: "We could not add this place right now.",
    };
  }

  return {
    ok: true,
    poi: mapTripPoi(insertedPoi),
  };
}

export async function createSuggestedTripPoi(
  store: TripSuggestedPoiStore,
  request: CreateCustomTripPoiRequest & { input: { place: SuggestedPoi; target: CreateCustomTripPoiTarget } },
): Promise<CreateCustomTripPoiResult> {
  const ownedTrip = await store.getOwnedTrip(request.tripId, request.userId);
  if (!ownedTrip) {
    return {
      ok: false,
      status: 404,
      message: "Trip not found.",
    };
  }

  let dayId: string | null = null;
  if (request.input.target.kind === "planned") {
    dayId = request.input.target.dayId.trim();
    if (!dayId) {
      return {
        ok: false,
        status: 400,
        message: "Choose a trip day before assigning this attraction.",
      };
    }

    const tripDay = await store.getTripDay(request.tripId, dayId);
    if (!tripDay) {
      return {
        ok: false,
        status: 404,
        message: "Trip day not found.",
      };
    }
  }

  const insertedPoi = await store.insertSuggestedTripPoi(request.tripId, {
    source_provider: "openstreetmap",
    source_id: request.input.place.sourceId,
    source_type: request.input.place.sourceType,
    status: request.input.target.kind,
    day_id: dayId,
    suggestion_rank: request.input.place.suggestionRank,
    name: request.input.place.name,
    category: request.input.place.category,
    summary: request.input.place.summary,
    lat: request.input.place.lat,
    lon: request.input.place.lon,
    raw_payload: request.input.place.rawPayload,
  });

  if (!insertedPoi) {
    return {
      ok: false,
      status: 500,
      message: "We could not add this place right now.",
    };
  }

  return {
    ok: true,
    poi: mapTripPoi(insertedPoi),
  };
}

interface QueryResult {
  data: Row | null;
  error: unknown;
}

interface SelectSingleChain {
  eq(column: string, value: unknown): SelectSingleChain;
  order(column: string, options?: { ascending?: boolean }): SelectSingleChain;
  limit(value: number): SelectSingleChain;
  single(): Promise<QueryResult>;
  maybeSingle(): Promise<QueryResult>;
}

interface InsertChain {
  select(columns: string): {
    single(): Promise<QueryResult>;
  };
}

interface UpdateSelectChain {
  single(): Promise<QueryResult>;
}

interface UpdateChain {
  eq(column: string, value: unknown): UpdateChain;
  select(columns: string): UpdateSelectChain;
}

interface SupabaseQueryTable {
  select(columns: string): SelectSingleChain;
  insert(values: Record<string, unknown>): InsertChain;
  update(values: Record<string, unknown>): UpdateChain;
}

interface SupabaseLikeClient {
  from(table: string): SupabaseQueryTable;
}

export function createTripCustomPoiStore(supabase: SupabaseLikeClient) {
  return {
    async getOwnedTrip(tripId: string, userId: string) {
      const result = await supabase.from("trips").select("id").eq("id", tripId).eq("user_id", userId).single();
      return result.error ? null : result.data;
    },
    async getTripDay(tripId: string, dayId: string) {
      const result = await supabase.from("trip_days").select("id").eq("trip_id", tripId).eq("id", dayId).single();
      return result.error ? null : result.data;
    },
    async getTripPoiBySource(tripId: string, sourceProvider: "openstreetmap", sourceId: string) {
      const result = await supabase
        .from("trip_pois")
        .select("*")
        .eq("trip_id", tripId)
        .eq("source_provider", sourceProvider)
        .eq("source_id", sourceId)
        .maybeSingle();
      return result.error ? null : result.data;
    },
    async getNextSuggestionRank(tripId: string) {
      const result = await supabase
        .from("trip_pois")
        .select("suggestion_rank")
        .eq("trip_id", tripId)
        .order("suggestion_rank", { ascending: false })
        .limit(1)
        .maybeSingle();

      if (result.error || typeof result.data?.suggestion_rank !== "number") {
        return 1;
      }

      return result.data.suggestion_rank + 1;
    },
    async insertTripPoi(tripId: string, row: TripPoiInsertRow) {
      const result = await supabase
        .from("trip_pois")
        .insert({
          trip_id: tripId,
          ...row,
        })
        .select("*")
        .single();

      return result.error ? null : result.data;
    },
    async insertSuggestedTripPoi(tripId: string, row: TripSuggestedPoiInsertRow) {
      const result = await supabase
        .from("trip_pois")
        .insert({
          trip_id: tripId,
          ...row,
        })
        .select("*")
        .single();

      return result.error ? null : result.data;
    },
    async updateTripPoi(
      tripId: string,
      poiId: string,
      patch: {
        source_type: string;
        status: "bucket_list" | "planned";
        day_id: string | null;
        name: string;
        category: string;
        summary: string | null;
        lat: number;
        lon: number;
        raw_payload: Record<string, unknown>;
      },
    ) {
      const result = await supabase
        .from("trip_pois")
        .update(patch)
        .eq("trip_id", tripId)
        .eq("id", poiId)
        .eq("status", "removed")
        .select("*")
        .single();

      return result.error ? null : result.data;
    },
  } satisfies TripCustomPoiStore;
}
