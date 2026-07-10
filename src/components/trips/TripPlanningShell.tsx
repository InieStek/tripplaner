import { startTransition, useDeferredValue, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import GuestSaveDialog from "@/components/trips/GuestSaveDialog";
import DiscoverPanel from "@/components/trips/DiscoverPanel";
import MobilePlannerNav, { type MobilePlannerView } from "@/components/trips/MobilePlannerNav";
import SchedulePanel from "@/components/trips/SchedulePanel";
import TripPlannerMapPanel from "@/components/trips/TripPlannerMapPanel";
import TripPlannerPoiCard from "@/components/trips/TripPlannerPoiCard";
import { Button } from "@/components/ui/button";
import {
  applyOptimisticTripPoiUpdate,
  buildTripPlanningSnapshot,
  buildTripWorkspaceSnapshot,
  rollbackOptimisticTripPoiUpdate,
  type TripPlanningActiveDay,
  upsertTripPoi,
} from "@/lib/trip-workspace";
import {
  applyGuestPoiTarget,
  createGuestTripEnvelope,
  createGuestCustomPoi,
  expireGuestSaveIntent,
  markGuestTripSaved,
  readGuestTripEnvelope,
  startGuestSaveIntent,
  updateGuestTripPois,
  writeGuestTripEnvelope,
  type GuestTripEnvelope,
} from "@/lib/guest-trip-state";
import type { TripMapViewport } from "@/lib/trip-map";
import type { TripDay, TripDraft, TripPoiRecord } from "@/types";
import type { PlaceSuggestion } from "@/types";
import { getTripPoiDisplayGroup, type TripPoiDisplayGroup } from "@/components/trips/trip-poi-display";

interface Props {
  trip: TripDraft;
  tripDays: TripDay[];
  pois: TripPoiRecord[];
  guestMode?: {
    enabled: boolean;
    nextPath: string;
    storageKey: string;
    authenticated: boolean;
    savePending: boolean;
  };
}

interface MutationResponse {
  poi: TripPoiRecord;
}

interface PickerState {
  context: "suggested" | "bucket" | "planned";
  poiId: string;
}

interface SectionToggleState {
  bucket: boolean;
  suggested: boolean;
  days: Record<string, boolean>;
}

type PoiCardContext = "suggested" | "bucket" | "planned";
type PoiGroupFilter = TripPoiDisplayGroup | "all";

const MAX_DISPLAYED_PARKS = 3;
const GUEST_STORAGE_ERROR =
  "We could not safely store your demo edits in this browser. Check browser storage settings and try again.";
const GUEST_SNAPSHOT_MISSING_ERROR =
  "We could not find the original demo edits in this browser. No default trip was saved.";

interface GuestInitialization {
  envelope: GuestTripEnvelope | null;
  pois: TripPoiRecord[];
  storageError: string | null;
}

type GuestSaveState = "idle" | "pending" | "error" | "saved";

function limitDisplayedParks(pois: TripPoiRecord[]) {
  let parkCount = 0;

  return pois.filter((poi) => {
    if (getTripPoiDisplayGroup(poi) !== "park") {
      return true;
    }

    parkCount += 1;
    return parkCount <= MAX_DISPLAYED_PARKS;
  });
}

function useCompactLayout() {
  return useSyncExternalStore(
    (onStoreChange) => {
      if (typeof window === "undefined") {
        return () => undefined;
      }

      const media = window.matchMedia("(max-width: 1279px)");
      media.addEventListener("change", onStoreChange);

      return () => {
        media.removeEventListener("change", onStoreChange);
      };
    },
    () => (typeof window !== "undefined" ? window.matchMedia("(max-width: 1279px)").matches : false),
    () => false,
  );
}

function mutationErrorMessage(payload: { error?: string } | MutationResponse) {
  return "error" in payload && typeof payload.error === "string"
    ? payload.error
    : "We could not update this attraction right now.";
}

function isMaterializedPoi(poi: TripPoiRecord) {
  return !poi.id.startsWith("seed-");
}

export default function TripPlanningShell({ trip, tripDays, pois: initialPois, guestMode }: Props) {
  const [guestInitialization] = useState<GuestInitialization | null>(() => {
    if (!guestMode?.enabled || !guestMode.storageKey || typeof window === "undefined") {
      return null;
    }

    const result = readGuestTripEnvelope(guestMode.storageKey);
    if (result.ok) {
      return {
        envelope: result.envelope,
        pois: result.envelope.pois,
        storageError: null,
      };
    }

    if (result.reason === "missing" && guestMode.savePending) {
      return {
        envelope: null,
        pois: initialPois,
        storageError: GUEST_SNAPSHOT_MISSING_ERROR,
      };
    }

    if (result.reason === "missing") {
      try {
        return {
          envelope: createGuestTripEnvelope(initialPois),
          pois: initialPois,
          storageError: null,
        };
      } catch {
        return {
          envelope: null,
          pois: initialPois,
          storageError: GUEST_STORAGE_ERROR,
        };
      }
    }

    return {
      envelope: null,
      pois: initialPois,
      storageError: GUEST_STORAGE_ERROR,
    };
  });
  const [pois, setPois] = useState(() => guestInitialization?.pois ?? initialPois);
  const [activeDay, setActiveDay] = useState<TripPlanningActiveDay>(null);
  const [mobileView, setMobileView] = useState<MobilePlannerView>("plan");
  const [isGuestSaveDialogOpen, setIsGuestSaveDialogOpen] = useState(false);
  const [guestStorageError, setGuestStorageError] = useState<string | null>(guestInitialization?.storageError ?? null);
  const [guestSaveState, setGuestSaveState] = useState<GuestSaveState>("idle");
  const [guestSaveError, setGuestSaveError] = useState<string | null>(null);
  const isCompactLayout = useCompactLayout();
  const isGuestMode = guestMode?.enabled ?? false;
  const [showBucketListInAllDays, setShowBucketListInAllDays] = useState(false);
  const [pendingByPoiId, setPendingByPoiId] = useState<Record<string, boolean>>({});
  const [errorByPoiId, setErrorByPoiId] = useState<Record<string, string | null>>({});
  const [pickerState, setPickerState] = useState<PickerState | null>(null);
  const [tripMapViewport, setTripMapViewport] = useState<TripMapViewport | null>(null);
  const [openDetailsByContext, setOpenDetailsByContext] = useState<Record<PoiCardContext, string>>({
    bucket: "",
    planned: "",
    suggested: "",
  });
  const [sectionState, setSectionState] = useState<SectionToggleState>(() => ({
    bucket: true,
    suggested: true,
    days: Object.fromEntries(tripDays.map((day) => [day.id, true])),
  }));
  const [bucketGroupFilter, setBucketGroupFilter] = useState<PoiGroupFilter>("all");
  const [suggestedGroupFilter, setSuggestedGroupFilter] = useState<PoiGroupFilter>("all");
  const activePickerRef = useRef<HTMLElement | null>(null);
  const guestEnvelopeRef = useRef<GuestTripEnvelope | null>(guestInitialization?.envelope ?? null);
  const deferredPois = useDeferredValue(pois);
  const isUiRefreshing = deferredPois !== pois;

  const snapshot = useMemo(() => buildTripWorkspaceSnapshot(tripDays, deferredPois), [tripDays, deferredPois]);
  const displayedSuggestedPois = limitDisplayedParks(snapshot.suggested);
  const hiddenSuggestedParks = snapshot.suggested.length - displayedSuggestedPois.length;
  const displayedBucketPois = limitDisplayedParks(snapshot.bucketList);
  const hiddenBucketParks = snapshot.bucketList.length - displayedBucketPois.length;
  const visibleMapPoiIds = useMemo(
    () =>
      buildTripPlanningSnapshot(tripDays, deferredPois, {
        activeDay,
        showBucketListInAllDays,
      }).visibleMapPois.map((poi) => poi.id),
    [activeDay, deferredPois, showBucketListInAllDays, tripDays],
  );

  useEffect(() => {
    if (!isGuestMode || !guestMode?.storageKey || !guestEnvelopeRef.current) {
      return;
    }

    const nextEnvelope = updateGuestTripPois(guestEnvelopeRef.current, pois);
    guestEnvelopeRef.current = nextEnvelope;
    const result = writeGuestTripEnvelope(guestMode.storageKey, nextEnvelope);
    setGuestStorageError(result.ok ? null : GUEST_STORAGE_ERROR);
  }, [guestMode?.storageKey, isGuestMode, pois]);

  function startGuestAuthentication() {
    if (!guestMode?.storageKey || !guestEnvelopeRef.current) {
      return { ok: false as const, error: guestStorageError ?? GUEST_STORAGE_ERROR };
    }

    const result = startGuestSaveIntent(guestMode.storageKey, guestEnvelopeRef.current);
    if (!result.ok) {
      setGuestStorageError(GUEST_STORAGE_ERROR);
      return { ok: false as const, error: GUEST_STORAGE_ERROR };
    }

    guestEnvelopeRef.current = result.envelope;
    setGuestStorageError(null);
    return { ok: true as const };
  }

  async function saveAuthenticatedGuestTrip() {
    if (!guestMode?.authenticated || guestSaveState === "pending") {
      return;
    }

    let envelope = guestEnvelopeRef.current;
    if (!envelope) {
      setGuestSaveState("error");
      setGuestSaveError(guestStorageError ?? GUEST_SNAPSHOT_MISSING_ERROR);
      return;
    }

    setGuestSaveError(null);
    const refreshedEnvelope = expireGuestSaveIntent(envelope);
    if (!refreshedEnvelope.saveIntent) {
      const intentResult = startGuestSaveIntent(guestMode.storageKey, refreshedEnvelope);
      if (!intentResult.ok) {
        setGuestSaveState("error");
        setGuestSaveError(GUEST_STORAGE_ERROR);
        return;
      }

      envelope = intentResult.envelope;
      guestEnvelopeRef.current = envelope;
    }

    setGuestSaveState("pending");

    try {
      const response = await fetch("/api/trips/import-demo", {
        method: "POST",
        headers: {
          Accept: "application/json",
          "Content-Type": "application/json",
        },
        body: JSON.stringify(envelope),
      });
      const payload = (await response.json().catch(() => ({}))) as { error?: string; tripId?: string };

      if (!response.ok || typeof payload.tripId !== "string") {
        throw new Error(payload.error ?? "We could not save this trip right now.");
      }

      const savedEnvelope = markGuestTripSaved(envelope, payload.tripId);
      const savedResult = writeGuestTripEnvelope(guestMode.storageKey, savedEnvelope);
      if (!savedResult.ok) {
        throw new Error("The trip was saved, but local recovery state could not be updated. Retry to continue.");
      }

      guestEnvelopeRef.current = savedResult.envelope;
      setGuestSaveState("saved");
      window.location.assign(`/trips/${payload.tripId}`);
    } catch (error) {
      setGuestSaveState("error");
      setGuestSaveError(error instanceof Error ? error.message : "We could not save this trip right now.");
    }
  }

  useEffect(() => {
    if (!pickerState) {
      return;
    }

    function handlePointerDown(event: PointerEvent) {
      if (!activePickerRef.current?.contains(event.target as Node)) {
        setPickerState(null);
      }
    }

    document.addEventListener("pointerdown", handlePointerDown);

    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
    };
  }, [pickerState]);

  async function mutatePoi(
    poi: TripPoiRecord,
    nextPoi: TripPoiRecord,
    request: () => Promise<Response>,
    options?: { closePicker?: boolean },
  ) {
    const rollbackSnapshot = {
      poiId: poi.id,
      previousPoi: pois.find((currentPoi) => currentPoi.id === poi.id) ?? null,
    };

    setErrorByPoiId((prev) => ({ ...prev, [poi.id]: null }));
    setPendingByPoiId((prev) => ({ ...prev, [poi.id]: true }));

    startTransition(() => {
      setPois((current) => applyOptimisticTripPoiUpdate(current, nextPoi).pois);
    });

    if (options?.closePicker) {
      setPickerState(null);
    }

    try {
      const response = await request();
      const payload = (await response.json()) as { error?: string } | MutationResponse;

      if (!response.ok || !("poi" in payload)) {
        throw new Error(mutationErrorMessage(payload));
      }

      startTransition(() => {
        setPois((current) => upsertTripPoi(current, payload.poi));
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : "We could not update this attraction right now.";
      startTransition(() => {
        setPois((current) => rollbackOptimisticTripPoiUpdate(current, rollbackSnapshot, message).pois);
      });
      setErrorByPoiId((prev) => ({
        ...prev,
        [poi.id]: message,
      }));
    } finally {
      setPendingByPoiId((prev) => ({ ...prev, [poi.id]: false }));
    }
  }

  function assignToDay(poi: TripPoiRecord, day: TripDay) {
    if (isGuestMode) {
      startTransition(() => {
        setPois((current) => upsertTripPoi(current, applyGuestPoiTarget(poi, { kind: "planned", dayId: day.id })));
      });
      setActiveDay(day.id);
      return;
    }

    if (!isMaterializedPoi(poi)) {
      void materializeSuggestedPoi(poi, { kind: "planned", dayId: day.id });
      return;
    }

    void mutatePoi(
      poi,
      {
        ...poi,
        status: "planned",
        dayId: day.id,
      },
      () =>
        fetch(`/api/trips/${trip.id}/pois/${poi.id}/assign`, {
          method: "POST",
          headers: {
            Accept: "application/json",
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ dayId: day.id }),
        }),
      { closePicker: true },
    );
  }

  function moveToBucketList(poi: TripPoiRecord) {
    if (isGuestMode) {
      startTransition(() => {
        setPois((current) => upsertTripPoi(current, applyGuestPoiTarget(poi, { kind: "bucket_list" })));
      });
      setActiveDay(null);
      setShowBucketListInAllDays(true);
      setPickerState(null);
      return;
    }

    if (!isMaterializedPoi(poi)) {
      void materializeSuggestedPoi(poi, { kind: "bucket_list" });
      return;
    }

    void mutatePoi(
      poi,
      {
        ...poi,
        status: "bucket_list",
        dayId: null,
      },
      () =>
        fetch(`/api/trips/${trip.id}/pois/${poi.id}/bucket`, {
          method: "POST",
          headers: {
            Accept: "application/json",
          },
        }),
      { closePicker: true },
    );
  }

  function removePlannedPoi(poi: TripPoiRecord) {
    if (isGuestMode) {
      startTransition(() => {
        setPois((current) => upsertTripPoi(current, applyGuestPoiTarget(poi, { kind: "removed" })));
      });
      setPickerState(null);
      return;
    }

    void mutatePoi(
      poi,
      {
        ...poi,
        status: "removed",
        dayId: null,
      },
      () =>
        fetch(`/api/trips/${trip.id}/pois/${poi.id}/remove`, {
          method: "POST",
          headers: {
            Accept: "application/json",
          },
        }),
      { closePicker: true },
    );
  }

  async function createCustomPlace(input: {
    place: PlaceSuggestion;
    target: { kind: "bucket_list" } | { kind: "planned"; dayId: string };
  }) {
    if (isGuestMode) {
      const nextPoi = createGuestCustomPoi(
        trip.id,
        input.place,
        input.target,
        pois.reduce((maxRank, poi) => Math.max(maxRank, poi.suggestionRank), 0) + 1,
      );

      startTransition(() => {
        setPois((current) => upsertTripPoi(current, nextPoi));
      });

      if (input.target.kind === "planned") {
        setActiveDay(input.target.dayId);
      } else {
        setActiveDay(null);
        setShowBucketListInAllDays(true);
      }

      return { ok: true as const };
    }

    try {
      const response = await fetch(`/api/trips/${trip.id}/pois`, {
        method: "POST",
        headers: {
          Accept: "application/json",
          "Content-Type": "application/json",
        },
        body: JSON.stringify(input),
      });
      const payload = (await response.json()) as { error?: string; poi?: TripPoiRecord };

      if (!response.ok || !payload.poi) {
        return {
          ok: false as const,
          error: payload.error ?? "We could not add this place right now.",
        };
      }

      startTransition(() => {
        setPois((current) => upsertTripPoi(current, payload.poi));
      });

      if (input.target.kind === "planned") {
        setActiveDay(input.target.dayId);
      } else {
        setActiveDay(null);
        setShowBucketListInAllDays(true);
      }

      return { ok: true as const };
    } catch (error) {
      return {
        ok: false as const,
        error: error instanceof Error ? error.message : "We could not add this place right now.",
      };
    }
  }

  async function materializeSuggestedPoi(
    poi: TripPoiRecord,
    target: { kind: "bucket_list" } | { kind: "planned"; dayId: string },
  ) {
    if (isGuestMode) {
      startTransition(() => {
        setPois((current) => upsertTripPoi(current, applyGuestPoiTarget(poi, target)));
      });

      if (target.kind === "planned") {
        setActiveDay(target.dayId);
      } else {
        setActiveDay(null);
        setShowBucketListInAllDays(true);
      }

      setPickerState(null);
      return;
    }

    setErrorByPoiId((prev) => ({ ...prev, [poi.id]: null }));
    setPendingByPoiId((prev) => ({ ...prev, [poi.id]: true }));
    setPickerState(null);

    try {
      const response = await fetch(`/api/trips/${trip.id}/pois`, {
        method: "POST",
        headers: {
          Accept: "application/json",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          suggestedPoi: {
            sourceId: poi.sourceId,
            sourceType: poi.sourceType,
            sourceProvider: poi.sourceProvider,
            name: poi.name,
            category: poi.category,
            summary: poi.summary,
            lat: poi.lat,
            lon: poi.lon,
            suggestionRank: poi.suggestionRank,
            rawPayload: poi.rawPayload,
          },
          target,
        }),
      });
      const payload = (await response.json()) as { error?: string; poi?: TripPoiRecord };

      if (!response.ok || !payload.poi) {
        throw new Error(payload.error ?? "We could not add this attraction right now.");
      }

      startTransition(() => {
        setPois((current) =>
          upsertTripPoi(
            current.filter((currentPoi) => currentPoi.id !== poi.id),
            payload.poi,
          ),
        );
      });

      if (target.kind === "planned") {
        setActiveDay(target.dayId);
      } else {
        setActiveDay(null);
        setShowBucketListInAllDays(true);
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : "We could not add this attraction right now.";
      setErrorByPoiId((prev) => ({
        ...prev,
        [poi.id]: message,
      }));
    } finally {
      setPendingByPoiId((prev) => ({ ...prev, [poi.id]: false }));
    }
  }

  function toggleBucketSection() {
    setSectionState((current) => ({ ...current, bucket: !current.bucket }));
  }

  function toggleSuggestedSection() {
    setSectionState((current) => ({ ...current, suggested: !current.suggested }));
  }

  function toggleDaySection(dayId: string) {
    setSectionState((current) => ({
      ...current,
      days: {
        ...current.days,
        [dayId]: !(current.days[dayId] ?? false),
      },
    }));
  }

  function renderPoiCard(poi: TripPoiRecord, context: PoiCardContext) {
    const isPending = pendingByPoiId[poi.id] ?? false;
    const hasOpenPicker = pickerState?.poiId === poi.id && pickerState.context === context;
    const isVisibleOnMap = visibleMapPoiIds.includes(poi.id);

    return (
      <TripPlannerPoiCard
        key={`${context}-${poi.id}`}
        context={context}
        errorMessage={errorByPoiId[poi.id] ?? null}
        hasOpenPicker={hasOpenPicker}
        isPending={isPending}
        onAssignToDay={assignToDay}
        onDetailsValueChange={(nextValue) => {
          setOpenDetailsByContext((current) => ({ ...current, [context]: nextValue }));
        }}
        onMoveToBucketList={moveToBucketList}
        onRemovePlanned={removePlannedPoi}
        onTogglePicker={setPickerState}
        openDetailsValue={openDetailsByContext[context]}
        pickerState={pickerState}
        poi={poi}
        mapVisibilityLabel={
          context === "planned"
            ? isVisibleOnMap
              ? "Visible on map"
              : "Hidden by current map filters"
            : poi.status === "bucket_list" && activeDay === null
              ? isVisibleOnMap
                ? "Visible on all-days map"
                : "Hidden until bucket-list map toggle is enabled"
              : null
        }
        registerActivePickerCard={(node) => {
          if (hasOpenPicker) {
            activePickerRef.current = node;
          }
        }}
        tripDays={tripDays}
      />
    );
  }

  return (
    <section className="space-y-4 pb-28 xl:pb-0">
      <MobilePlannerNav activeView={mobileView} onViewChange={setMobileView} />
      {guestMode && !guestMode.authenticated ? (
        <GuestSaveDialog
          nextPath={guestMode.nextPath}
          open={isGuestSaveDialogOpen}
          onOpenChange={setIsGuestSaveDialogOpen}
          onStartAuthentication={startGuestAuthentication}
        />
      ) : null}

      <section className="panel-product p-4 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-sm font-medium tracking-[0.22em] text-cyan-300 uppercase">Planning workspace</p>
            <h2 className="mt-3 text-2xl font-semibold text-white">My trip schedule</h2>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-blue-100/65">
              Keep the itinerary first, then pull in discoveries when a place fits a real day.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-xs text-blue-100/60">
            {guestMode ? (
              <>
                <span className="rounded-full border border-amber-300/20 bg-amber-300/10 px-3 py-1 text-amber-100 uppercase">
                  Guest demo
                </span>
                <Button
                  type="button"
                  size="sm"
                  className="rounded-full bg-cyan-300 px-4 text-slate-950 hover:bg-cyan-200"
                  disabled={guestMode.authenticated && guestSaveState === "pending"}
                  onClick={() => {
                    if (guestMode.authenticated) {
                      void saveAuthenticatedGuestTrip();
                    } else {
                      setIsGuestSaveDialogOpen(true);
                    }
                  }}
                >
                  {guestSaveState === "pending" ? "Saving..." : "Save this trip"}
                </Button>
              </>
            ) : null}
            <span className="rounded-full border border-white/10 bg-white/5 px-3 py-1 uppercase">
              {displayedSuggestedPois.length} suggested
            </span>
            <span className="rounded-full border border-white/10 bg-white/5 px-3 py-1 uppercase">
              {displayedBucketPois.length} bucketed
            </span>
            <span className="rounded-full border border-white/10 bg-white/5 px-3 py-1 uppercase">
              {snapshot.plannedByDay.reduce((total, section) => total + section.pois.length, 0)} planned
            </span>
          </div>
        </div>

        {guestMode?.authenticated && guestMode.savePending && !guestSaveError ? (
          <p className="mt-4 rounded-2xl border border-cyan-300/20 bg-cyan-300/10 p-4 text-sm text-cyan-50">
            Authentication complete. Review your demo edits and click Save again to persist this trip.
          </p>
        ) : null}
        {guestSaveError || guestStorageError ? (
          <p role="alert" className="mt-4 rounded-2xl border border-red-300/25 bg-red-400/10 p-4 text-sm text-red-100">
            {guestSaveError ?? guestStorageError}
            {guestMode?.authenticated && guestSaveState === "error" ? (
              <button
                type="button"
                className="ml-2 font-semibold underline underline-offset-4"
                onClick={() => {
                  void saveAuthenticatedGuestTrip();
                }}
              >
                Retry
              </button>
            ) : null}
          </p>
        ) : null}

        <div className="mt-6 grid min-w-0 gap-4 xl:grid-cols-[minmax(0,0.72fr)_minmax(320px,0.7fr)_minmax(420px,1.18fr)] xl:items-start">
          <div className={mobileView === "plan" ? "min-w-0" : "hidden xl:block"}>
            <SchedulePanel
              activeDay={activeDay}
              isPoiLoading={
                trip.poiFetchStatus === "pending" && snapshot.plannedByDay.every((section) => section.pois.length === 0)
              }
              isRefreshing={isUiRefreshing}
              mobileMode={isCompactLayout ? (mobileView === "discover" ? "discover" : "plan") : undefined}
              onActiveDayChange={setActiveDay}
              onToggleDaySection={toggleDaySection}
              renderPoiCard={renderPoiCard}
              sectionState={sectionState}
              snapshot={snapshot}
              tripDays={tripDays}
            />
          </div>

          <div className={mobileView === "discover" ? "min-w-0" : "hidden xl:block"}>
            <DiscoverPanel
              bucketGroupFilter={bucketGroupFilter}
              displayedBucketPois={displayedBucketPois}
              displayedSuggestedPois={displayedSuggestedPois}
              hiddenBucketParks={hiddenBucketParks}
              hiddenSuggestedParks={hiddenSuggestedParks}
              isPoiLoading={trip.poiFetchStatus === "pending" && displayedSuggestedPois.length === 0}
              isRefreshing={isUiRefreshing}
              onBucketGroupFilterChange={setBucketGroupFilter}
              onSuggestedGroupFilterChange={setSuggestedGroupFilter}
              onToggleBucketSection={toggleBucketSection}
              onToggleSuggestedSection={toggleSuggestedSection}
              renderPoiCard={renderPoiCard}
              sectionState={sectionState}
              suggestedGroupFilter={suggestedGroupFilter}
              trip={trip}
            />
          </div>

          <aside className={mobileView === "map" ? "block" : "hidden xl:block"}>
            <div className="xl:sticky xl:top-6">
              <TripPlannerMapPanel
                trip={trip}
                tripDays={tripDays}
                pois={pois}
                activeDay={activeDay}
                viewport={tripMapViewport}
                showBucketListInAllDays={showBucketListInAllDays}
                onActiveDayChange={setActiveDay}
                onViewportChange={setTripMapViewport}
                onToggleBucketListInAllDays={() => {
                  setShowBucketListInAllDays((current) => !current);
                }}
                onCreateCustomPlace={createCustomPlace}
                isRefreshing={isUiRefreshing}
                isVisible={!isCompactLayout || mobileView === "map"}
                isMobilePrimary={isCompactLayout && mobileView === "map"}
              />
            </div>
          </aside>
        </div>
      </section>
    </section>
  );
}
