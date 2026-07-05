import { describe, expect, it } from "vitest";
import { createCustomTripPoi, createTripCustomPoiStore, type TripCustomPoiStore } from "./trip-custom-poi";
import type { PlaceSuggestion } from "@/types";

type Row = Record<string, unknown>;

function createPlace(overrides: Partial<PlaceSuggestion> = {}): PlaceSuggestion {
  return {
    query: "Central Park",
    displayName: "Central Park, Manhattan, New York, United States",
    name: "Central Park",
    countryName: "United States",
    lat: 40.785091,
    lon: -73.968285,
    sourceId: "123",
    sourceType: "way",
    sourceClass: "leisure",
    sourceCategory: "park",
    ...overrides,
  };
}

function createStore(seed?: {
  trips?: Row[];
  tripDays?: Row[];
  tripPois?: Row[];
  failInsert?: boolean;
}): TripCustomPoiStore & { snapshot(): { tripPois: Row[] } } {
  const trips = new Map((seed?.trips ?? []).map((trip) => [String(trip.id), { ...trip }]));
  const tripDays = new Map((seed?.tripDays ?? []).map((day) => [String(day.id), { ...day }]));
  const tripPois = new Map((seed?.tripPois ?? []).map((poi) => [String(poi.id), { ...poi }]));
  let poiCounter = tripPois.size + 1;

  return {
    getOwnedTrip(tripId, userId) {
      const trip = trips.get(tripId);
      return Promise.resolve(trip?.user_id === userId ? { ...trip } : null);
    },
    getTripDay(tripId, dayId) {
      const day = tripDays.get(dayId);
      return Promise.resolve(day?.trip_id === tripId ? { ...day } : null);
    },
    getNextSuggestionRank(tripId) {
      const ranks = [...tripPois.values()]
        .filter((poi) => poi.trip_id === tripId && typeof poi.suggestion_rank === "number")
        .map((poi) => Number(poi.suggestion_rank));
      return Promise.resolve((ranks.length > 0 ? Math.max(...ranks) : 0) + 1);
    },
    insertTripPoi(tripId, row) {
      if (seed?.failInsert) {
        return Promise.resolve(null);
      }

      const id = `poi-${poiCounter++}`;
      const next = {
        id,
        trip_id: tripId,
        ...row,
      };
      tripPois.set(id, next);
      return Promise.resolve({ ...next });
    },
    snapshot() {
      return {
        tripPois: [...tripPois.values()].map((poi) => ({ ...poi })),
      };
    },
  };
}

describe("createCustomTripPoi", () => {
  it("creates a custom bucket-list place for the signed-in owner", async () => {
    const store = createStore({
      trips: [{ id: "trip-1", user_id: "user-1" }],
    });

    const result = await createCustomTripPoi(store, {
      tripId: "trip-1",
      userId: "user-1",
      input: {
        place: createPlace(),
        target: { kind: "bucket_list" },
      },
    });

    expect(result).toMatchObject({
      ok: true,
      poi: {
        tripId: "trip-1",
        status: "bucket_list",
        dayId: null,
        isCustom: true,
      },
    });
  });

  it("creates a custom planned place for a valid day", async () => {
    const store = createStore({
      trips: [{ id: "trip-1", user_id: "user-1" }],
      tripDays: [{ id: "day-1", trip_id: "trip-1" }],
      tripPois: [{ id: "poi-seed", trip_id: "trip-1", suggestion_rank: 3 }],
    });

    const result = await createCustomTripPoi(store, {
      tripId: "trip-1",
      userId: "user-1",
      input: {
        place: createPlace(),
        target: { kind: "planned", dayId: "day-1" },
      },
    });

    expect(result).toMatchObject({
      ok: true,
      poi: {
        status: "planned",
        dayId: "day-1",
        suggestionRank: 4,
      },
    });
  });

  it("rejects malformed coordinates before inserting", async () => {
    const store = createStore({
      trips: [{ id: "trip-1", user_id: "user-1" }],
    });

    const result = await createCustomTripPoi(store, {
      tripId: "trip-1",
      userId: "user-1",
      input: {
        place: createPlace({ lat: Number.NaN }),
        target: { kind: "bucket_list" },
      },
    });

    expect(result).toEqual({
      ok: false,
      status: 400,
      message: "Chosen place is missing valid coordinates.",
    });
  });

  it("rejects day IDs from a different trip", async () => {
    const store = createStore({
      trips: [{ id: "trip-1", user_id: "user-1" }],
      tripDays: [{ id: "day-x", trip_id: "trip-2" }],
    });

    const result = await createCustomTripPoi(store, {
      tripId: "trip-1",
      userId: "user-1",
      input: {
        place: createPlace(),
        target: { kind: "planned", dayId: "day-x" },
      },
    });

    expect(result).toEqual({
      ok: false,
      status: 404,
      message: "Trip day not found.",
    });
  });
});

describe("createTripCustomPoiStore", () => {
  it("wraps a Supabase-style client for custom place creation", async () => {
    const rows = {
      trip: { id: "trip-1", user_id: "user-1" },
      day: { id: "day-1", trip_id: "trip-1" },
      lastPoi: { suggestion_rank: 5 },
    };

    function createSelectResult(result: Row | null) {
      return Promise.resolve({
        data: result,
        error: result ? null : new Error("missing"),
      });
    }

    const supabase = {
      from(table: string) {
        return {
          select() {
            const filters = new Map<string, unknown>();
            const chain = {
              eq(column: string, value: unknown) {
                filters.set(column, value);
                return chain;
              },
              order() {
                return chain;
              },
              limit() {
                return chain;
              },
              single() {
                if (table === "trips") {
                  return createSelectResult(
                    filters.get("id") === rows.trip.id && filters.get("user_id") === rows.trip.user_id
                      ? rows.trip
                      : null,
                  );
                }

                if (table === "trip_days") {
                  return createSelectResult(
                    filters.get("id") === rows.day.id && filters.get("trip_id") === rows.day.trip_id ? rows.day : null,
                  );
                }

                return createSelectResult(null);
              },
              maybeSingle() {
                if (table === "trip_pois" && filters.get("trip_id") === "trip-1") {
                  return createSelectResult(rows.lastPoi);
                }

                return Promise.resolve({ data: null, error: null });
              },
            };

            return chain;
          },
          insert(values: Record<string, unknown>) {
            return {
              select() {
                return {
                  single() {
                    return createSelectResult({
                      id: "poi-1",
                      ...values,
                    });
                  },
                };
              },
            };
          },
        };
      },
    };

    const store = createTripCustomPoiStore(supabase);

    await expect(store.getOwnedTrip("trip-1", "user-1")).resolves.toEqual(rows.trip);
    await expect(store.getTripDay("trip-1", "day-1")).resolves.toEqual(rows.day);
    await expect(store.getNextSuggestionRank("trip-1")).resolves.toBe(6);
    await expect(
      store.insertTripPoi("trip-1", {
        source_provider: "openstreetmap",
        source_id: "custom:trip-1:way:123",
        source_type: "way",
        status: "bucket_list",
        day_id: null,
        suggestion_rank: 6,
        name: "Central Park",
        category: "park",
        summary: null,
        lat: 40.7,
        lon: -73.9,
        raw_payload: { origin: "user_created" },
      }),
    ).resolves.toMatchObject({
      trip_id: "trip-1",
      status: "bucket_list",
    });
  });
});
