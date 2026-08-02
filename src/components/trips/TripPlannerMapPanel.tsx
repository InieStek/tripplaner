import { useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { Expand, Layers3, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import TripMapSurface from "@/components/trips/TripMapSurface";
import TripPlannerDayFilter from "@/components/trips/TripPlannerDayFilter";
import { buildTripPlanningSnapshot, type TripPlanningActiveDay } from "@/lib/trip-workspace";
import type { TripMapViewport } from "@/lib/trip-map";
import type { TripDay, TripDraft, TripPoiRecord } from "@/types";

interface Props {
  trip: TripDraft;
  tripDays: TripDay[];
  pois: TripPoiRecord[];
  activeDay: TripPlanningActiveDay;
  viewport: TripMapViewport | null;
  showBucketListInAllDays: boolean;
  onActiveDayChange: (day: TripPlanningActiveDay) => void;
  onViewportChange: (viewport: TripMapViewport) => void;
  onToggleBucketListInAllDays: () => void;
  isRefreshing?: boolean;
  isVisible?: boolean;
  isMobilePrimary?: boolean;
}

function createMapPoint(poi: TripPoiRecord) {
  return {
    id: poi.id,
    label: poi.name,
    kind:
      poi.status === "suggested"
        ? ("suggested" as const)
        : poi.status === "bucket_list"
          ? poi.isCustom
            ? ("bucket_list_custom" as const)
            : ("bucket_list" as const)
          : poi.isCustom
            ? ("planned_custom" as const)
            : ("planned" as const),
    lat: poi.lat,
    lon: poi.lon,
  };
}

export default function TripPlannerMapPanel({
  trip,
  tripDays,
  pois,
  activeDay,
  viewport,
  showBucketListInAllDays,
  onActiveDayChange,
  onViewportChange,
  onToggleBucketListInAllDays,
  isRefreshing = false,
  isVisible = true,
  isMobilePrimary = false,
}: Props) {
  const [isFullscreenOpen, setIsFullscreenOpen] = useState(false);
  const [hasOpenedFullscreen, setHasOpenedFullscreen] = useState(false);
  const [selectedMarkerId, setSelectedMarkerId] = useState<string | null>(null);
  const shouldRenderMapSurface = isVisible || hasOpenedFullscreen;
  const planningSnapshot = useMemo(
    () => buildTripPlanningSnapshot(tripDays, pois, { activeDay, showBucketListInAllDays }),
    [activeDay, pois, showBucketListInAllDays, tripDays],
  );
  const mapPoints = useMemo(
    () => planningSnapshot.visibleMapPois.map(createMapPoint),
    [planningSnapshot.visibleMapPois],
  );
  const cityPoint = useMemo(
    () => ({
      id: "city-center",
      label: trip.cityDisplayName,
      kind: "city" as const,
      lat: trip.cityLat,
      lon: trip.cityLon,
    }),
    [trip.cityDisplayName, trip.cityLat, trip.cityLon],
  );

  function openFullscreen() {
    setHasOpenedFullscreen(true);
    setIsFullscreenOpen(true);
  }

  const controlBar = (
    <div
      data-mobile-map-controls
      className="sticky top-3 z-20 -mx-2 rounded-2xl border border-white/10 bg-slate-950/88 px-2 py-2 shadow-lg shadow-black/20 backdrop-blur sm:static sm:mx-0 sm:border-0 sm:bg-transparent sm:p-0 sm:shadow-none"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <TripPlannerDayFilter activeDay={activeDay} tripDays={tripDays} onActiveDayChange={onActiveDayChange} />

        {activeDay === null ? (
          <Button
            type="button"
            size="sm"
            variant="ghost"
            className={`rounded-full border px-3 ${
              showBucketListInAllDays
                ? "border-amber-300/40 bg-amber-300/15 text-amber-100 hover:bg-amber-300/20"
                : "border-white/10 bg-white/5 text-blue-100/75 hover:bg-white/10 hover:text-white"
            }`}
            onClick={onToggleBucketListInAllDays}
          >
            <Layers3 className="size-4" />
            {showBucketListInAllDays ? "Bucket-list included" : "Bucket-list hidden"}
          </Button>
        ) : null}
      </div>
    </div>
  );

  return (
    <>
      <section
        className={`h-full rounded-[28px] border border-cyan-400/15 bg-[linear-gradient(180deg,rgba(8,18,32,0.98),rgba(3,10,24,0.92))] shadow-[0_24px_80px_-48px_rgba(34,211,238,0.42)] backdrop-blur transition-shadow duration-300 hover:shadow-[0_24px_86px_-42px_rgba(34,211,238,0.5)] ${
          isMobilePrimary ? "min-h-[calc(100vh-10rem)] p-3" : "p-6"
        }`}
        data-mobile-map-primary={isMobilePrimary ? "true" : undefined}
      >
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-sm font-medium tracking-[0.22em] text-cyan-300 uppercase">Planner map</p>
            <h2 className="mt-3 text-2xl font-semibold text-white">Map view that stays in step with your plan</h2>
            <p
              className={`mt-2 max-w-2xl text-sm leading-6 text-blue-100/65 ${isMobilePrimary ? "hidden sm:block" : ""}`}
            >
              Day focus, all-days mode, bucket-list visibility, and custom pins all run from the same planner state as
              the timeline, while the map itself now supports drag, wheel, and pinch exploration.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {isRefreshing ? (
              <span className="rounded-full border border-cyan-300/15 bg-cyan-300/10 px-3 py-1 text-xs tracking-[0.16em] text-cyan-100/80 uppercase">
                refreshing
              </span>
            ) : null}
            <span className="rounded-full border border-cyan-300/15 bg-cyan-300/10 px-3 py-1 text-xs tracking-[0.16em] text-cyan-100/80 uppercase">
              interactive leaflet
            </span>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              className="rounded-full border border-cyan-300/30 bg-cyan-300/10 px-3 text-cyan-100 hover:bg-cyan-300/20 hover:text-cyan-50"
              onClick={openFullscreen}
            >
              <Expand className="size-4" />
              Fullscreen
            </Button>
          </div>
        </div>

        <div className="mt-5 rounded-3xl border border-cyan-300/10 bg-white/[0.04] p-4">
          {controlBar}

          <div
            className={`mt-4 gap-3 text-xs text-blue-100/65 sm:grid-cols-3 ${isMobilePrimary ? "hidden sm:grid" : "grid"}`}
          >
            <span className="rounded-2xl border border-emerald-300/20 bg-emerald-300/10 px-3 py-3 text-emerald-100">
              {planningSnapshot.visibleMapPois.length} points in current focus
            </span>
            <span className="rounded-2xl border border-white/10 bg-slate-950/45 px-3 py-3">
              {planningSnapshot.bucketList.length} bucket-list places ready for all-days mode
            </span>
            <span className="rounded-2xl border border-white/10 bg-slate-950/45 px-3 py-3">
              Active focus: {activeDay === null ? "All days" : planningSnapshot.activeDaySection?.day.dayNumber}
            </span>
          </div>
        </div>

        <div className="mt-5 overflow-hidden rounded-2xl border border-white/10 bg-[#0b1220]">
          {shouldRenderMapSurface ? (
            <TripMapSurface
              centerPoint={cityPoint}
              poiPoints={mapPoints}
              viewport={viewport}
              onViewportChange={onViewportChange}
              selectedMarkerId={selectedMarkerId}
              onSelectedMarkerChange={setSelectedMarkerId}
              aspectClass={isMobilePrimary ? "h-[58vh] min-h-[22rem]" : undefined}
            />
          ) : (
            <div className={`${isMobilePrimary ? "h-[58vh] min-h-[22rem]" : "aspect-[760/420]"} p-5`}>
              <div className="flex h-full items-center justify-center rounded-2xl border border-white/10 bg-[radial-gradient(circle_at_top,rgba(34,211,238,0.08),rgba(15,23,42,0.65))]">
                <div className="max-w-sm text-center">
                  <p className="text-sm font-medium text-white">Map preview loads when this panel becomes active.</p>
                  <p className="mt-2 text-sm text-blue-100/65">
                    We delay the heavy map surface on hidden mobile views so the planner stays responsive.
                  </p>
                </div>
              </div>
            </div>
          )}
          {planningSnapshot.visibleMapPois.length === 0 ? (
            <div className="border-t border-white/10 bg-slate-950/85 p-4">
              <p className="text-sm font-medium text-white">No planned points for this day yet.</p>
              <p className="mt-2 text-sm text-blue-100/65">
                Pick another day or return to all-days mode to see the full trip context on the map.
              </p>
              <div className="mt-3">
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  className="rounded-full border border-cyan-300/30 bg-cyan-300/10 px-3 text-cyan-100 hover:bg-cyan-300/20 hover:text-cyan-50"
                  onClick={() => {
                    onActiveDayChange(null);
                  }}
                >
                  Show all days
                </Button>
              </div>
            </div>
          ) : null}
        </div>

        <div
          className={`mt-4 flex-wrap items-center gap-3 text-xs text-blue-100/60 ${isMobilePrimary ? "hidden sm:flex" : "flex"}`}
        >
          <span>{planningSnapshot.visibleMapPois.length} visible trip places on the preview map</span>
          <span>Center: {trip.cityDisplayName}</span>
          <span>OpenStreetMap tiles</span>
          <span>Viewport refit follows the same planner state as the timeline</span>
        </div>

        <div
          className={`mt-4 gap-2 rounded-xl border border-white/10 bg-slate-950/55 p-3 text-xs text-blue-100/70 sm:grid-cols-2 ${isMobilePrimary ? "hidden sm:grid" : "grid"}`}
        >
          <div className="flex items-center gap-2">
            <span className="flex size-6 items-center justify-center rounded-full border border-sky-200/75 bg-sky-300 text-[11px] font-semibold text-slate-950">
              1
            </span>
            <span>Suggested place worth reviewing</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="flex size-6 items-center justify-center rounded-full border border-emerald-200/75 bg-emerald-300 text-[11px] font-semibold text-slate-950">
              2
            </span>
            <span>Planned place from your itinerary</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="flex size-6 items-center justify-center rounded-full border border-amber-200/75 bg-amber-300 text-[11px] font-semibold text-slate-950">
              3
            </span>
            <span>Bucket-list place visible in all-days mode</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="flex size-6 items-center justify-center rounded-full border border-cyan-200/80 bg-cyan-300 text-[11px] font-semibold text-slate-950 ring-2 ring-cyan-100/35">
              +
            </span>
            <span>Custom place you pinned directly to the trip</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="flex size-6 items-center justify-center rounded-full border border-fuchsia-200/80 bg-fuchsia-300 text-[11px] font-semibold text-slate-950 ring-2 ring-fuchsia-100/30">
              +
            </span>
            <span>Custom bucket-list place waiting for a day assignment</span>
          </div>
        </div>
      </section>

      {hasOpenedFullscreen && typeof document !== "undefined"
        ? createPortal(
            <div
              aria-hidden={!isFullscreenOpen}
              className={`fixed inset-0 z-50 bg-slate-950/90 p-3 backdrop-blur-sm sm:p-6 ${
                isFullscreenOpen ? "block" : "hidden"
              }`}
            >
              <div className="mx-auto flex h-full w-full max-w-[1480px] flex-col overflow-y-auto rounded-3xl border border-white/10 bg-slate-950/95 text-white shadow-2xl shadow-black/50">
                <div className="sticky top-0 z-20 flex items-center justify-between border-b border-white/10 bg-slate-950/95 px-5 py-4 backdrop-blur">
                  <div>
                    <p className="text-sm font-medium tracking-[0.22em] text-cyan-300 uppercase">Expanded map</p>
                    <h3 className="mt-1 text-xl font-semibold text-white">{trip.cityName}</h3>
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    className="rounded-full border border-white/10 bg-white/5 px-3 text-blue-100/70 hover:bg-white/10 hover:text-white"
                    onClick={() => {
                      setIsFullscreenOpen(false);
                    }}
                  >
                    <X className="size-4" />
                    Close
                  </Button>
                </div>

                <div className="bg-[#08101d] p-4 sm:p-6">
                  {controlBar}

                  <div className="mt-4 overflow-hidden rounded-3xl border border-white/10 bg-[#0b1220]">
                    <TripMapSurface
                      centerPoint={cityPoint}
                      poiPoints={mapPoints}
                      viewport={viewport}
                      onViewportChange={onViewportChange}
                      selectedMarkerId={selectedMarkerId}
                      onSelectedMarkerChange={setSelectedMarkerId}
                      aspectClass="h-[min(72dvh,48rem)] min-h-[22rem]"
                    />
                    {planningSnapshot.visibleMapPois.length === 0 ? (
                      <div className="border-t border-white/10 bg-slate-950/85 p-4">
                        <p className="text-sm font-medium text-white">No planned points for this day yet.</p>
                        <p className="mt-2 text-sm text-blue-100/65">
                          Return to all-days mode to see the rest of the itinerary on the map.
                        </p>
                      </div>
                    ) : null}
                  </div>

                  <div className="mt-4 flex flex-wrap items-center gap-3 text-xs text-blue-100/60">
                    <span>{planningSnapshot.visibleMapPois.length} visible trip places on the preview map</span>
                    <span>Center: {trip.cityDisplayName}</span>
                    <span>Interactive Leaflet map</span>
                  </div>

                  <p className="mt-4 text-xs text-blue-100/55">
                    Custom places keep the `+` marker treatment in fullscreen too, so you can still tell what you pinned
                    yourself while planning.
                  </p>
                </div>
              </div>
            </div>,
            document.body,
          )
        : null}
    </>
  );
}
