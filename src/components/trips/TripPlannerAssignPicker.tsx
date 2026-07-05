import { CalendarDays, Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { TripDay, TripPoiRecord } from "@/types";

export type TripPlannerPoiCardContext = "suggested" | "bucket" | "planned";

export interface TripPlannerPickerState {
  context: TripPlannerPoiCardContext;
  poiId: string;
}

interface Props {
  context: TripPlannerPoiCardContext;
  isPending: boolean;
  pickerState: TripPlannerPickerState | null;
  poi: TripPoiRecord;
  tripDays: TripDay[];
  onAssignToDay: (poi: TripPoiRecord, day: TripDay) => void;
  onToggle: (next: TripPlannerPickerState | null) => void;
}

function dayLabel(day: TripDay) {
  return `Day ${day.dayNumber}`;
}

export default function TripPlannerAssignPicker({
  context,
  isPending,
  pickerState,
  poi,
  tripDays,
  onAssignToDay,
  onToggle,
}: Props) {
  const isOpen = pickerState?.poiId === poi.id && pickerState.context === context;

  return (
    <div className="relative">
      <Button
        type="button"
        size="sm"
        variant="ghost"
        disabled={isPending}
        className="rounded-full border border-cyan-300/30 bg-cyan-300/10 px-3 text-cyan-100 hover:bg-cyan-300/20 hover:text-cyan-50"
        onClick={() => {
          onToggle(isOpen ? null : { poiId: poi.id, context });
        }}
      >
        <CalendarDays className="size-4" />
        Assign to day
      </Button>

      {isOpen ? (
        <div className="absolute top-full right-0 z-20 mt-2 w-48 rounded-xl border border-white/10 bg-slate-950/95 p-2 shadow-2xl shadow-black/40">
          <p className="px-2 pb-2 text-xs tracking-[0.16em] text-blue-100/45 uppercase">Choose day</p>
          <div className="grid gap-1">
            {tripDays.map((day) => {
              const active = poi.dayId === day.id;
              return (
                <button
                  key={day.id}
                  type="button"
                  disabled={isPending}
                  className="flex items-center justify-between rounded-lg px-3 py-2 text-left text-sm text-white transition-colors hover:bg-white/5 disabled:opacity-60"
                  onClick={() => {
                    onAssignToDay(poi, day);
                  }}
                >
                  <span>{dayLabel(day)}</span>
                  {active ? <Check className="size-4 text-emerald-300" /> : null}
                </button>
              );
            })}
          </div>
        </div>
      ) : null}
    </div>
  );
}
