import { startTransition, useEffect, useMemo, useRef, useState } from "react";
import { ChevronDown, ChevronUp } from "lucide-react";
import TripPlannerDaySection from "@/components/trips/TripPlannerDaySection";
import TripPlannerPoiCard from "@/components/trips/TripPlannerPoiCard";
import { Button } from "@/components/ui/button";
import {
  applyOptimisticTripPoiUpdate,
  buildTripWorkspaceSnapshot,
  rollbackOptimisticTripPoiUpdate,
  upsertTripPoi,
} from "@/lib/trip-workspace";
import type { TripDay, TripDraft, TripPoiRecord } from "@/types";

interface Props {
  trip: TripDraft;
  tripDays: TripDay[];
  pois: TripPoiRecord[];
}

interface MutationResponse {
  poi: TripPoiRecord;
}

type PoiCardContext = "suggested" | "bucket" | "planned";
interface PickerState {
  context: PoiCardContext;
  poiId: string;
}

interface SectionToggleState {
  bucket: boolean;
  suggested: boolean;
  days: Record<string, boolean>;
}

function mutationErrorMessage(payload: { error?: string } | MutationResponse) {
  return "error" in payload && typeof payload.error === "string"
    ? payload.error
    : "We could not update this attraction right now.";
}

export default function TripPlannerWorkspace({ trip, tripDays, pois: initialPois }: Props) {
  const [pois, setPois] = useState(initialPois);
  const [pendingByPoiId, setPendingByPoiId] = useState<Record<string, boolean>>({});
  const [errorByPoiId, setErrorByPoiId] = useState<Record<string, string | null>>({});
  const [pickerState, setPickerState] = useState<PickerState | null>(null);
  const [sectionState, setSectionState] = useState<SectionToggleState>(() => ({
    bucket: true,
    suggested: true,
    days: Object.fromEntries(tripDays.map((day) => [day.id, true])),
  }));
  const activePickerRef = useRef<HTMLElement | null>(null);

  const snapshot = useMemo(() => buildTripWorkspaceSnapshot(tripDays, pois), [tripDays, pois]);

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

    return (
      <TripPlannerPoiCard
        key={`${context}-${poi.id}`}
        context={context}
        errorMessage={errorByPoiId[poi.id] ?? null}
        hasOpenPicker={hasOpenPicker}
        isPending={isPending}
        onAssignToDay={assignToDay}
        onMoveToBucketList={moveToBucketList}
        onTogglePicker={setPickerState}
        pickerState={pickerState}
        poi={poi}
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
    <section className="rounded-xl border border-white/10 bg-slate-950/70 p-6 backdrop-blur">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-sm font-medium tracking-[0.22em] text-cyan-300 uppercase">Planning workspace</p>
          <h2 className="mt-3 text-2xl font-semibold text-white">Bucket-list and day plan</h2>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-blue-100/65">
            Add places to your bucket-list, assign them to specific days, and keep the full suggested pool visible as
            planning context. The map preview stays read-only in this slice; live sync comes next.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-xs text-blue-100/60">
          <span className="rounded-full border border-white/10 bg-white/5 px-3 py-1 uppercase">
            {snapshot.suggested.length} suggested
          </span>
          <span className="rounded-full border border-white/10 bg-white/5 px-3 py-1 uppercase">
            {snapshot.bucketList.length} bucketed
          </span>
          <span className="rounded-full border border-white/10 bg-white/5 px-3 py-1 uppercase">
            {snapshot.plannedByDay.reduce((total, section) => total + section.pois.length, 0)} planned
          </span>
        </div>
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-[1.05fr_0.95fr]">
        <section className="space-y-4">
          <div className="rounded-xl border border-amber-300/15 bg-amber-300/6 p-4">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-sm font-medium tracking-[0.22em] text-amber-200 uppercase">Bucket-list</p>
                <h3 className="mt-2 text-xl font-semibold text-white">Places you want to fit into this trip</h3>
              </div>
              <div className="flex items-center gap-2">
                <span className="rounded-full border border-amber-300/20 bg-amber-300/10 px-3 py-1 text-xs text-amber-100">
                  {snapshot.bucketList.length}
                </span>
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  className="rounded-full border border-white/10 bg-white/5 px-3 text-blue-100/75 hover:bg-white/10 hover:text-white"
                  onClick={toggleBucketSection}
                >
                  {sectionState.bucket ? <ChevronUp className="size-4" /> : <ChevronDown className="size-4" />}
                  {sectionState.bucket ? "Collapse" : "Expand"}
                </Button>
              </div>
            </div>

            {sectionState.bucket ? (
              snapshot.bucketList.length > 0 ? (
                <div className="mt-4 grid gap-3">{snapshot.bucketList.map((poi) => renderPoiCard(poi, "bucket"))}</div>
              ) : (
                <p className="mt-4 text-sm text-blue-100/65">
                  Your bucket-list is empty. Add places from the suggested pool or assign them directly to a day.
                </p>
              )
            ) : (
              <p className="mt-4 text-sm text-blue-100/55">Bucket-list is collapsed.</p>
            )}
          </div>

          <div className="rounded-xl border border-white/10 bg-white/5 p-4">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-sm font-medium tracking-[0.22em] text-cyan-300 uppercase">Suggested pool</p>
                <h3 className="mt-2 text-xl font-semibold text-white">Attractions to review for this trip</h3>
              </div>
              <div className="flex items-center gap-2">
                <span className="rounded-full border border-white/10 bg-slate-950/60 px-3 py-1 text-xs text-blue-100/55">
                  {trip.poiFetchStatus}
                </span>
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  className="rounded-full border border-white/10 bg-white/5 px-3 text-blue-100/75 hover:bg-white/10 hover:text-white"
                  onClick={toggleSuggestedSection}
                >
                  {sectionState.suggested ? <ChevronUp className="size-4" /> : <ChevronDown className="size-4" />}
                  {sectionState.suggested ? "Collapse" : "Expand"}
                </Button>
              </div>
            </div>

            {sectionState.suggested ? (
              <div className="mt-4 grid gap-3">{snapshot.suggested.map((poi) => renderPoiCard(poi, "suggested"))}</div>
            ) : (
              <p className="mt-4 text-sm text-blue-100/55">Suggested pool is collapsed.</p>
            )}
          </div>
        </section>

        <section className="rounded-xl border border-emerald-300/15 bg-emerald-300/5 p-4">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-sm font-medium tracking-[0.22em] text-emerald-200 uppercase">Day timeline</p>
              <h3 className="mt-2 text-xl font-semibold text-white">Assign attractions to real trip days</h3>
            </div>
            <span className="rounded-full border border-emerald-300/20 bg-emerald-300/10 px-3 py-1 text-xs text-emerald-100">
              {tripDays.length} days
            </span>
          </div>

          <div className="mt-4 grid gap-4">
            {snapshot.plannedByDay.map((section) => (
              <TripPlannerDaySection
                key={section.day.id}
                isExpanded={sectionState.days[section.day.id] ?? false}
                section={section}
                onToggle={toggleDaySection}
              >
                {section.pois.length > 0 ? (
                  <div className="mt-4 grid gap-3">{section.pois.map((poi) => renderPoiCard(poi, "planned"))}</div>
                ) : (
                  <div className="mt-4 rounded-lg border border-dashed border-white/10 bg-white/5 p-4 text-sm text-blue-100/60">
                    No attractions assigned yet. Use the bucket-list or suggested pool to fill this day.
                  </div>
                )}
              </TripPlannerDaySection>
            ))}
          </div>
        </section>
      </div>
    </section>
  );
}
