import { Button } from "@/components/ui/button";
import type { TripPlanningActiveDay } from "@/lib/trip-workspace";
import type { TripDay } from "@/types";

interface Props {
  activeDay: TripPlanningActiveDay;
  tripDays: TripDay[];
  onActiveDayChange: (day: TripPlanningActiveDay) => void;
}

function dayLabel(day: TripDay) {
  return `Day ${day.dayNumber}`;
}

export default function TripPlannerDayFilter({ activeDay, tripDays, onActiveDayChange }: Props) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Button
        type="button"
        size="sm"
        variant="ghost"
        className={`rounded-full border px-3 ${
          activeDay === null
            ? "border-cyan-300/40 bg-cyan-300/15 text-cyan-100 hover:bg-cyan-300/20"
            : "border-white/10 bg-white/5 text-blue-100/75 hover:bg-white/10 hover:text-white"
        }`}
        onClick={() => {
          onActiveDayChange(null);
        }}
      >
        Show all days
      </Button>

      {tripDays.map((day) => (
        <Button
          key={day.id}
          type="button"
          size="sm"
          variant="ghost"
          className={`rounded-full border px-3 ${
            activeDay === day.id
              ? "border-emerald-300/40 bg-emerald-300/15 text-emerald-100 hover:bg-emerald-300/20"
              : "border-white/10 bg-white/5 text-blue-100/75 hover:bg-white/10 hover:text-white"
          }`}
          onClick={() => {
            onActiveDayChange(day.id);
          }}
        >
          {dayLabel(day)}
        </Button>
      ))}
    </div>
  );
}
