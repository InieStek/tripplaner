import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { canDropTripPoi, resolveTripPlannerDropTarget } from "./trip-planner-dnd";

const days = [{ id: "day-1", dayNumber: 1, tripDate: "2026-11-11" }];
const poi = {
  id: "poi-1",
  tripId: "trip-1",
  status: "suggested" as const,
  dayId: null,
  sourceId: "node/1",
  sourceType: "node",
  sourceProvider: "openstreetmap" as const,
  name: "MoMA",
  category: "museum",
  summary: null,
  lat: 40.7,
  lon: -74,
  suggestionRank: 1,
  rawPayload: {},
  isCustom: false,
};

describe("trip planner DnD targets", () => {
  it("accepts only bucket and known day destinations", () => {
    expect(resolveTripPlannerDropTarget("bucket", days)).toEqual({ kind: "bucket" });
    expect(resolveTripPlannerDropTarget("day:day-1", days)).toEqual({ kind: "day", dayId: "day-1" });
    expect(resolveTripPlannerDropTarget("suggested", days)).toBeNull();
    expect(resolveTripPlannerDropTarget("day:unknown", days)).toBeNull();
  });

  it("does not offer no-op drops", () => {
    expect(canDropTripPoi(poi, { kind: "bucket" })).toBe(true);
    expect(canDropTripPoi({ ...poi, status: "bucket_list" }, { kind: "bucket" })).toBe(false);
    expect(canDropTripPoi({ ...poi, status: "planned", dayId: "day-1" }, { kind: "day", dayId: "day-1" })).toBe(false);
  });

  it("keeps mutation routing in the shell and exposes an accessible handle", () => {
    const shellSource = readFileSync(resolve("src/components/trips/TripPlanningShell.tsx"), "utf8");
    const cardSource = readFileSync(resolve("src/components/trips/TripPlannerPoiCard.tsx"), "utf8");
    const discoverSource = readFileSync(resolve("src/components/trips/DiscoverPanel.tsx"), "utf8");
    const daySource = readFileSync(resolve("src/components/trips/TripPlannerDaySection.tsx"), "utf8");

    expect(shellSource).toContain("<DragDropProvider");
    expect(shellSource).toContain("<DragOverlay");
    expect(shellSource).toContain("onDragOver={handleDragOver}");
    expect(shellSource).toContain("dragTargetRef.current");
    expect(shellSource).toContain("canDropTripPoi(poi, target)");
    expect(shellSource).toContain("moveToBucketList(poi)");
    expect(shellSource).toContain("assignToDay(poi, day)");
    expect(cardSource).toContain("aria-label={`Drag ${poi.name}`}");
    expect(cardSource).toContain("handle: dragHandleElement");
    expect(cardSource).toContain("touch-none");
    expect(discoverSource).toContain('useDroppable({ id: "bucket"');
    expect(daySource).toContain("useDroppable({ id: `day:${section.day.id}`");
  });
});
