import { useState } from "react";
import { Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

interface Trip {
  id: string;
  cityDisplayName: string;
  dateRange: string;
}

export default function DashboardTripGrid({ trips }: { trips: Trip[] }) {
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const selectedCount = selectedIds.length;

  function toggleTrip(tripId: string) {
    setSelectedIds((current) =>
      current.includes(tripId) ? current.filter((id) => id !== tripId) : [...current, tripId],
    );
  }

  return (
    <div className="mt-8 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/10 bg-slate-950/45 p-3">
        <p className="text-sm text-blue-100/70">
          {selectedCount
            ? `${selectedCount} trip${selectedCount === 1 ? "" : "s"} selected`
            : "Select trips to manage them"}
        </p>
        <Dialog>
          <DialogTrigger asChild>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              disabled={selectedCount === 0}
              className="rounded-full text-red-200 hover:text-red-100"
            >
              <Trash2 className="size-4" />
              Delete selected
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>
                Delete {selectedCount} selected trip{selectedCount === 1 ? "" : "s"}?
              </DialogTitle>
              <DialogDescription>
                This permanently deletes the selected trips, days, and saved places.
              </DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <form method="POST" action="/api/trips/delete">
                {selectedIds.map((tripId) => (
                  <input key={tripId} type="hidden" name="tripIds" value={tripId} />
                ))}
                <Button type="submit" variant="destructive" className="rounded-full">
                  Delete permanently
                </Button>
              </form>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        {trips.map((trip) => (
          <article
            key={trip.id}
            className={`rounded-2xl border bg-white/5 p-5 transition ${selectedIds.includes(trip.id) ? "border-cyan-300/50 bg-cyan-300/8" : "border-white/10 hover:border-cyan-300/35 hover:bg-white/10"}`}
          >
            <div className="flex gap-3">
              <input
                type="checkbox"
                checked={selectedIds.includes(trip.id)}
                onChange={() => {
                  toggleTrip(trip.id);
                }}
                aria-label={`Select ${trip.cityDisplayName}`}
                className="mt-1 size-4 accent-cyan-300"
              />
              <a href={`/trips/${trip.id}`} className="min-w-0 flex-1">
                <p className="text-xs tracking-[0.18em] text-cyan-300 uppercase">Saved trip</p>
                <h2 className="mt-2 text-xl font-semibold text-white">{trip.cityDisplayName}</h2>
                <p className="mt-2 text-sm text-blue-100/65">{trip.dateRange}</p>
                <span className="mt-5 inline-flex text-sm font-medium text-cyan-200">Open workspace</span>
              </a>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
