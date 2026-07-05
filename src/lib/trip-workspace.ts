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

export type TripPlanningActiveDay = string | null;

export interface TripPlanningMapState {
  activeDay: TripPlanningActiveDay;
  showBucketListInAllDays: boolean;
}

export interface TripPlanningSnapshot extends TripWorkspaceSnapshot {
  activeDay: TripPlanningActiveDay;
  activeDaySection: TripDayWorkspaceSection | null;
  visibleMapPois: TripPoiRecord[];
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

export function isUserCreatedTripPoi(poi: TripPoiRecord) {
  return poi.isCustom;
}

export function buildTripWorkspaceSnapshot(tripDays: TripDay[], pois: TripPoiRecord[]): TripWorkspaceSnapshot {
  const suggested = [...pois].filter((poi) => !isUserCreatedTripPoi(poi)).sort(bySuggestionRank);
  const bucketList = suggested.filter((poi) => poi.status === "bucket_list");
  const customBucketList = pois
    .filter((poi) => poi.status === "bucket_list" && isUserCreatedTripPoi(poi))
    .sort(bySuggestionRank);
  const plannedByDay = tripDays.map((day) => ({
    day,
    pois: [...pois].filter((poi) => poi.status === "planned" && poi.dayId === day.id).sort(bySuggestionRank),
  }));

  return {
    suggested,
    bucketList: [...bucketList, ...customBucketList],
    plannedByDay,
  };
}

export function buildTripPlanningSnapshot(
  tripDays: TripDay[],
  pois: TripPoiRecord[],
  mapState: TripPlanningMapState,
): TripPlanningSnapshot {
  const workspace = buildTripWorkspaceSnapshot(tripDays, pois);
  const activeDaySection =
    mapState.activeDay === null
      ? null
      : (workspace.plannedByDay.find((section) => section.day.id === mapState.activeDay) ?? null);
  const visibleMapPois =
    mapState.activeDay === null
      ? [
          ...workspace.plannedByDay.flatMap((section) => section.pois),
          ...(mapState.showBucketListInAllDays ? workspace.bucketList : []),
        ]
      : (activeDaySection?.pois ?? []);

  return {
    ...workspace,
    activeDay: mapState.activeDay,
    activeDaySection,
    visibleMapPois,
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
