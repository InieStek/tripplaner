import { describe, expect, it } from "vitest";
import { applyGuestPoiTarget, buildGuestDemoState, createGuestCustomPoi } from "./guest-trip-state";
import { buildTripPlanningSnapshot } from "./trip-workspace";

describe("guest trip state", () => {
  it("builds a usable local demo planner state", () => {
    const state = buildGuestDemoState();

    expect(state.trip.id).toBe("guest-demo-nyc");
    expect(state.tripDays).toHaveLength(5);
    expect(state.pois.some((poi) => poi.status === "planned")).toBe(true);
    expect(state.pois.some((poi) => poi.status === "bucket_list")).toBe(true);
    expect(state.pois.some((poi) => poi.status === "suggested")).toBe(true);
  });

  it("updates guest POIs locally without persisted API state", () => {
    const state = buildGuestDemoState();
    const suggestedPoi = state.pois.find((poi) => poi.status === "suggested");
    const firstDay = state.tripDays[0];

    expect(suggestedPoi).toBeTruthy();
    expect(firstDay).toBeTruthy();

    if (!suggestedPoi) {
      throw new Error("Demo state is missing required fixtures");
    }

    const movedToBucket = applyGuestPoiTarget(suggestedPoi, { kind: "bucket_list" });
    expect(movedToBucket.status).toBe("bucket_list");
    expect(movedToBucket.dayId).toBeNull();

    const movedToDay = applyGuestPoiTarget(suggestedPoi, { kind: "planned", dayId: firstDay.id });
    expect(movedToDay.status).toBe("planned");
    expect(movedToDay.dayId).toBe(firstDay.id);
  });

  it("removes a guest POI from its day and map while retaining the canonical row", () => {
    const state = buildGuestDemoState();
    const plannedPoi = state.pois.find((poi) => poi.status === "planned" && poi.dayId);

    expect(plannedPoi).toBeTruthy();
    if (!plannedPoi?.dayId) {
      throw new Error("Demo state is missing a planned POI");
    }

    const removedPoi = applyGuestPoiTarget(plannedPoi, { kind: "removed" });
    const nextPois = state.pois.map((poi) => (poi.id === removedPoi.id ? removedPoi : poi));
    const snapshot = buildTripPlanningSnapshot(state.tripDays, nextPois, {
      activeDay: plannedPoi.dayId,
      showBucketListInAllDays: true,
    });

    expect(removedPoi).toMatchObject({
      id: plannedPoi.id,
      status: "removed",
      dayId: null,
    });
    expect(nextPois).toContainEqual(removedPoi);
    expect(snapshot.activeDay).toBe(plannedPoi.dayId);
    expect(snapshot.activeDaySection?.pois.map((poi) => poi.id)).not.toContain(plannedPoi.id);
    expect(snapshot.visibleMapPois.map((poi) => poi.id)).not.toContain(plannedPoi.id);
  });

  it("creates custom guest POIs with local user-created metadata", () => {
    const state = buildGuestDemoState();
    const customPoi = createGuestCustomPoi(
      state.trip.id,
      {
        query: "DUMBO",
        displayName: "DUMBO, Brooklyn, New York, United States",
        name: "DUMBO",
        countryName: "United States",
        lat: 40.7033,
        lon: -73.9881,
        sourceId: "demo-dumbo",
        sourceType: "node",
        sourceClass: "place",
        sourceCategory: "neighbourhood",
      },
      { kind: "bucket_list" },
      50,
    );

    expect(customPoi.isCustom).toBe(true);
    expect(customPoi.rawPayload.origin).toBe("user_created");
    expect(customPoi.status).toBe("bucket_list");
  });
});
