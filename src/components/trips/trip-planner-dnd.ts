import type { TripDay, TripPoiRecord } from "@/types";

export type TripPlannerDropTarget = { kind: "bucket" } | { kind: "day"; dayId: string };

export function resolveTripPlannerDropTarget(
  rawTarget: string | null,
  tripDays: TripDay[],
): TripPlannerDropTarget | null {
  if (rawTarget === "bucket") {
    return { kind: "bucket" };
  }

  const dayId = rawTarget?.startsWith("day:") ? rawTarget.slice("day:".length) : null;
  return dayId && tripDays.some((day) => day.id === dayId) ? { kind: "day", dayId } : null;
}

export function canDropTripPoi(poi: TripPoiRecord, target: TripPlannerDropTarget) {
  return target.kind === "bucket"
    ? poi.status !== "bucket_list"
    : poi.dayId !== target.dayId || poi.status !== "planned";
}
