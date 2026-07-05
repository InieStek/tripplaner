import { ChevronDown, ChevronUp } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { TripDayWorkspaceSection } from "@/lib/trip-workspace";
import type { ReactNode } from "react";

interface Props {
  children: ReactNode;
  isExpanded: boolean;
  section: TripDayWorkspaceSection;
  onToggle: (dayId: string) => void;
}

function dayLabel(dayNumber: number) {
  return `Day ${dayNumber}`;
}

export default function TripPlannerDaySection({ children, isExpanded, section, onToggle }: Props) {
  return (
    <section className="rounded-xl border border-white/10 bg-slate-950/50 p-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="text-sm font-medium text-white">{dayLabel(section.day.dayNumber)}</p>
          <p className="mt-1 text-xs text-blue-100/55">{section.day.tripDate}</p>
        </div>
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

      {isExpanded ? children : <p className="mt-4 text-sm text-blue-100/55">Day section is collapsed.</p>}
    </section>
  );
}
