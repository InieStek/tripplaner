import TripPlannerDaySection from "@/components/trips/TripPlannerDaySection";
import type { ReactNode } from "react";
import type { TripPlanningActiveDay, TripWorkspaceSnapshot } from "@/lib/trip-workspace";
import type { TripDay, TripPoiRecord } from "@/types";

type PoiCardContext = "suggested" | "bucket" | "planned";

interface SectionToggleState {
  bucket: boolean;
  suggested: boolean;
  days: Record<string, boolean>;
}

interface Props {
  activeDay: TripPlanningActiveDay;
  isPoiLoading?: boolean;
  isRefreshing?: boolean;
  mobileMode?: "plan" | "discover";
  onActiveDayChange: (day: TripPlanningActiveDay) => void;
  onToggleDaySection: (dayId: string) => void;
  renderPoiCard: (poi: TripPoiRecord, context: PoiCardContext) => ReactNode;
  sectionState: SectionToggleState;
  snapshot: TripWorkspaceSnapshot;
  tripDays: TripDay[];
}

export default function SchedulePanel({
  activeDay,
  isPoiLoading = false,
  isRefreshing = false,
  mobileMode,
  onActiveDayChange,
  onToggleDaySection,
  renderPoiCard,
  sectionState,
  snapshot,
  tripDays,
}: Props) {
  const isPlanView = mobileMode === "plan";

  return (
    <section
      className={
        mobileMode === "discover"
          ? "hidden min-w-0 rounded-3xl border border-emerald-300/18 bg-[linear-gradient(180deg,rgba(16,185,129,0.12),rgba(15,23,42,0.18))] p-4 lg:block"
          : "min-w-0 rounded-3xl border border-emerald-300/18 bg-[linear-gradient(180deg,rgba(16,185,129,0.12),rgba(15,23,42,0.18))] p-4"
      }
    >
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-sm font-medium tracking-[0.22em] text-emerald-200 uppercase">Day timeline</p>
          <h3 className="mt-2 text-xl font-semibold text-white">Assign attractions to real trip days</h3>
        </div>
        <div className="flex items-center gap-2">
          {isRefreshing ? (
            <span className="rounded-full border border-cyan-300/20 bg-cyan-300/10 px-3 py-1 text-xs text-cyan-100">
              Refreshing
            </span>
          ) : null}
          <span className="rounded-full border border-emerald-300/20 bg-emerald-300/10 px-3 py-1 text-xs text-emerald-100">
            {tripDays.length} days
          </span>
        </div>
      </div>

      <div className="mt-4 grid gap-4">
        {isPoiLoading
          ? tripDays.slice(0, Math.min(3, tripDays.length)).map((day) => (
              <div key={`loading-day-${day.id}`} className="rounded-2xl border border-white/10 bg-slate-950/45 p-4">
                <div className="animate-pulse space-y-3">
                  <div className="h-4 w-28 rounded-full bg-white/10" />
                  <div className="h-3 w-20 rounded-full bg-white/10" />
                  <div className="grid gap-3 sm:grid-cols-3">
                    <div className="aspect-[4/3] rounded-2xl bg-white/10" />
                    <div className="aspect-[4/3] rounded-2xl bg-white/10" />
                    <div className="aspect-[4/3] rounded-2xl bg-white/10" />
                  </div>
                </div>
              </div>
            ))
          : snapshot.plannedByDay.map((section) => (
              <TripPlannerDaySection
                key={section.day.id}
                isActive={activeDay === section.day.id}
                isExpanded={mobileMode ? isPlanView : (sectionState.days[section.day.id] ?? false)}
                onActivate={onActiveDayChange}
                previewPois={section.pois}
                section={section}
                onToggle={onToggleDaySection}
              >
                {section.pois.length > 0 ? (
                  <div className="mt-4 grid gap-3">{section.pois.map((poi) => renderPoiCard(poi, "planned"))}</div>
                ) : (
                  <div className="mt-4 rounded-2xl border-2 border-dashed border-white/10 bg-slate-950/50 p-6 text-sm text-blue-100/60">
                    No attractions assigned yet. Use the bucket-list or suggested pool to fill this day.
                  </div>
                )}
              </TripPlannerDaySection>
            ))}
      </div>
    </section>
  );
}
