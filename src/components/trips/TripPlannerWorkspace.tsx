import { useEffect, useRef, useState } from "react";
import { ChevronDown, ChevronUp } from "lucide-react";
import TripPlannerDaySection from "@/components/trips/TripPlannerDaySection";
import TripPlannerPoiCard from "@/components/trips/TripPlannerPoiCard";
import { Button } from "@/components/ui/button";
import type { TripPlanningActiveDay, TripWorkspaceSnapshot } from "@/lib/trip-workspace";
import {
  getTripPoiDisplayAccentClass,
  getTripPoiDisplayGroup,
  getTripPoiDisplayGroupLabel,
  groupTripPoisByDisplayGroup,
  type TripPoiDisplayGroup,
} from "@/components/trips/trip-poi-display";
import type { TripDay, TripDraft, TripPoiRecord } from "@/types";

interface Props {
  activeDay: TripPlanningActiveDay;
  errorByPoiId: Record<string, string | null>;
  mobileMode?: "plan" | "discover";
  onActiveDayChange: (day: TripPlanningActiveDay) => void;
  onAssignToDay: (poi: TripPoiRecord, day: TripDay) => void;
  onMoveToBucketList: (poi: TripPoiRecord) => void;
  onTogglePicker: (next: PickerState | null) => void;
  pendingByPoiId: Record<string, boolean>;
  pickerState: PickerState | null;
  snapshot: TripWorkspaceSnapshot;
  trip: TripDraft;
  tripDays: TripDay[];
  visibleMapPoiIds: string[];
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

type PoiGroupFilter = TripPoiDisplayGroup | "all";

const POI_DISPLAY_ORDER: TripPoiDisplayGroup[] = [
  "viewpoint",
  "bridge",
  "museum",
  "gallery",
  "park",
  "zoo",
  "aquarium",
  "monument",
  "memorial",
  "castle",
  "restaurant",
  "attraction",
];
const MAX_DISPLAYED_PARKS = 3;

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

export default function TripPlannerWorkspace({
  activeDay,
  errorByPoiId,
  mobileMode,
  onActiveDayChange,
  onAssignToDay,
  onMoveToBucketList,
  onTogglePicker,
  pendingByPoiId,
  pickerState,
  snapshot,
  trip,
  tripDays,
  visibleMapPoiIds,
}: Props) {
  const [sectionState, setSectionState] = useState<SectionToggleState>(() => ({
    bucket: true,
    suggested: true,
    days: Object.fromEntries(tripDays.map((day) => [day.id, true])),
  }));
  const [bucketGroupFilter, setBucketGroupFilter] = useState<PoiGroupFilter>("all");
  const [suggestedGroupFilter, setSuggestedGroupFilter] = useState<PoiGroupFilter>("all");
  const activePickerRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!pickerState) {
      return;
    }

    function handlePointerDown(event: PointerEvent) {
      if (!activePickerRef.current?.contains(event.target as Node)) {
        onTogglePicker(null);
      }
    }

    document.addEventListener("pointerdown", handlePointerDown);

    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
    };
  }, [onTogglePicker, pickerState]);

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

  const isDiscoverView = mobileMode === "discover";
  const isPlanView = mobileMode === "plan";
  const isBucketSectionOpen = mobileMode ? isDiscoverView : sectionState.bucket;
  const isSuggestedSectionOpen = mobileMode ? isDiscoverView : sectionState.suggested;
  const displayedSuggestedPois = limitDisplayedParks(snapshot.suggested);
  const hiddenSuggestedParks = snapshot.suggested.length - displayedSuggestedPois.length;
  const displayedBucketPois = limitDisplayedParks(snapshot.bucketList);
  const hiddenBucketParks = snapshot.bucketList.length - displayedBucketPois.length;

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
        onAssignToDay={onAssignToDay}
        onMoveToBucketList={onMoveToBucketList}
        onTogglePicker={onTogglePicker}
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

  function renderGroupedPoiSections(
    pois: TripPoiRecord[],
    context: PoiCardContext,
    emptyMessage: string,
    emptyTone: "bucket" | "suggested",
    activeGroupFilter: PoiGroupFilter,
    onGroupFilterChange: (next: PoiGroupFilter) => void,
    hiddenParkCount = 0,
  ) {
    const grouped = groupTripPoisByDisplayGroup(pois);
    const availableGroups = POI_DISPLAY_ORDER.filter((group) => grouped[group].length > 0);
    const visibleGroups =
      activeGroupFilter === "all" ? availableGroups : [activeGroupFilter].filter((group) => grouped[group].length > 0);

    const filterButtons = (
      <div className="space-y-2">
        {context !== "planned" && hiddenParkCount > 0 ? (
          <p className="text-xs text-blue-100/55">
            Showing the strongest parks only so landmarks, viewpoints, bridges, museums, and memorials stay visible.
          </p>
        ) : null}
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            className={`rounded-full border px-3 py-1 text-xs transition-colors ${
              activeGroupFilter === "all"
                ? "border-cyan-300/40 bg-cyan-300/15 text-cyan-100"
                : "border-white/10 bg-white/5 text-blue-100/55 hover:bg-white/10 hover:text-white"
            }`}
            onClick={() => {
              onGroupFilterChange("all");
            }}
          >
            All
          </button>
          {availableGroups.map((group) => {
            const isActive = activeGroupFilter === group;

            return (
              <button
                key={group}
                type="button"
                className={`rounded-full border px-3 py-1 text-xs transition-colors ${
                  isActive
                    ? "border-white/15 bg-white/10 text-white"
                    : "border-white/10 bg-white/5 text-blue-100/55 hover:bg-white/10 hover:text-white"
                }`}
                onClick={() => {
                  onGroupFilterChange(group);
                }}
              >
                {getTripPoiDisplayGroupLabel(group)}
                <span className="ml-2 text-[10px] text-blue-100/50">{grouped[group].length}</span>
              </button>
            );
          })}
        </div>
      </div>
    );

    const sections = visibleGroups.flatMap((group) => {
      const items = grouped[group];

      if (items.length === 0) {
        return [];
      }

      return [
        <section key={`${context}-${group}`} className="space-y-3">
          <div
            className={`flex items-center justify-between gap-3 rounded-2xl border px-4 py-3 ${getTripPoiDisplayAccentClass(group)}`}
          >
            <div>
              <p className="text-xs tracking-[0.22em] text-white/80 uppercase">{getTripPoiDisplayGroupLabel(group)}</p>
              <p className="mt-1 text-sm text-white/75">
                {items.length} {items.length === 1 ? "place" : "places"} ready to scan
              </p>
            </div>
            <span className="rounded-full border border-white/10 bg-slate-950/55 px-3 py-1 text-xs text-blue-100/65">
              {emptyTone === "bucket" ? "Bucket-list" : "Suggested"}
            </span>
          </div>

          <div className="grid gap-3">{items.map((poi) => renderPoiCard(poi, context))}</div>
        </section>,
      ];
    });

    if (sections.length === 0) {
      return (
        <div className="space-y-3">
          {filterButtons}
          <p className="text-sm text-blue-100/65">{emptyMessage}</p>
        </div>
      );
    }

    return (
      <div className="space-y-3">
        {filterButtons}
        <div className="grid gap-4">{sections}</div>
      </div>
    );
  }

  return (
    <section className="h-full rounded-[28px] border border-emerald-300/15 bg-[linear-gradient(180deg,rgba(9,18,28,0.98),rgba(7,13,24,0.94))] p-6 shadow-[0_24px_80px_-48px_rgba(16,185,129,0.28)] backdrop-blur">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-sm font-medium tracking-[0.22em] text-cyan-300 uppercase">Planning workspace</p>
          <h2 className="mt-3 text-2xl font-semibold text-white">Bucket-list and day timeline</h2>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-blue-100/65">
            Review suggestions, shape a realistic bucket-list, and move places into actual days while the map keeps up
            with every assignment and filter change.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-xs text-blue-100/60">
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

      <div className="mt-6 grid gap-6 xl:grid-cols-2">
        <section className="space-y-4">
          <div className="rounded-3xl border border-amber-300/18 bg-[linear-gradient(180deg,rgba(251,191,36,0.12),rgba(15,23,42,0.18))] p-4">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-sm font-medium tracking-[0.22em] text-amber-200 uppercase">Bucket-list</p>
                <h3 className="mt-2 text-xl font-semibold text-white">Places you want to fit into this trip</h3>
              </div>
              <div className="flex items-center gap-2">
                <span className="rounded-full border border-amber-300/20 bg-amber-300/10 px-3 py-1 text-xs text-amber-100">
                  {displayedBucketPois.length}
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

            {isBucketSectionOpen ? (
              displayedBucketPois.length > 0 ? (
                <div className="mt-4">
                  {renderGroupedPoiSections(
                    displayedBucketPois,
                    "bucket",
                    "Your bucket-list is empty. Add places from the suggested pool or assign them directly to a day.",
                    "bucket",
                    bucketGroupFilter,
                    setBucketGroupFilter,
                    hiddenBucketParks,
                  )}
                </div>
              ) : (
                <p className="mt-4 text-sm text-blue-100/65">
                  Your bucket-list is empty. Add places from the suggested pool or assign them directly to a day.
                </p>
              )
            ) : (
              <p className="mt-4 text-sm text-blue-100/55">Bucket-list is collapsed.</p>
            )}
          </div>

          <div className="rounded-3xl border border-cyan-300/12 bg-[linear-gradient(180deg,rgba(34,211,238,0.08),rgba(15,23,42,0.18))] p-4">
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

            {isSuggestedSectionOpen ? (
              <div className="mt-4">
                {renderGroupedPoiSections(
                  displayedSuggestedPois,
                  "suggested",
                  "No suggested places are available for this trip yet.",
                  "suggested",
                  suggestedGroupFilter,
                  setSuggestedGroupFilter,
                  hiddenSuggestedParks,
                )}
              </div>
            ) : (
              <p className="mt-4 text-sm text-blue-100/55">Suggested pool is collapsed.</p>
            )}
          </div>
        </section>

        <section
          className={
            mobileMode === "discover"
              ? "hidden rounded-3xl border border-emerald-300/18 bg-[linear-gradient(180deg,rgba(16,185,129,0.12),rgba(15,23,42,0.18))] p-4 lg:block"
              : "rounded-3xl border border-emerald-300/18 bg-[linear-gradient(180deg,rgba(16,185,129,0.12),rgba(15,23,42,0.18))] p-4"
          }
        >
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
                isActive={activeDay === section.day.id}
                isExpanded={mobileMode ? isPlanView : (sectionState.days[section.day.id] ?? false)}
                onActivate={onActiveDayChange}
                previewPois={section.pois}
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
