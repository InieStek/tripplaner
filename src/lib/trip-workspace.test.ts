import { describe, expect, it } from "vitest";
import type { TripDay, TripPoiRecord } from "@/types";
import {
  applyOptimisticTripPoiUpdate,
  buildTripPlanningSnapshot,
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
    isCustom: false,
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

describe("buildTripPlanningSnapshot", () => {
  it("derives visible map POIs for a focused day from the same canonical POI set", () => {
    const pois = [
      createPoi({ id: "poi-1", status: "planned", dayId: "day-1" }),
      createPoi({ id: "poi-2", status: "planned", dayId: "day-2", suggestionRank: 2 }),
      createPoi({ id: "poi-3", status: "bucket_list", suggestionRank: 3 }),
    ];

    const snapshot = buildTripPlanningSnapshot(tripDays, pois, {
      activeDay: "day-2",
      showBucketListInAllDays: false,
    });

    expect(snapshot.activeDaySection?.day.id).toBe("day-2");
    expect(snapshot.visibleMapPois.map((poi) => poi.id)).toEqual(["poi-2"]);
  });

  it("includes bucket-list POIs only when all-days mode explicitly enables them", () => {
    const pois = [
      createPoi({ id: "poi-1", status: "planned", dayId: "day-1" }),
      createPoi({ id: "poi-2", status: "planned", dayId: "day-2", suggestionRank: 2 }),
      createPoi({ id: "poi-3", status: "bucket_list", suggestionRank: 3 }),
    ];

    const hiddenBucketList = buildTripPlanningSnapshot(tripDays, pois, {
      activeDay: null,
      showBucketListInAllDays: false,
    });
    const visibleBucketList = buildTripPlanningSnapshot(tripDays, pois, {
      activeDay: null,
      showBucketListInAllDays: true,
    });

    expect(hiddenBucketList.visibleMapPois.map((poi) => poi.id)).toEqual(["poi-1", "poi-2"]);
    expect(visibleBucketList.visibleMapPois.map((poi) => poi.id)).toEqual(["poi-1", "poi-2", "poi-3"]);
  });

  it("keeps custom places out of the suggested pool while still showing them in bucket-list and planned sections", () => {
    const pois = [
      createPoi({ id: "poi-1", status: "suggested" }),
      createPoi({ id: "poi-2", status: "bucket_list", suggestionRank: 2, isCustom: true }),
      createPoi({ id: "poi-3", status: "planned", dayId: "day-1", suggestionRank: 3, isCustom: true }),
    ];

    const snapshot = buildTripWorkspaceSnapshot(tripDays, pois);

    expect(snapshot.suggested.map((poi) => poi.id)).toEqual(["poi-1"]);
    expect(snapshot.bucketList.map((poi) => poi.id)).toEqual(["poi-2"]);
    expect(snapshot.plannedByDay[0]?.pois.map((poi) => poi.id)).toEqual(["poi-3"]);
  });

  it("removes a POI from focused day markers when it moves back to bucket_list", () => {
    const current = [
      createPoi({ id: "poi-1", status: "planned", dayId: "day-1" }),
      createPoi({ id: "poi-2", status: "planned", dayId: "day-2", suggestionRank: 2 }),
    ];
    const movedPoi = createPoi({ id: "poi-1", status: "bucket_list", dayId: null });

    const nextPois = applyOptimisticTripPoiUpdate(current, movedPoi).pois;
    const daySnapshot = buildTripPlanningSnapshot(tripDays, nextPois, {
      activeDay: "day-1",
      showBucketListInAllDays: false,
    });
    const allDaysSnapshot = buildTripPlanningSnapshot(tripDays, nextPois, {
      activeDay: null,
      showBucketListInAllDays: true,
    });

    expect(daySnapshot.visibleMapPois.map((poi) => poi.id)).toEqual([]);
    expect(allDaysSnapshot.visibleMapPois.map((poi) => poi.id)).toEqual(["poi-2", "poi-1"]);
  });

  it("includes suggested POIs on the all-days map so discovery places are visible before assignment", () => {
    const pois = [
      createPoi({ id: "poi-1", status: "suggested" }),
      createPoi({ id: "poi-2", status: "planned", dayId: "day-1", suggestionRank: 2 }),
    ];

    const snapshot = buildTripPlanningSnapshot(tripDays, pois, {
      activeDay: null,
      showBucketListInAllDays: false,
    });

    expect(snapshot.visibleMapPois.map((poi) => poi.id)).toEqual(["poi-1", "poi-2"]);
  });

  it("filters weak memorial suggestions out of discovery and map views", () => {
    const pois = [
      createPoi({
        id: "poi-1",
        name: "Eric Garner Memorial",
        category: "Memorial",
        rawPayload: { tags: { historic: "memorial" } },
      }),
      createPoi({
        id: "poi-2",
        name: "National September 11 Memorial",
        category: "Memorial",
        rawPayload: { tags: { historic: "memorial" } },
        suggestionRank: 2,
      }),
      createPoi({ id: "poi-3", name: "Times Square", category: "Attraction", suggestionRank: 3 }),
    ];

    const snapshot = buildTripPlanningSnapshot(tripDays, pois, {
      activeDay: null,
      showBucketListInAllDays: false,
    });

    expect(snapshot.suggested.map((poi) => poi.name)).toEqual(["National September 11 Memorial", "Times Square"]);
    expect(snapshot.visibleMapPois.map((poi) => poi.name)).toEqual(["National September 11 Memorial", "Times Square"]);
  });

  it("keeps a removed provider attraction in Discover but out of timeline and map views", () => {
    const pois = [
      createPoi({ id: "poi-1", status: "removed", dayId: null }),
      createPoi({ id: "poi-2", status: "planned", dayId: "day-2", suggestionRank: 2 }),
    ];

    const workspace = buildTripWorkspaceSnapshot(tripDays, pois);
    const focused = buildTripPlanningSnapshot(tripDays, pois, {
      activeDay: "day-1",
      showBucketListInAllDays: true,
    });
    const allDays = buildTripPlanningSnapshot(tripDays, pois, {
      activeDay: null,
      showBucketListInAllDays: true,
    });

    expect(workspace.suggested.map((poi) => poi.id)).toContain("poi-1");
    expect(workspace.plannedByDay.flatMap((section) => section.pois).map((poi) => poi.id)).not.toContain("poi-1");
    expect(focused.visibleMapPois.map((poi) => poi.id)).not.toContain("poi-1");
    expect(allDays.visibleMapPois.map((poi) => poi.id)).not.toContain("poi-1");
  });

  it("preserves the focused day when its final planned attraction is removed", () => {
    const current = [createPoi({ id: "poi-1", status: "planned", dayId: "day-1" })];
    const removedPoi = createPoi({ id: "poi-1", status: "removed", dayId: null });
    const nextPois = applyOptimisticTripPoiUpdate(current, removedPoi).pois;
    const snapshot = buildTripPlanningSnapshot(tripDays, nextPois, {
      activeDay: "day-1",
      showBucketListInAllDays: false,
    });

    expect(snapshot.activeDay).toBe("day-1");
    expect(snapshot.activeDaySection).toEqual({ day: tripDays[0], pois: [] });
    expect(snapshot.visibleMapPois).toEqual([]);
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

  it("restores a failed removal to its original day and map without reverting another POI", () => {
    const current = [
      createPoi({ id: "poi-1", status: "removed", dayId: null }),
      createPoi({ id: "poi-2", status: "planned", dayId: "day-2", suggestionRank: 2 }),
    ];
    const snapshot: TripPoiRollbackSnapshot = {
      poiId: "poi-1",
      previousPoi: createPoi({ id: "poi-1", status: "planned", dayId: "day-1" }),
    };

    const result = rollbackOptimisticTripPoiUpdate(current, snapshot, "Removal failed.");
    const planning = buildTripPlanningSnapshot(tripDays, result.pois, {
      activeDay: "day-1",
      showBucketListInAllDays: false,
    });

    expect(planning.visibleMapPois.map((poi) => poi.id)).toEqual(["poi-1"]);
    expect(result.pois).toContainEqual(expect.objectContaining({ id: "poi-2", dayId: "day-2" }));
    expect(result.errorMessage).toBe("Removal failed.");
  });
});
