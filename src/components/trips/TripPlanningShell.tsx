import { startTransition, useMemo, useState, useSyncExternalStore } from "react";
import { Blocks, MapPinned, NotebookText } from "lucide-react";
import TripPlannerMapPanel from "@/components/trips/TripPlannerMapPanel";
import TripPlannerWorkspace from "@/components/trips/TripPlannerWorkspace";
import { Button } from "@/components/ui/button";
import {
  applyOptimisticTripPoiUpdate,
  buildTripPlanningSnapshot,
  buildTripWorkspaceSnapshot,
  rollbackOptimisticTripPoiUpdate,
  type TripPlanningActiveDay,
  upsertTripPoi,
} from "@/lib/trip-workspace";
import type { TripMapViewport } from "@/lib/trip-map";
import type { TripDay, TripDraft, TripPoiRecord } from "@/types";
import type { PlaceSuggestion } from "@/types";

interface Props {
  trip: TripDraft;
  tripDays: TripDay[];
  pois: TripPoiRecord[];
}

interface MutationResponse {
  poi: TripPoiRecord;
}

interface PickerState {
  context: "suggested" | "bucket" | "planned";
  poiId: string;
}

type MobilePlannerView = "plan" | "discover" | "map";

function useCompactLayout() {
  return useSyncExternalStore(
    (onStoreChange) => {
      if (typeof window === "undefined") {
        return () => undefined;
      }

      const media = window.matchMedia("(max-width: 1023px)");
      media.addEventListener("change", onStoreChange);

      return () => {
        media.removeEventListener("change", onStoreChange);
      };
    },
    () => (typeof window !== "undefined" ? window.matchMedia("(max-width: 1023px)").matches : false),
    () => false,
  );
}

function mutationErrorMessage(payload: { error?: string } | MutationResponse) {
  return "error" in payload && typeof payload.error === "string"
    ? payload.error
    : "We could not update this attraction right now.";
}

export default function TripPlanningShell({ trip, tripDays, pois: initialPois }: Props) {
  const [pois, setPois] = useState(initialPois);
  const [activeDay, setActiveDay] = useState<TripPlanningActiveDay>(null);
  const [mobileView, setMobileView] = useState<MobilePlannerView>("plan");
  const isCompactLayout = useCompactLayout();
  const [showBucketListInAllDays, setShowBucketListInAllDays] = useState(false);
  const [pendingByPoiId, setPendingByPoiId] = useState<Record<string, boolean>>({});
  const [errorByPoiId, setErrorByPoiId] = useState<Record<string, string | null>>({});
  const [pickerState, setPickerState] = useState<PickerState | null>(null);
  const [tripMapViewport, setTripMapViewport] = useState<TripMapViewport | null>(null);

  const snapshot = useMemo(() => buildTripWorkspaceSnapshot(tripDays, pois), [tripDays, pois]);
  const visibleMapPoiIds = useMemo(
    () =>
      buildTripPlanningSnapshot(tripDays, pois, {
        activeDay,
        showBucketListInAllDays,
      }).visibleMapPois.map((poi) => poi.id),
    [activeDay, pois, showBucketListInAllDays, tripDays],
  );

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

  async function createCustomPlace(input: {
    place: PlaceSuggestion;
    target: { kind: "bucket_list" } | { kind: "planned"; dayId: string };
  }) {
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

  return (
    <section className="space-y-4">
      <div className="lg:hidden">
        <div className="grid grid-cols-3 gap-2 rounded-2xl border border-white/10 bg-slate-950/80 p-2 shadow-lg shadow-black/20 backdrop-blur">
          <Button
            type="button"
            size="sm"
            variant={mobileView === "plan" ? "default" : "ghost"}
            className={`rounded-xl px-3 ${mobileView === "plan" ? "bg-cyan-400 text-slate-950 hover:bg-cyan-300" : "border border-white/10 bg-white/5 text-blue-100/75 hover:bg-white/10 hover:text-white"}`}
            onClick={() => {
              setMobileView("plan");
            }}
          >
            <NotebookText className="size-4" />
            Plan day first
          </Button>
          <Button
            type="button"
            size="sm"
            variant={mobileView === "discover" ? "default" : "ghost"}
            className={`rounded-xl px-3 ${mobileView === "discover" ? "bg-cyan-400 text-slate-950 hover:bg-cyan-300" : "border border-white/10 bg-white/5 text-blue-100/75 hover:bg-white/10 hover:text-white"}`}
            onClick={() => {
              setMobileView("discover");
            }}
          >
            <Blocks className="size-4" />
            Discover
          </Button>
          <Button
            type="button"
            size="sm"
            variant={mobileView === "map" ? "default" : "ghost"}
            className={`rounded-xl px-3 ${mobileView === "map" ? "bg-cyan-400 text-slate-950 hover:bg-cyan-300" : "border border-white/10 bg-white/5 text-blue-100/75 hover:bg-white/10 hover:text-white"}`}
            onClick={() => {
              setMobileView("map");
            }}
          >
            <MapPinned className="size-4" />
            Map
          </Button>
        </div>
      </div>

      <div className={mobileView === "map" ? "block lg:block" : "hidden lg:block"}>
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
        />
      </div>

      <div className={mobileView === "map" ? "hidden lg:block" : "block lg:block"}>
        <TripPlannerWorkspace
          trip={trip}
          tripDays={tripDays}
          snapshot={snapshot}
          activeDay={activeDay}
          pendingByPoiId={pendingByPoiId}
          errorByPoiId={errorByPoiId}
          pickerState={pickerState}
          visibleMapPoiIds={visibleMapPoiIds}
          mobileMode={isCompactLayout ? (mobileView === "discover" ? "discover" : "plan") : undefined}
          onActiveDayChange={setActiveDay}
          onAssignToDay={assignToDay}
          onMoveToBucketList={moveToBucketList}
          onTogglePicker={setPickerState}
        />
      </div>
    </section>
  );
}
