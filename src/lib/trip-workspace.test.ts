import { describe, expect, it } from "vitest";
import type { TripDay, TripPoiRecord } from "@/types";
import {
  applyOptimisticTripPoiUpdate,
  buildTripWorkspaceSnapshot,
  rollbackOptimisticTripPoiUpdate,
  type TripPoiRollbackSnapshot,
  upsertTripPoi,
} from "./trip-workspace";

const tripDays: TripDay[] = [
  { id: "day-1", dayNumber: 1, tripDate: "2026-07-20" },
  { id: "day-2", dayNumber: 2, tripDate: "2026-07-21" },
];

function createPoi(overrides: Partial<TripPoiRecord> = {}): TripPoiRecord {
  return {
    id: "poi-1",
    tripId: "trip-1",
    dayId: null,
    status: "suggested",
    sourceId: "source-1",
    sourceType: "node",
    sourceProvider: "openstreetmap",
    name: "Central Park",
    category: "Park",
    summary: null,
    lat: 40.7,
    lon: -73.9,
    suggestionRank: 1,
    rawPayload: {},
    ...overrides,
  };
}

describe("buildTripWorkspaceSnapshot", () => {
  it("derives suggested, bucket-list, and per-day planned views from the same canonical POI set", () => {
    const pois = [
      createPoi({ id: "poi-2", suggestionRank: 2, status: "bucket_list" }),
      createPoi({ id: "poi-1", suggestionRank: 1, status: "suggested" }),
      createPoi({ id: "poi-3", suggestionRank: 3, status: "planned", dayId: "day-2" }),
      createPoi({ id: "poi-4", suggestionRank: 4, status: "planned", dayId: "day-1" }),
    ];

    const snapshot = buildTripWorkspaceSnapshot(tripDays, pois);

    expect(snapshot.suggested.map((poi) => poi.id)).toEqual(["poi-1", "poi-2", "poi-3", "poi-4"]);
    expect(snapshot.bucketList.map((poi) => poi.id)).toEqual(["poi-2"]);
    expect(snapshot.plannedByDay).toEqual([
      {
        day: tripDays[0],
        pois: [expect.objectContaining({ id: "poi-4", dayId: "day-1", status: "planned" })],
      },
      {
        day: tripDays[1],
        pois: [expect.objectContaining({ id: "poi-3", dayId: "day-2", status: "planned" })],
      },
    ]);
  });
});

describe("upsertTripPoi", () => {
  it("replaces the existing canonical row for a POI instead of duplicating it", () => {
    const current = [createPoi({ id: "poi-1", status: "planned", dayId: "day-1" })];
    const next = upsertTripPoi(current, createPoi({ id: "poi-1", status: "planned", dayId: "day-2" }));

    expect(next).toHaveLength(1);
    expect(next[0]).toMatchObject({
      id: "poi-1",
      status: "planned",
      dayId: "day-2",
    });
  });
});

describe("workspace mutation helpers", () => {
  it("applies an optimistic POI update for immediate UI success", () => {
    const current = [createPoi({ id: "poi-1", status: "suggested" })];
    const next = createPoi({ id: "poi-1", status: "planned", dayId: "day-2" });

    const result = applyOptimisticTripPoiUpdate(current, next);

    expect(result).toEqual({
      pois: [expect.objectContaining({ id: "poi-1", status: "planned", dayId: "day-2" })],
      errorMessage: null,
    });
  });

  it("restores the previous POI set and captures the inline error on rollback", () => {
    const current = [createPoi({ id: "poi-1", status: "planned", dayId: "day-2" })];
    const snapshot: TripPoiRollbackSnapshot = {
      poiId: "poi-1",
      previousPoi: createPoi({ id: "poi-1", status: "bucket_list" }),
    };

    const result = rollbackOptimisticTripPoiUpdate(current, snapshot, "We could not update this attraction right now.");

    expect(result).toEqual({
      pois: [expect.objectContaining({ id: "poi-1", status: "bucket_list", dayId: null })],
      errorMessage: "We could not update this attraction right now.",
    });
  });

  it("rolls back only the failed POI and preserves unrelated successful updates", () => {
    const current = [
      createPoi({ id: "poi-1", status: "planned", dayId: "day-2" }),
      createPoi({ id: "poi-2", status: "planned", dayId: "day-1", suggestionRank: 2 }),
    ];
    const snapshot: TripPoiRollbackSnapshot = {
      poiId: "poi-1",
      previousPoi: createPoi({ id: "poi-1", status: "bucket_list" }),
    };

    const result = rollbackOptimisticTripPoiUpdate(current, snapshot, "We could not update this attraction right now.");

    expect(result.pois).toEqual([
      expect.objectContaining({ id: "poi-1", status: "bucket_list", dayId: null }),
      expect.objectContaining({ id: "poi-2", status: "planned", dayId: "day-1" }),
    ]);
  });
});
