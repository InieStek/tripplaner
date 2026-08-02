import { useState, type RefCallback } from "react";
import { useDraggable } from "@dnd-kit/react";
import { GripVertical, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import TripPlannerAssignPicker, {
  type TripPlannerPickerState,
  type TripPlannerPoiCardContext,
} from "@/components/trips/TripPlannerAssignPicker";
import TripPoiThumbnail from "@/components/trips/TripPoiThumbnail";
import TripPoiRemoveDialog from "@/components/trips/TripPoiRemoveDialog";
import { getTripPoiDisplayGroup, getTripPoiDisplayGroupLabel } from "@/components/trips/trip-poi-display";
import type { TripDay, TripPoiRecord } from "@/types";

interface Props {
  context: TripPlannerPoiCardContext;
  errorMessage: string | null;
  hasOpenPicker: boolean;
  isPending: boolean;
  mapVisibilityLabel?: string | null;
  openDetailsValue?: string;
  onAssignToDay: (poi: TripPoiRecord, day: TripDay) => void;
  onDetailsValueChange?: (nextValue: string) => void;
  onMoveToBucketList: (poi: TripPoiRecord) => void;
  onRemovePlanned?: (poi: TripPoiRecord) => void;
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
  mapVisibilityLabel,
  openDetailsValue,
  onAssignToDay,
  onDetailsValueChange,
  onMoveToBucketList,
  onRemovePlanned,
  onTogglePicker,
  pickerState,
  poi,
  registerActivePickerCard,
  tripDays,
}: Props) {
  const displayGroup = getTripPoiDisplayGroup(poi);
  const [cardElement, setCardElement] = useState<HTMLElement | null>(null);
  const [dragHandleElement, setDragHandleElement] = useState<HTMLButtonElement | null>(null);
  const drag = useDraggable({
    id: `poi:${poi.id}`,
    data: { poiId: poi.id },
    element: cardElement,
    handle: dragHandleElement,
  });

  return (
    <article
      ref={(node) => {
        setCardElement(node);
        registerActivePickerCard(node);
      }}
      className={`relative overflow-hidden rounded-2xl border border-white/10 bg-slate-900 shadow-[0_18px_40px_-26px_rgba(15,23,42,0.75)] transition hover:-translate-y-0.5 hover:shadow-[0_8px_30px_rgba(59,130,246,0.15)] ${
        drag.isDragging ? "scale-[1.02] rotate-2 shadow-2xl" : ""
      } ${hasOpenPicker ? "z-30" : "z-0"}`}
    >
      <div className="aspect-[5/3]">
        <TripPoiThumbnail poi={poi} />
      </div>

      <div className="min-w-0 p-4">
        <button
          type="button"
          className="mb-3 inline-flex touch-none items-center gap-1 rounded-full border border-white/10 bg-white/5 px-2 py-1 text-xs text-blue-100/60"
          aria-label={`Drag ${poi.name}`}
          ref={setDragHandleElement}
        >
          <GripVertical className="size-3" /> Drag
        </button>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="max-w-full min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="truncate text-base font-semibold text-white">{poi.name}</h3>
              <span className={`rounded-full border px-2.5 py-1 text-[11px] ${stateTone(poi.status)}`}>
                {stateLabel(poi.status)}
              </span>
              <span className="rounded-full border border-cyan-300/20 bg-cyan-300/10 px-2.5 py-1 text-[11px] text-cyan-100">
                {getTripPoiDisplayGroupLabel(displayGroup)}
              </span>
            </div>
            <p className="mt-1 text-sm text-cyan-200/80">{poi.category}</p>
            <p className="mt-2 line-clamp-2 text-sm leading-6 text-blue-100/65">
              {poi.summary ?? "Suggested from the OpenStreetMap attraction set for this city."}
            </p>
          </div>

          <div className="flex items-center gap-2">
            {isPending ? <span className="h-2 w-12 animate-pulse rounded-full bg-cyan-200/50" /> : null}
            <span className="rounded-full border border-white/10 bg-slate-950/60 px-2.5 py-1 text-xs text-blue-100/55">
              #{poi.suggestionRank}
            </span>
          </div>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-blue-100/55">
          <span className="rounded-full border border-white/10 bg-white/5 px-2.5 py-1">
            {poi.lat.toFixed(4)}, {poi.lon.toFixed(4)}
          </span>
          {mapVisibilityLabel ? (
            <span className="rounded-full border border-cyan-300/20 bg-cyan-300/10 px-2.5 py-1 text-cyan-100">
              {mapVisibilityLabel}
            </span>
          ) : null}
          <span className="rounded-full border border-white/10 bg-white/5 px-2.5 py-1">Category fallback art</span>
        </div>
      </div>

      <Accordion
        type="single"
        collapsible
        value={openDetailsValue}
        onValueChange={onDetailsValueChange}
        className="mt-3 rounded-2xl border border-white/10 bg-slate-950/45 px-4"
      >
        <AccordionItem value={poi.id} className="border-b-0">
          <AccordionTrigger>
            <span>Details</span>
            <span className="ml-auto text-xs tracking-[0.18em] text-blue-100/45 uppercase">
              {context === "planned" ? "Planned place" : "Discovery place"}
            </span>
          </AccordionTrigger>
          <AccordionContent>
            <div className="grid gap-3 text-sm text-blue-100/65 md:grid-cols-2">
              <div className="rounded-xl border border-white/10 bg-white/5 p-3">
                <p className="text-xs tracking-[0.18em] text-blue-100/45 uppercase">Map state</p>
                <p className="mt-2 text-white">
                  {poi.status === "planned" && poi.dayId
                    ? `Assigned to ${dayLabel(tripDays.find((day) => day.id === poi.dayId) ?? tripDays[0])}`
                    : "Not assigned yet"}
                </p>
                <p className="mt-2 text-xs text-blue-100/55">
                  {mapVisibilityLabel ?? "Visibility follows the active day and bucket-list toggle."}
                </p>
              </div>
              <div className="rounded-xl border border-white/10 bg-white/5 p-3">
                <p className="text-xs tracking-[0.18em] text-blue-100/45 uppercase">Source</p>
                <p className="mt-2 text-white">{poi.isCustom ? "Custom place" : "Suggested place"}</p>
                <p className="mt-2 text-xs text-blue-100/55">
                  Provider: {poi.sourceProvider} - rank #{poi.suggestionRank}
                </p>
              </div>
            </div>
          </AccordionContent>
        </AccordionItem>
      </Accordion>

      <div className="mt-3 flex flex-wrap items-center gap-2">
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
          <>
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
            {onRemovePlanned ? (
              <TripPoiRemoveDialog
                isPending={isPending}
                poiName={poi.name}
                onConfirm={() => {
                  onRemovePlanned(poi);
                }}
              />
            ) : null}
          </>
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
