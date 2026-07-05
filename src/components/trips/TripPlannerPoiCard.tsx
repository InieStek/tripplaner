import type { RefCallback } from "react";
import { LoaderCircle, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import TripPlannerAssignPicker, {
  type TripPlannerPickerState,
  type TripPlannerPoiCardContext,
} from "@/components/trips/TripPlannerAssignPicker";
import type { TripDay, TripPoiRecord } from "@/types";

interface Props {
  context: TripPlannerPoiCardContext;
  errorMessage: string | null;
  hasOpenPicker: boolean;
  isPending: boolean;
  onAssignToDay: (poi: TripPoiRecord, day: TripDay) => void;
  onMoveToBucketList: (poi: TripPoiRecord) => void;
  onTogglePicker: (next: TripPlannerPickerState | null) => void;
  pickerState: TripPlannerPickerState | null;
  poi: TripPoiRecord;
  registerActivePickerCard: RefCallback<HTMLElement>;
  tripDays: TripDay[];
}

function stateLabel(status: TripPoiRecord["status"]) {
  if (status === "bucket_list") {
    return "Bucket list";
  }

  if (status === "planned") {
    return "Planned";
  }

  if (status === "removed") {
    return "Removed";
  }

  return "Suggested";
}

function stateTone(status: TripPoiRecord["status"]) {
  if (status === "planned") {
    return "border-emerald-300/30 bg-emerald-300/10 text-emerald-100";
  }

  if (status === "bucket_list") {
    return "border-amber-300/30 bg-amber-300/10 text-amber-100";
  }

  return "border-white/10 bg-white/5 text-blue-100/70";
}

function dayLabel(day: TripDay) {
  return `Day ${day.dayNumber}`;
}

export default function TripPlannerPoiCard({
  context,
  errorMessage,
  hasOpenPicker,
  isPending,
  onAssignToDay,
  onMoveToBucketList,
  onTogglePicker,
  pickerState,
  poi,
  registerActivePickerCard,
  tripDays,
}: Props) {
  return (
    <article
      ref={registerActivePickerCard}
      className={`relative rounded-xl border border-white/10 bg-white/5 p-4 backdrop-blur ${
        hasOpenPicker ? "z-30" : "z-0"
      }`}
    >
      <div className="flex items-start justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-base font-medium text-white">{poi.name}</h3>
            <span className={`rounded-full border px-2.5 py-1 text-[11px] ${stateTone(poi.status)}`}>
              {stateLabel(poi.status)}
            </span>
          </div>
          <p className="mt-1 text-sm text-cyan-200/80">{poi.category}</p>
        </div>
        <div className="flex items-center gap-2">
          {isPending ? <LoaderCircle className="size-4 animate-spin text-cyan-200" /> : null}
          <span className="rounded-full border border-white/10 bg-slate-950/60 px-2.5 py-1 text-xs text-blue-100/55">
            #{poi.suggestionRank}
          </span>
        </div>
      </div>

      <p className="mt-3 text-sm leading-6 text-blue-100/65">
        {poi.summary ?? "Suggested from the OpenStreetMap attraction set for this city."}
      </p>

      <p className="mt-3 text-xs text-blue-100/45">
        {poi.lat.toFixed(4)}, {poi.lon.toFixed(4)}
      </p>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        {context === "suggested" ? (
          <Button
            type="button"
            size="sm"
            variant="ghost"
            disabled={isPending || poi.status === "bucket_list"}
            className="rounded-full border border-amber-300/30 bg-amber-300/10 px-3 text-amber-100 hover:bg-amber-300/20 hover:text-amber-50"
            onClick={() => {
              onMoveToBucketList(poi);
            }}
          >
            <Sparkles className="size-4" />
            {poi.status === "bucket_list" ? "Already in bucket-list" : "Add to bucket-list"}
          </Button>
        ) : null}

        <TripPlannerAssignPicker
          context={context}
          isPending={isPending}
          pickerState={pickerState}
          poi={poi}
          tripDays={tripDays}
          onAssignToDay={onAssignToDay}
          onToggle={onTogglePicker}
        />

        {context === "planned" ? (
          <Button
            type="button"
            size="sm"
            variant="ghost"
            disabled={isPending}
            className="rounded-full border border-white/10 bg-white/5 px-3 text-blue-100/80 hover:bg-white/10 hover:text-white"
            onClick={() => {
              onMoveToBucketList(poi);
            }}
          >
            Move back to bucket-list
          </Button>
        ) : null}
      </div>

      {poi.status === "planned" && poi.dayId ? (
        <p className="mt-3 text-xs text-emerald-200/80">
          Planned for {dayLabel(tripDays.find((day) => day.id === poi.dayId) ?? tripDays[0])}
        </p>
      ) : null}

      {errorMessage ? <p className="mt-3 text-xs text-red-200">{errorMessage}</p> : null}
    </article>
  );
}
