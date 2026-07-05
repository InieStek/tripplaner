import type { TripDay, TripPoiRecord } from "@/types";

export interface TripDayWorkspaceSection {
  day: TripDay;
  pois: TripPoiRecord[];
}

export interface TripWorkspaceSnapshot {
  suggested: TripPoiRecord[];
  bucketList: TripPoiRecord[];
  plannedByDay: TripDayWorkspaceSection[];
}

export interface TripWorkspaceMutationState {
  pois: TripPoiRecord[];
  errorMessage: string | null;
}

export interface TripPoiRollbackSnapshot {
  poiId: string;
  previousPoi: TripPoiRecord | null;
}

function bySuggestionRank(a: TripPoiRecord, b: TripPoiRecord) {
  return a.suggestionRank - b.suggestionRank;
}

export function buildTripWorkspaceSnapshot(tripDays: TripDay[], pois: TripPoiRecord[]): TripWorkspaceSnapshot {
  const suggested = [...pois].sort(bySuggestionRank);
  const bucketList = suggested.filter((poi) => poi.status === "bucket_list");
  const plannedByDay = tripDays.map((day) => ({
    day,
    pois: suggested.filter((poi) => poi.status === "planned" && poi.dayId === day.id),
  }));

  return {
    suggested,
    bucketList,
    plannedByDay,
  };
}

export function upsertTripPoi(pois: TripPoiRecord[], nextPoi: TripPoiRecord) {
  const next = pois.map((poi) => (poi.id === nextPoi.id ? nextPoi : poi));
  return next.some((poi) => poi.id === nextPoi.id) ? next : [...next, nextPoi];
}

export function applyOptimisticTripPoiUpdate(
  pois: TripPoiRecord[],
  nextPoi: TripPoiRecord,
): TripWorkspaceMutationState {
  return {
    pois: upsertTripPoi(pois, nextPoi),
    errorMessage: null,
  };
}

export function rollbackOptimisticTripPoiUpdate(
  pois: TripPoiRecord[],
  snapshot: TripPoiRollbackSnapshot,
  message: string,
): TripWorkspaceMutationState {
  const nextPois = snapshot.previousPoi
    ? upsertTripPoi(pois, snapshot.previousPoi)
    : pois.filter((poi) => poi.id !== snapshot.poiId);

  return {
    pois: nextPois,
    errorMessage: message,
  };
}
