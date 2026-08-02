import { useEffect, useMemo, useState } from "react";
import { LoaderCircle, MapPin, Plus, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import type { PlaceSuggestion, TripDay } from "@/types";

interface SearchState {
  loading: boolean;
  error: string | null;
  suggestions: PlaceSuggestion[];
}

interface Props {
  tripDays: TripDay[];
  onCreateCustomPlace: (input: {
    place: PlaceSuggestion;
    target: { kind: "bucket_list" } | { kind: "planned"; dayId: string };
  }) => Promise<{ ok: true } | { ok: false; error: string }>;
}

export default function TripCustomPlaceCreator({ tripDays, onCreateCustomPlace }: Props) {
  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [selectedPlace, setSelectedPlace] = useState<PlaceSuggestion | null>(null);
  const [targetKind, setTargetKind] = useState<"bucket_list" | "planned">("bucket_list");
  const [selectedDayId, setSelectedDayId] = useState(tripDays[0]?.id ?? "");
  const [createError, setCreateError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [searchState, setSearchState] = useState<SearchState>({
    loading: false,
    error: null,
    suggestions: [],
  });

  useEffect(() => {
    if (query.trim().length < 2 || query === selectedPlace?.displayName) {
      return;
    }

    const controller = new AbortController();
    const timeout = window.setTimeout(() => {
      void (async () => {
        setSearchState((prev) => ({ ...prev, loading: true, error: null }));

        try {
          const response = await fetch(`/api/places/search?q=${encodeURIComponent(query.trim())}`, {
            signal: controller.signal,
            headers: {
              Accept: "application/json",
            },
          });

          if (!response.ok) {
            const payload = (await response.json()) as { error?: string };
            throw new Error(payload.error ?? "Place search is temporarily unavailable.");
          }

          const payload = (await response.json()) as { suggestions?: PlaceSuggestion[] };
          setSearchState({
            loading: false,
            error: null,
            suggestions: payload.suggestions ?? [],
          });
        } catch (error) {
          if (controller.signal.aborted) {
            return;
          }

          setSearchState({
            loading: false,
            error: error instanceof Error ? error.message : "Place search is temporarily unavailable.",
            suggestions: [],
          });
        }
      })();
    }, 250);

    return () => {
      controller.abort();
      window.clearTimeout(timeout);
    };
  }, [query, selectedPlace]);

  const canSubmit = useMemo(() => {
    if (!selectedPlace) {
      return false;
    }

    if (targetKind === "planned") {
      return Boolean(selectedDayId);
    }

    return true;
  }, [selectedDayId, selectedPlace, targetKind]);

  async function handleCreate() {
    if (!selectedPlace || isSubmitting) {
      return;
    }

    setIsSubmitting(true);
    setCreateError(null);

    const result = await onCreateCustomPlace({
      place: selectedPlace,
      target: targetKind === "planned" ? { kind: "planned", dayId: selectedDayId } : { kind: "bucket_list" },
    });

    setIsSubmitting(false);

    if (!result.ok) {
      setCreateError(result.error);
      return;
    }

    setQuery("");
    setSelectedPlace(null);
    setTargetKind("bucket_list");
    setSearchState({
      loading: false,
      error: null,
      suggestions: [],
    });
    setIsOpen(false);
  }

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <Button
        type="button"
        size="sm"
        className="rounded-full bg-cyan-300 px-4 text-slate-950 hover:bg-cyan-200"
        onClick={() => {
          setIsOpen(true);
        }}
      >
        <Plus className="size-4" />
        Add a place
      </Button>
      <DialogContent className="max-h-[calc(100dvh-2rem)] max-w-2xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Add your own place</DialogTitle>
          <DialogDescription>
            Search an address, landmark, or venue, then add it to the bucket-list or a day.
          </DialogDescription>
        </DialogHeader>
        <section className="rounded-2xl border border-cyan-300/15 bg-cyan-300/6 p-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-sm font-medium tracking-[0.22em] text-cyan-300 uppercase">Add your own place</p>
              <h3 className="mt-2 text-lg font-semibold text-white">
                Search and pin something missing from suggestions
              </h3>
              <p className="mt-2 text-sm leading-6 text-blue-100/65">
                Search for an address, landmark, or venue, then drop it straight into your bucket-list or onto a real
                trip day. It will appear on the map with the same day filters as everything else, plus a `+` marker so
                you can spot your own additions quickly.
              </p>
            </div>
            <span className="rounded-full border border-cyan-300/20 bg-cyan-300/10 px-3 py-1 text-xs text-cyan-100">
              search + pin
            </span>
          </div>

          <div className="mt-4 rounded-xl border border-white/10 bg-slate-950/50 p-3">
            <label className="flex items-center gap-2 text-sm text-blue-100/75">
              <Search className="size-4 text-cyan-200" />
              Search place or address
            </label>
            <input
              type="text"
              value={query}
              onChange={(event) => {
                const nextQuery = event.target.value;
                setQuery(nextQuery);
                setSelectedPlace(null);
                setCreateError(null);
                if (nextQuery.trim().length < 2) {
                  setSearchState({
                    loading: false,
                    error: null,
                    suggestions: [],
                  });
                }
              }}
              placeholder="e.g. Katz's Delicatessen, High Line, 350 5th Ave"
              className="mt-3 w-full rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-white placeholder:text-blue-100/35 focus:border-cyan-300/40 focus:outline-none"
            />

            {searchState.error ? <p className="mt-2 text-xs text-red-300">{searchState.error}</p> : null}

            {searchState.loading ? (
              <div className="mt-3 flex items-center gap-2 text-sm text-blue-100/70">
                <LoaderCircle className="size-4 animate-spin" />
                Searching places...
              </div>
            ) : null}

            {!searchState.loading && searchState.suggestions.length > 0 ? (
              <ul className="mt-3 overflow-hidden rounded-xl border border-white/10 bg-slate-950/80">
                {searchState.suggestions.map((suggestion) => (
                  <li key={`${suggestion.sourceType}-${suggestion.sourceId}`}>
                    <button
                      type="button"
                      className="flex w-full items-start gap-3 border-b border-white/8 px-4 py-3 text-left transition-colors last:border-b-0 hover:bg-white/5"
                      onClick={() => {
                        setSelectedPlace(suggestion);
                        setQuery(suggestion.name);
                        setSearchState((prev) => ({ ...prev, suggestions: [] }));
                        setCreateError(null);
                      }}
                    >
                      <MapPin className="mt-0.5 size-4 text-cyan-300" />
                      <span>
                        <span className="block text-sm font-medium text-white">{suggestion.name}</span>
                        <span className="block text-xs text-blue-100/60">{suggestion.displayName}</span>
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            ) : null}
          </div>

          {selectedPlace ? (
            <div className="mt-4 rounded-xl border border-emerald-300/15 bg-emerald-300/5 p-4">
              <p className="text-xs tracking-[0.16em] text-emerald-200 uppercase">Pinned place</p>
              <p className="mt-2 text-sm font-medium text-white">{selectedPlace.name}</p>
              <p className="mt-1 text-xs text-blue-100/60">{selectedPlace.displayName}</p>

              <div className="mt-4 flex flex-wrap gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  className={`rounded-full border px-3 ${
                    targetKind === "bucket_list"
                      ? "border-amber-300/40 bg-amber-300/15 text-amber-100 hover:bg-amber-300/20"
                      : "border-white/10 bg-white/5 text-blue-100/75 hover:bg-white/10 hover:text-white"
                  }`}
                  onClick={() => {
                    setTargetKind("bucket_list");
                  }}
                >
                  Bucket-list
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  className={`rounded-full border px-3 ${
                    targetKind === "planned"
                      ? "border-emerald-300/40 bg-emerald-300/15 text-emerald-100 hover:bg-emerald-300/20"
                      : "border-white/10 bg-white/5 text-blue-100/75 hover:bg-white/10 hover:text-white"
                  }`}
                  onClick={() => {
                    setTargetKind("planned");
                  }}
                >
                  Assign to day
                </Button>
              </div>

              {targetKind === "planned" ? (
                <div className="mt-4">
                  <label className="mb-2 block text-xs tracking-[0.16em] text-blue-100/50 uppercase">Choose day</label>
                  <select
                    value={selectedDayId}
                    onChange={(event) => {
                      setSelectedDayId(event.target.value);
                    }}
                    className="w-full rounded-lg border border-white/10 bg-slate-950/70 px-3 py-2 text-white focus:border-cyan-300/40 focus:outline-none"
                  >
                    {tripDays.map((day) => (
                      <option key={day.id} value={day.id}>
                        Day {day.dayNumber} - {day.tripDate}
                      </option>
                    ))}
                  </select>
                </div>
              ) : null}

              {createError ? <p className="mt-3 text-xs text-red-300">{createError}</p> : null}

              <div className="mt-4">
                <Button
                  type="button"
                  disabled={!canSubmit || isSubmitting}
                  className="rounded-full bg-cyan-400 px-4 py-2 text-sm font-medium text-slate-950 hover:bg-cyan-300"
                  onClick={() => {
                    void handleCreate();
                  }}
                >
                  {isSubmitting ? <LoaderCircle className="size-4 animate-spin" /> : <Plus className="size-4" />}
                  {isSubmitting ? "Adding place..." : "Add to trip"}
                </Button>
              </div>
            </div>
          ) : null}
        </section>
      </DialogContent>
    </Dialog>
  );
}
