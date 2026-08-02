import { CalendarDays, Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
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
    <Dialog
      open={isOpen}
      onOpenChange={(nextOpen) => {
        onToggle(nextOpen ? { poiId: poi.id, context } : null);
      }}
    >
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

      <DialogContent className="max-h-[min(80dvh,36rem)] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Assign {poi.name}</DialogTitle>
          <DialogDescription>Choose the day where this attraction belongs.</DialogDescription>
        </DialogHeader>
        <div className="grid gap-2">
          {tripDays.map((day) => {
            const active = poi.dayId === day.id;
            return (
              <button
                key={day.id}
                type="button"
                disabled={isPending}
                className="flex items-center justify-between rounded-xl border border-white/10 bg-white/5 px-4 py-3 text-left text-sm text-white transition-colors hover:bg-white/10 disabled:opacity-60"
                onClick={() => {
                  onAssignToDay(poi, day);
                }}
              >
                <span>
                  <span className="block font-medium">{dayLabel(day)}</span>
                  <span className="mt-1 block text-xs text-blue-100/55">{day.tripDate}</span>
                </span>
                {active ? <Check className="size-4 text-emerald-300" /> : null}
              </button>
            );
          })}
        </div>
      </DialogContent>
    </Dialog>
  );
}
