import { ChevronDown, ChevronLeft, ChevronRight, ChevronUp } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode, type RefObject } from "react";
import { useDroppable } from "@dnd-kit/react";
import { Button } from "@/components/ui/button";
import TripCustomPlaceCreator from "@/components/trips/TripCustomPlaceCreator";
import {
  getTripPoiDisplayGroupLabel,
  groupTripPoisByDisplayGroup,
  type TripPoiDisplayGroup,
} from "@/components/trips/trip-poi-display";
import type { PlaceSuggestion, TripDay, TripDraft, TripPoiRecord } from "@/types";

interface SectionToggleState {
  bucket: boolean;
  suggested: boolean;
  days: Record<string, boolean>;
}

type PoiCardContext = "suggested" | "bucket" | "planned";
type PoiGroupFilter = TripPoiDisplayGroup | "all";

interface HorizontalPoiScrollerProps {
  context: PoiCardContext;
  pois: TripPoiRecord[];
  renderPoiCard: (poi: TripPoiRecord, context: PoiCardContext) => ReactNode;
}

interface CategoryChipScrollerProps {
  activeGroupFilter: PoiGroupFilter;
  availableGroups: TripPoiDisplayGroup[];
  grouped: Record<TripPoiDisplayGroup, TripPoiRecord[]>;
  onGroupFilterChange: (next: PoiGroupFilter) => void;
}

function useScrollControls(
  scrollerRef: RefObject<HTMLDivElement | null>,
  contentRef: RefObject<HTMLDivElement | null>,
  dependencyKey: string,
) {
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);

  useEffect(() => {
    const node = scrollerRef.current;
    const contentNode = contentRef.current;

    if (!node || !contentNode) {
      return;
    }

    function updateScrollControls() {
      const maxScrollLeft = Math.max(0, node.scrollWidth - node.clientWidth);
      setCanScrollLeft(node.scrollLeft > 4);
      setCanScrollRight(node.scrollLeft < maxScrollLeft - 4);
    }

    updateScrollControls();
    node.addEventListener("scroll", updateScrollControls, { passive: true });

    const resizeObserver = new ResizeObserver(() => {
      updateScrollControls();
    });
    resizeObserver.observe(node);
    resizeObserver.observe(contentNode);

    return () => {
      node.removeEventListener("scroll", updateScrollControls);
      resizeObserver.disconnect();
    };
  }, [contentRef, dependencyKey, scrollerRef]);

  return { canScrollLeft, canScrollRight };
}

interface Props {
  bucketGroupFilter: PoiGroupFilter;
  displayedBucketPois: TripPoiRecord[];
  displayedSuggestedPois: TripPoiRecord[];
  hiddenBucketParks: number;
  hiddenSuggestedParks: number;
  isPoiLoading?: boolean;
  isRefreshing?: boolean;
  tripDays: TripDay[];
  onCreateCustomPlace: (input: {
    place: PlaceSuggestion;
    target: { kind: "bucket_list" } | { kind: "planned"; dayId: string };
  }) => Promise<{ ok: true } | { ok: false; error: string }>;
  onBucketGroupFilterChange: (next: PoiGroupFilter) => void;
  onSuggestedGroupFilterChange: (next: PoiGroupFilter) => void;
  onToggleBucketSection: () => void;
  onToggleSuggestedSection: () => void;
  renderPoiCard: (poi: TripPoiRecord, context: PoiCardContext) => ReactNode;
  sectionState: SectionToggleState;
  suggestedGroupFilter: PoiGroupFilter;
  trip: TripDraft;
}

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

function HorizontalPoiScroller({ context, pois, renderPoiCard }: HorizontalPoiScrollerProps) {
  const scrollerRef = useRef<HTMLDivElement | null>(null);
  const contentRef = useRef<HTMLDivElement | null>(null);
  const { canScrollLeft, canScrollRight } = useScrollControls(
    scrollerRef,
    contentRef,
    `${context}:${pois.map((poi) => poi.id).join("|")}`,
  );

  function scrollByCard(direction: "left" | "right") {
    scrollerRef.current?.scrollBy({
      left: direction === "left" ? -360 : 360,
      behavior: "smooth",
    });
  }

  return (
    <div className="relative min-w-0">
      {canScrollLeft ? (
        <div className="pointer-events-none absolute inset-y-0 left-0 z-10 flex items-center bg-gradient-to-r from-slate-950/80 via-slate-950/35 to-transparent pr-8">
          <Button
            type="button"
            size="icon"
            variant="ghost"
            className="pointer-events-auto ml-1 size-9 rounded-full border border-white/15 bg-slate-950/55 text-blue-100/80 shadow-lg shadow-black/30 backdrop-blur-md hover:bg-white/15 hover:text-white"
            aria-label="Scroll places left"
            onClick={() => {
              scrollByCard("left");
            }}
          >
            <ChevronLeft className="size-4" />
          </Button>
        </div>
      ) : null}
      {canScrollRight ? (
        <div className="pointer-events-none absolute inset-y-0 right-0 z-10 flex items-center bg-gradient-to-l from-slate-950/80 via-slate-950/35 to-transparent pl-8">
          <Button
            type="button"
            size="icon"
            variant="ghost"
            className="pointer-events-auto mr-1 size-9 rounded-full border border-white/15 bg-slate-950/55 text-blue-100/80 shadow-lg shadow-black/30 backdrop-blur-md hover:bg-white/15 hover:text-white"
            aria-label="Scroll places right"
            onClick={() => {
              scrollByCard("right");
            }}
          >
            <ChevronRight className="size-4" />
          </Button>
        </div>
      ) : null}

      <div
        ref={scrollerRef}
        className="max-w-full min-w-0 touch-pan-x snap-x snap-mandatory overflow-x-auto overscroll-x-contain px-4 pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        <div ref={contentRef} className="flex w-max gap-3">
          {pois.map((poi) => (
            <div
              key={`${context}-${poi.id}`}
              className="w-[min(78vw,22rem)] shrink-0 snap-center lg:w-[min(34vw,24rem)] 2xl:w-[22rem]"
            >
              {renderPoiCard(poi, context)}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function LoadingPoiCards() {
  return (
    <div className="flex gap-3 overflow-hidden px-4 pb-2">
      {Array.from({ length: 3 }).map((_, index) => (
        <div
          key={`loading-card-${index}`}
          className="w-[min(78vw,22rem)] shrink-0 rounded-2xl border border-white/10 bg-white/5 p-3 lg:w-[min(34vw,24rem)] 2xl:w-[22rem]"
        >
          <div className="animate-pulse space-y-3">
            <div className="aspect-[4/3] rounded-2xl bg-white/10" />
            <div className="h-4 w-2/3 rounded-full bg-white/10" />
            <div className="h-3 w-5/6 rounded-full bg-white/10" />
            <div className="h-3 w-1/2 rounded-full bg-white/10" />
          </div>
        </div>
      ))}
    </div>
  );
}

function CategoryChipScroller({
  activeGroupFilter,
  availableGroups,
  grouped,
  onGroupFilterChange,
}: CategoryChipScrollerProps) {
  const scrollerRef = useRef<HTMLDivElement | null>(null);
  const contentRef = useRef<HTMLDivElement | null>(null);
  const { canScrollLeft, canScrollRight } = useScrollControls(
    scrollerRef,
    contentRef,
    `${activeGroupFilter}:${availableGroups.map((group) => `${group}:${grouped[group].length}`).join("|")}`,
  );

  function scrollCategories(direction: "left" | "right") {
    scrollerRef.current?.scrollBy({
      left: direction === "left" ? -220 : 220,
      behavior: "smooth",
    });
  }

  return (
    <div className="relative min-w-0">
      {canScrollLeft ? (
        <div className="pointer-events-none absolute inset-y-0 left-0 z-10 hidden items-center bg-gradient-to-r from-slate-950/80 via-slate-950/30 to-transparent pr-8 md:flex">
          <Button
            type="button"
            size="icon"
            variant="ghost"
            className="pointer-events-auto ml-1 size-8 rounded-full border border-white/15 bg-slate-950/55 text-blue-100/80 shadow-lg shadow-black/30 backdrop-blur-md hover:bg-white/15 hover:text-white"
            aria-label="Scroll categories left"
            onClick={() => {
              scrollCategories("left");
            }}
          >
            <ChevronLeft className="size-4" />
          </Button>
        </div>
      ) : null}

      {canScrollRight ? (
        <div className="pointer-events-none absolute inset-y-0 right-0 z-10 hidden items-center bg-gradient-to-l from-slate-950/80 via-slate-950/30 to-transparent pl-8 md:flex">
          <Button
            type="button"
            size="icon"
            variant="ghost"
            className="pointer-events-auto mr-1 size-8 rounded-full border border-white/15 bg-slate-950/55 text-blue-100/80 shadow-lg shadow-black/30 backdrop-blur-md hover:bg-white/15 hover:text-white"
            aria-label="Scroll categories right"
            onClick={() => {
              scrollCategories("right");
            }}
          >
            <ChevronRight className="size-4" />
          </Button>
        </div>
      ) : null}

      <div
        ref={scrollerRef}
        className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        <div ref={contentRef} className="flex w-max gap-2">
          <button
            type="button"
            className={`shrink-0 rounded-full border px-3 py-1 text-xs whitespace-nowrap transition-colors ${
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
                className={`shrink-0 rounded-full border px-3 py-1 text-xs whitespace-nowrap transition-colors ${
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
    </div>
  );
}

function renderGroupedPoiSections(
  pois: TripPoiRecord[],
  context: PoiCardContext,
  emptyMessage: string,
  activeGroupFilter: PoiGroupFilter,
  onGroupFilterChange: (next: PoiGroupFilter) => void,
  renderPoiCard: (poi: TripPoiRecord, context: PoiCardContext) => ReactNode,
  hiddenParkCount = 0,
) {
  const grouped = groupTripPoisByDisplayGroup(pois);
  const availableGroups = POI_DISPLAY_ORDER.filter((group) => grouped[group].length > 0);
  const visiblePois = activeGroupFilter === "all" ? pois : grouped[activeGroupFilter];

  const filterButtons = (
    <div className="space-y-2">
      {context !== "planned" && hiddenParkCount > 0 ? (
        <p className="text-xs text-blue-100/55">
          Showing the strongest parks only so landmarks, viewpoints, bridges, museums, and memorials stay visible.
        </p>
      ) : null}
      <CategoryChipScroller
        activeGroupFilter={activeGroupFilter}
        availableGroups={availableGroups}
        grouped={grouped}
        onGroupFilterChange={onGroupFilterChange}
      />
    </div>
  );

  return (
    <div className="space-y-3">
      {filterButtons}
      {visiblePois.length > 0 ? (
        <HorizontalPoiScroller context={context} pois={visiblePois} renderPoiCard={renderPoiCard} />
      ) : (
        <p className="text-sm text-blue-100/65">{emptyMessage}</p>
      )}
    </div>
  );
}

export default function DiscoverPanel({
  bucketGroupFilter,
  displayedBucketPois,
  displayedSuggestedPois,
  hiddenBucketParks,
  hiddenSuggestedParks,
  isPoiLoading = false,
  isRefreshing = false,
  tripDays,
  onCreateCustomPlace,
  onBucketGroupFilterChange,
  onSuggestedGroupFilterChange,
  onToggleBucketSection,
  onToggleSuggestedSection,
  renderPoiCard,
  sectionState,
  suggestedGroupFilter,
  trip,
}: Props) {
  const [bucketElement, setBucketElement] = useState<HTMLDivElement | null>(null);
  const bucketDrop = useDroppable({ id: "bucket", element: bucketElement });
  const isBucketSectionOpen = sectionState.bucket;
  const isSuggestedSectionOpen = sectionState.suggested;

  return (
    <section className="min-w-0 space-y-4">
      <div className="flex items-center justify-between rounded-2xl border border-cyan-300/15 bg-cyan-300/6 p-3">
        <p className="text-sm text-blue-100/70">Missing a place? Add it directly to this trip.</p>
        <TripCustomPlaceCreator tripDays={tripDays} onCreateCustomPlace={onCreateCustomPlace} />
      </div>
      <div
        ref={setBucketElement}
        className={`min-w-0 rounded-3xl border border-amber-300/18 bg-[linear-gradient(180deg,rgba(251,191,36,0.12),rgba(15,23,42,0.18))] p-4 ${bucketDrop.isDropTarget ? "ring-2 ring-amber-300/60" : ""}`}
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-sm font-medium tracking-[0.22em] text-amber-200 uppercase">Bucket-list</p>
            <h3 className="mt-2 text-xl font-semibold text-white">Places you want to fit into this trip</h3>
          </div>
          <div className="flex items-center gap-2">
            {isRefreshing ? (
              <span className="rounded-full border border-cyan-300/20 bg-cyan-300/10 px-3 py-1 text-xs text-cyan-100">
                Refreshing
              </span>
            ) : null}
            <span className="rounded-full border border-amber-300/20 bg-amber-300/10 px-3 py-1 text-xs text-amber-100">
              {displayedBucketPois.length}
            </span>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              className="rounded-full border border-white/10 bg-white/5 px-3 text-blue-100/75 hover:bg-white/10 hover:text-white"
              onClick={onToggleBucketSection}
            >
              {sectionState.bucket ? <ChevronUp className="size-4" /> : <ChevronDown className="size-4" />}
              {sectionState.bucket ? "Collapse" : "Expand"}
            </Button>
          </div>
        </div>

        <p
          className={`mt-4 rounded-2xl border border-dashed px-3 py-2 text-xs transition-colors ${
            bucketDrop.isDropTarget
              ? "border-amber-200/70 bg-amber-200/10 text-amber-50"
              : "border-amber-300/25 bg-slate-950/30 text-amber-100/65"
          }`}
        >
          Drop a planned place anywhere in this panel to move it back to your bucket-list.
        </p>

        {isBucketSectionOpen ? (
          displayedBucketPois.length > 0 ? (
            <div className="mt-4">
              {renderGroupedPoiSections(
                displayedBucketPois,
                "bucket",
                "Your bucket-list is empty. Add places from the suggested pool or assign them directly to a day.",
                bucketGroupFilter,
                onBucketGroupFilterChange,
                renderPoiCard,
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

      <div className="min-w-0 rounded-3xl border border-cyan-300/12 bg-[linear-gradient(180deg,rgba(34,211,238,0.08),rgba(15,23,42,0.18))] p-4">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-sm font-medium tracking-[0.22em] text-cyan-300 uppercase">Suggested pool</p>
            <h3 className="mt-2 text-xl font-semibold text-white">Attractions to review for this trip</h3>
          </div>
          <div className="flex items-center gap-2">
            {isRefreshing ? (
              <span className="rounded-full border border-cyan-300/20 bg-cyan-300/10 px-3 py-1 text-xs text-cyan-100">
                Refreshing
              </span>
            ) : null}
            <span className="rounded-full border border-white/10 bg-slate-950/60 px-3 py-1 text-xs text-blue-100/55">
              {trip.poiFetchStatus}
            </span>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              className="rounded-full border border-white/10 bg-white/5 px-3 text-blue-100/75 hover:bg-white/10 hover:text-white"
              onClick={onToggleSuggestedSection}
            >
              {sectionState.suggested ? <ChevronUp className="size-4" /> : <ChevronDown className="size-4" />}
              {sectionState.suggested ? "Collapse" : "Expand"}
            </Button>
          </div>
        </div>

        {isSuggestedSectionOpen ? (
          <div className="mt-4">
            {isPoiLoading ? (
              <LoadingPoiCards />
            ) : (
              renderGroupedPoiSections(
                displayedSuggestedPois,
                "suggested",
                "No suggested places are available for this trip yet.",
                suggestedGroupFilter,
                onSuggestedGroupFilterChange,
                renderPoiCard,
                hiddenSuggestedParks,
              )
            )}
          </div>
        ) : (
          <p className="mt-4 text-sm text-blue-100/55">Suggested pool is collapsed.</p>
        )}
      </div>
    </section>
  );
}
