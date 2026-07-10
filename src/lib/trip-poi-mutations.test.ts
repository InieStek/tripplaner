import { describe, expect, it } from "vitest";
import {
  createTripPoiMutationStore,
  transitionTripPoi,
  type TripPoiMutationStore,
  type TripPoiTransitionRequest,
} from "./trip-poi-mutations";

type Row = Record<string, unknown>;

function createRowStore(seed?: {
  trips?: Row[];
  tripDays?: Row[];
  tripPois?: Row[];
  failUpdate?: boolean;
  statusBeforeUpdate?: "suggested" | "bucket_list" | "planned" | "removed";
}): TripPoiMutationStore & { snapshot(): { trips: Row[]; tripDays: Row[]; tripPois: Row[] } } {
  const trips = new Map((seed?.trips ?? []).map((trip) => [String(trip.id), { ...trip }]));
  const tripDays = new Map((seed?.tripDays ?? []).map((day) => [String(day.id), { ...day }]));
  const tripPois = new Map((seed?.tripPois ?? []).map((poi) => [String(poi.id), { ...poi }]));

  return {
    getOwnedTrip(tripId, userId) {
      const trip = trips.get(tripId);
      return Promise.resolve(trip?.user_id === userId ? { ...trip } : null);
    },
    getTripPoi(tripId, poiId) {
      const poi = tripPois.get(poiId);
      return Promise.resolve(poi?.trip_id === tripId ? { ...poi } : null);
    },
    getTripDay(tripId, dayId) {
      const day = tripDays.get(dayId);
      return Promise.resolve(day?.trip_id === tripId ? { ...day } : null);
    },
    updateTripPoi(tripId, poiId, patch, expectedStatus) {
      let current = tripPois.get(poiId);
      if (!current?.trip_id || current.trip_id !== tripId) {
        return Promise.resolve(null);
      }

      if (seed?.statusBeforeUpdate) {
        current = {
          ...current,
          status: seed.statusBeforeUpdate,
          day_id: seed.statusBeforeUpdate === "planned" ? current.day_id : null,
        };
        tripPois.set(poiId, current);
      }

      if (expectedStatus && current.status !== expectedStatus) {
        return Promise.resolve(null);
      }

      if (seed?.failUpdate) {
        return Promise.resolve(null);
      }

      const next = {
        ...current,
        status: patch.status,
        day_id: patch.day_id,
      };
      tripPois.set(poiId, next);
      return Promise.resolve({ ...next });
    },
    snapshot() {
      return {
        trips: [...trips.values()].map((trip) => ({ ...trip })),
        tripDays: [...tripDays.values()].map((day) => ({ ...day })),
        tripPois: [...tripPois.values()].map((poi) => ({ ...poi })),
      };
    },
  };
}

const baseTrip = {
  id: "trip-1",
  user_id: "user-1",
};

const otherTrip = {
  id: "trip-2",
  user_id: "user-1",
};

const baseDays = [
  {
    id: "day-1",
    trip_id: "trip-1",
    day_number: 1,
    trip_date: "2026-07-20",
  },
  {
    id: "day-2",
    trip_id: "trip-1",
    day_number: 2,
    trip_date: "2026-07-21",
  },
  {
    id: "day-x",
    trip_id: "trip-2",
    day_number: 1,
    trip_date: "2026-08-01",
  },
];

function createPoi(overrides: Partial<Row> = {}) {
  return {
    id: "poi-1",
    trip_id: "trip-1",
    day_id: null,
    status: "suggested",
    source_id: "osm-1",
    source_type: "node",
    source_provider: "openstreetmap",
    name: "Central Park",
    category: "Park",
    summary: null,
    lat: 40.7,
    lon: -73.9,
    suggestion_rank: 1,
    raw_payload: {},
    ...overrides,
  };
}

async function runTransition(
  store: TripPoiMutationStore,
  target: TripPoiTransitionRequest["target"],
  overrides: Partial<Omit<TripPoiTransitionRequest, "target">> = {},
) {
  return transitionTripPoi(store, {
    tripId: "trip-1",
    poiId: "poi-1",
    userId: "user-1",
    target,
    ...overrides,
  });
}

describe("transitionTripPoi", () => {
  it("moves a suggested POI into bucket_list and clears day_id", async () => {
    const store = createRowStore({
      trips: [baseTrip],
      tripDays: baseDays,
      tripPois: [createPoi()],
    });

    const result = await runTransition(store, { kind: "bucket_list" });

    expect(result).toMatchObject({
      ok: true,
      poi: {
        id: "poi-1",
        status: "bucket_list",
        dayId: null,
      },
    });
  });

  it("moves a planned POI back to bucket_list and clears day_id", async () => {
    const store = createRowStore({
      trips: [baseTrip],
      tripDays: baseDays,
      tripPois: [createPoi({ status: "planned", day_id: "day-1" })],
    });

    const result = await runTransition(store, { kind: "bucket_list" });

    expect(result).toMatchObject({
      ok: true,
      poi: {
        id: "poi-1",
        status: "bucket_list",
        dayId: null,
      },
    });
  });

  it("moves a suggested POI to planned for a valid day", async () => {
    const store = createRowStore({
      trips: [baseTrip],
      tripDays: baseDays,
      tripPois: [createPoi()],
    });

    const result = await runTransition(store, { kind: "planned", dayId: "day-1" });

    expect(result).toMatchObject({
      ok: true,
      poi: {
        id: "poi-1",
        status: "planned",
        dayId: "day-1",
      },
    });
  });

  it("moves a bucket_list POI to planned for a valid day", async () => {
    const store = createRowStore({
      trips: [baseTrip],
      tripDays: baseDays,
      tripPois: [createPoi({ status: "bucket_list" })],
    });

    const result = await runTransition(store, { kind: "planned", dayId: "day-2" });

    expect(result).toMatchObject({
      ok: true,
      poi: {
        id: "poi-1",
        status: "planned",
        dayId: "day-2",
      },
    });
  });

  it("reassigns an already planned POI to the new day without duplicating it", async () => {
    const store = createRowStore({
      trips: [baseTrip],
      tripDays: baseDays,
      tripPois: [createPoi({ status: "planned", day_id: "day-1" })],
    });

    const result = await runTransition(store, { kind: "planned", dayId: "day-2" });

    expect(result).toMatchObject({
      ok: true,
      poi: {
        id: "poi-1",
        status: "planned",
        dayId: "day-2",
      },
    });
    expect(store.snapshot().tripPois).toHaveLength(1);
    expect(store.snapshot().tripPois[0]).toMatchObject({
      id: "poi-1",
      day_id: "day-2",
      status: "planned",
    });
  });

  it("removes a planned POI and clears its day assignment", async () => {
    const store = createRowStore({
      trips: [baseTrip],
      tripDays: baseDays,
      tripPois: [createPoi({ status: "planned", day_id: "day-1" })],
    });

    const result = await runTransition(store, { kind: "removed" });

    expect(result).toMatchObject({
      ok: true,
      poi: {
        id: "poi-1",
        status: "removed",
        dayId: null,
      },
    });
    expect(store.snapshot().tripPois[0]).toMatchObject({
      status: "removed",
      day_id: null,
    });
  });

  it("treats removing an already removed POI as an idempotent success", async () => {
    const store = createRowStore({
      trips: [baseTrip],
      tripDays: baseDays,
      tripPois: [createPoi({ status: "removed", day_id: null })],
      failUpdate: true,
    });

    const result = await runTransition(store, { kind: "removed" });

    expect(result).toMatchObject({
      ok: true,
      poi: {
        status: "removed",
        dayId: null,
      },
    });
  });

  it("treats a concurrent removal as idempotent when compare-and-set loses the race", async () => {
    const store = createRowStore({
      trips: [baseTrip],
      tripDays: baseDays,
      tripPois: [createPoi({ status: "planned", day_id: "day-1" })],
      statusBeforeUpdate: "removed",
    });

    const result = await runTransition(store, { kind: "removed" });

    expect(result).toMatchObject({
      ok: true,
      poi: {
        status: "removed",
        dayId: null,
      },
    });
  });

  it("rejects removal when a concurrent request moves the POI out of planned state", async () => {
    const store = createRowStore({
      trips: [baseTrip],
      tripDays: baseDays,
      tripPois: [createPoi({ status: "planned", day_id: "day-1" })],
      statusBeforeUpdate: "bucket_list",
    });

    const result = await runTransition(store, { kind: "removed" });

    expect(result).toEqual({
      ok: false,
      status: 409,
      message: "Only planned attractions can be removed.",
    });
    expect(store.snapshot().tripPois[0]).toMatchObject({
      status: "bucket_list",
      day_id: null,
    });
  });

  it.each(["suggested", "bucket_list"] as const)("rejects removal from %s state", async (status) => {
    const store = createRowStore({
      trips: [baseTrip],
      tripDays: baseDays,
      tripPois: [createPoi({ status })],
    });

    const result = await runTransition(store, { kind: "removed" });

    expect(result).toEqual({
      ok: false,
      status: 409,
      message: "Only planned attractions can be removed.",
    });
  });

  it("rejects unknown trips", async () => {
    const store = createRowStore({
      trips: [],
      tripDays: baseDays,
      tripPois: [createPoi()],
    });

    const result = await runTransition(store, { kind: "bucket_list" });

    expect(result).toEqual({
      ok: false,
      status: 404,
      message: "Trip not found.",
    });
  });

  it("rejects foreign POI IDs", async () => {
    const store = createRowStore({
      trips: [baseTrip],
      tripDays: baseDays,
      tripPois: [createPoi()],
    });

    const result = await runTransition(store, { kind: "bucket_list" }, { poiId: "poi-missing" });

    expect(result).toEqual({
      ok: false,
      status: 404,
      message: "Attraction not found.",
    });
  });

  it("rejects day IDs from a different trip", async () => {
    const store = createRowStore({
      trips: [baseTrip, otherTrip],
      tripDays: baseDays,
      tripPois: [createPoi()],
    });

    const result = await runTransition(store, { kind: "planned", dayId: "day-x" });

    expect(result).toEqual({
      ok: false,
      status: 404,
      message: "Trip day not found.",
    });
  });

  it("rejects a blank dayId before attempting the update", async () => {
    const store = createRowStore({
      trips: [baseTrip],
      tripDays: baseDays,
      tripPois: [createPoi()],
    });

    const result = await runTransition(store, { kind: "planned", dayId: "  " });

    expect(result).toEqual({
      ok: false,
      status: 400,
      message: "Choose a trip day before assigning this attraction.",
    });
  });

  it("returns a 500-style result when the write fails", async () => {
    const store = createRowStore({
      trips: [baseTrip],
      tripDays: baseDays,
      tripPois: [createPoi({ status: "planned", day_id: "day-1" })],
      failUpdate: true,
    });

    const result = await runTransition(store, { kind: "removed" });

    expect(result).toEqual({
      ok: false,
      status: 500,
      message: "We could not update this attraction right now.",
    });
  });
});

describe("createTripPoiMutationStore", () => {
  it("builds a store contract around a Supabase-style client", async () => {
    const rows = {
      trip: { id: "trip-1", user_id: "user-1" },
      poi: createPoi({ status: "planned", day_id: "day-1" }),
      day: baseDays[0],
    };

    function createSelectSingle(result: Row | null) {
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
              single() {
                if (table === "trips") {
                  return createSelectSingle(
                    filters.get("id") === rows.trip.id && filters.get("user_id") === rows.trip.user_id
                      ? rows.trip
                      : null,
                  );
                }

                if (table === "trip_pois") {
                  return createSelectSingle(
                    filters.get("id") === rows.poi.id && filters.get("trip_id") === rows.poi.trip_id ? rows.poi : null,
                  );
                }

                if (table === "trip_days") {
                  return createSelectSingle(
                    filters.get("id") === rows.day.id && filters.get("trip_id") === rows.day.trip_id ? rows.day : null,
                  );
                }

                return createSelectSingle(null);
              },
            };

            return chain;
          },
          update(values: Record<string, unknown>) {
            const filters = new Map<string, unknown>();
            return {
              eq(column: string, value: unknown) {
                filters.set(column, value);
                return this;
              },
              select() {
                return {
                  single() {
                    if (table !== "trip_pois") {
                      return createSelectSingle(null);
                    }

                    const matches =
                      filters.get("id") === rows.poi.id &&
                      filters.get("trip_id") === rows.poi.trip_id &&
                      filters.get("status") === rows.poi.status;
                    return createSelectSingle(matches ? { ...rows.poi, ...values } : null);
                  },
                };
              },
            };
          },
        };
      },
    };

    const store = createTripPoiMutationStore(supabase);

    await expect(store.getOwnedTrip("trip-1", "user-1")).resolves.toEqual(rows.trip);
    await expect(store.getTripPoi("trip-1", "poi-1")).resolves.toEqual(rows.poi);
    await expect(store.getTripDay("trip-1", "day-1")).resolves.toEqual(rows.day);
    await expect(
      store.updateTripPoi(
        "trip-1",
        "poi-1",
        {
          status: "removed",
          day_id: null,
        },
        "planned",
      ),
    ).resolves.toMatchObject({
      id: "poi-1",
      status: "removed",
      day_id: null,
    });
  });
});
