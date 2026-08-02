import { ChevronDown, ChevronUp } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { TripDayWorkspaceSection } from "@/lib/trip-workspace";
import TripPoiThumbnail from "@/components/trips/TripPoiThumbnail";
import type { TripPoiRecord } from "@/types";
import { useState, type ReactNode } from "react";
import { useDroppable } from "@dnd-kit/react";

interface Props {
  children: ReactNode;
  isActive: boolean;
  isExpanded: boolean;
  previewPois?: TripPoiRecord[];
  section: TripDayWorkspaceSection;
  onActivate: (dayId: string) => void;
  onToggle: (dayId: string) => void;
}

function dayLabel(dayNumber: number) {
  return `Day ${dayNumber}`;
}

export default function TripPlannerDaySection({
  children,
  isActive,
  isExpanded,
  previewPois = [],
  section,
  onActivate,
  onToggle,
}: Props) {
  const [dayElement, setDayElement] = useState<HTMLElement | null>(null);
  const drop = useDroppable({ id: `day:${section.day.id}`, element: dayElement });
  const previewItems = previewPois.slice(0, 3);

  return (
    <section
      className={`rounded-2xl border p-4 ${
        drop.isDropTarget
          ? "border-emerald-200/80 bg-emerald-300/12 ring-2 ring-emerald-300/50"
          : isActive
            ? "border-emerald-300/35 bg-emerald-300/8 shadow-[0_0_0_1px_rgba(110,231,183,0.1)]"
            : "border-white/10 bg-slate-950/50"
      }`}
    >
      <div className="sticky top-0 z-10 -mx-4 -mt-4 flex items-center justify-between gap-3 rounded-t-2xl bg-slate-950/80 p-4 backdrop-blur-md">
        <button
          type="button"
          className="text-left"
          onClick={() => {
            onActivate(section.day.id);
          }}
        >
          <p className="text-sm font-medium text-white">{dayLabel(section.day.dayNumber)}</p>
          <p className="mt-1 text-xs text-blue-100/55">{section.day.tripDate}</p>
          <p className={`mt-2 text-xs ${isActive ? "text-emerald-200" : "text-blue-100/45"}`}>
            {isActive ? "Active map focus" : "Click to focus this day on the shared planner"}
          </p>
        </button>
        <div className="flex items-center gap-2">
          <span className="rounded-full border border-white/10 bg-white/5 px-3 py-1 text-xs text-blue-100/55">
            {section.pois.length} planned
          </span>
          <Button
            type="button"
            size="sm"
            variant="ghost"
            className="rounded-full border border-white/10 bg-white/5 px-3 text-blue-100/75 hover:bg-white/10 hover:text-white"
            onClick={() => {
              onToggle(section.day.id);
            }}
          >
            {isExpanded ? <ChevronUp className="size-4" /> : <ChevronDown className="size-4" />}
            {isExpanded ? "Collapse" : "Expand"}
          </Button>
        </div>
      </div>

      <div
        ref={setDayElement}
        className={`mt-4 rounded-xl border border-dashed px-3 py-2 text-xs transition-colors ${
          drop.isDropTarget
            ? "border-emerald-200/80 bg-emerald-200/10 text-emerald-50"
            : "border-emerald-300/25 bg-slate-950/30 text-emerald-100/60"
        }`}
      >
        Drop a place here to assign it to {dayLabel(section.day.dayNumber)}.
      </div>

      {previewItems.length > 0 ? (
        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          {previewItems.map((poi) => (
            <article key={poi.id} className="overflow-hidden rounded-2xl border border-white/10 bg-white/[0.04]">
              <TripPoiThumbnail poi={poi} compact />
              <div className="p-3">
                <p className="truncate text-sm font-medium text-white">{poi.name}</p>
                <p className="mt-1 truncate text-xs text-blue-100/55">{poi.category}</p>
              </div>
            </article>
          ))}
        </div>
      ) : null}

      {isExpanded ? children : <p className="mt-4 text-sm text-blue-100/55">Day section is collapsed.</p>}
    </section>
  );
}
