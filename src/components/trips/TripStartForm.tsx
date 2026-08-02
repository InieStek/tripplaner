import { useEffect, useMemo, useState } from "react";
import { CalendarDays, LoaderCircle, MapPin, Search } from "lucide-react";
import { FormField } from "@/components/auth/FormField";
import { SubmitButton } from "@/components/auth/SubmitButton";
import type { CitySuggestion } from "@/types";

interface Props {
  initialCity?: CitySuggestion | null;
  initialStartDate?: string;
  initialEndDate?: string;
  mode?: "demo" | "plan";
}

interface SearchState {
  loading: boolean;
  error: string | null;
  suggestions: CitySuggestion[];
}

export default function TripStartForm({
  initialCity = null,
  initialStartDate = "",
  initialEndDate = "",
  mode = "plan",
}: Props) {
  const [cityQuery, setCityQuery] = useState(initialCity?.displayName ?? "");
  const [selectedCity, setSelectedCity] = useState<CitySuggestion | null>(initialCity);
  const [startDate, setStartDate] = useState(initialStartDate);
  const [endDate, setEndDate] = useState(initialEndDate);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errors, setErrors] = useState<{ city?: string; dates?: string }>({});
  const [searchState, setSearchState] = useState<SearchState>({
    loading: false,
    error: null,
    suggestions: [],
  });

  const submitLabel = mode === "demo" ? "Save this demo trip" : "See suggested attractions";
  const pendingText = mode === "demo" ? "Saving demo trip..." : "Building your trip...";

  useEffect(() => {
    if (cityQuery === selectedCity?.displayName) {
      return;
    }

    const trimmedCityQuery = cityQuery.trim();

    if (trimmedCityQuery.length < 2) {
      return;
    }

    const controller = new AbortController();
    const timeout = window.setTimeout(() => {
      void (async () => {
        setSearchState((prev) => ({ ...prev, loading: true, error: null }));

        try {
          const response = await fetch(`/api/cities/search?q=${encodeURIComponent(trimmedCityQuery)}`, {
            signal: controller.signal,
            headers: {
              Accept: "application/json",
            },
          });

          if (!response.ok) {
            throw new Error("City search is temporarily unavailable.");
          }

          const payload = (await response.json()) as { suggestions?: CitySuggestion[] };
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
            error: error instanceof Error ? error.message : "City search is temporarily unavailable.",
            suggestions: [],
          });
        }
      })();
    }, 250);

    return () => {
      controller.abort();
      window.clearTimeout(timeout);
    };
  }, [cityQuery, selectedCity]);

  const selectedCityPayload = useMemo(() => (selectedCity ? JSON.stringify(selectedCity) : ""), [selectedCity]);

  function clearError(field: "city" | "dates") {
    setErrors((prev) => ({ ...prev, [field]: undefined }));
  }

  function validate() {
    const nextErrors: typeof errors = {};

    if (!selectedCity) {
      nextErrors.city = "Pick a city from the autocomplete suggestions.";
    }

    if (!startDate || !endDate) {
      nextErrors.dates = "Choose both a start and end date.";
    } else if (new Date(endDate) < new Date(startDate)) {
      nextErrors.dates = "End date must be on or after the start date.";
    }

    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  }

  return (
    <form
      method="POST"
      action="/api/trips"
      className="space-y-5"
      onSubmit={(event) => {
        if (isSubmitting) {
          event.preventDefault();
          return;
        }

        if (!validate()) {
          event.preventDefault();
          return;
        }

        setIsSubmitting(true);
      }}
      noValidate
    >
      {selectedCity ? <input type="hidden" name="citySelection" value={selectedCityPayload} /> : null}

      <div>
        <FormField
          id="city"
          name="cityQuery"
          label="Destination city"
          value={cityQuery}
          onChange={(value) => {
            setCityQuery(value);
            setSelectedCity(null);
            setSearchState({
              loading: false,
              error: null,
              suggestions: [],
            });
            clearError("city");
          }}
          placeholder="Search for a city"
          error={errors.city}
          icon={<Search className="size-4" />}
          hint={
            <p className="mt-1 text-xs text-blue-100/50">
              Search any city, then choose one of the suggested matches before continuing.
            </p>
          }
        />

        {searchState.error ? <p className="mt-2 text-xs text-red-300">{searchState.error}</p> : null}

        {searchState.loading ? (
          <div className="mt-3 flex items-center gap-2 text-sm text-blue-100/70">
            <LoaderCircle className="size-4 animate-spin" />
            Looking up cities...
          </div>
        ) : null}

        {!searchState.loading && searchState.suggestions.length > 0 ? (
          <ul className="mt-3 overflow-hidden rounded-xl border border-white/10 bg-slate-950/70">
            {searchState.suggestions.map((suggestion) => (
              <li key={`${suggestion.sourceType}-${suggestion.sourceId}`}>
                <button
                  type="button"
                  className="flex w-full items-start gap-3 border-b border-white/8 px-4 py-3 text-left transition-colors last:border-b-0 hover:bg-white/5"
                  onClick={() => {
                    setSelectedCity(suggestion);
                    setCityQuery(suggestion.displayName);
                    setSearchState((prev) => ({ ...prev, suggestions: [] }));
                    clearError("city");
                  }}
                >
                  <MapPin className="mt-0.5 size-4 text-cyan-300" />
                  <span>
                    <span className="block text-sm font-medium text-white">{suggestion.cityName}</span>
                    <span className="block text-xs text-blue-100/60">{suggestion.displayName}</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        ) : null}
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="startDate" className="mb-1 block text-sm text-blue-100/80">
            Start date
          </label>
          <div className="relative">
            <span className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-white/40">
              <CalendarDays className="size-4" />
            </span>
            <input
              id="startDate"
              name="startDate"
              type="date"
              value={startDate}
              onChange={(event) => {
                const nextStartDate = event.target.value;
                setStartDate(nextStartDate);
                if (endDate && endDate < nextStartDate) {
                  setEndDate(nextStartDate);
                }
                clearError("dates");
              }}
              className="w-full rounded-lg border border-white/20 bg-white/10 px-3 py-2 pl-10 text-white focus:ring-2 focus:ring-cyan-400 focus:outline-none"
            />
          </div>
        </div>

        <div>
          <label htmlFor="endDate" className="mb-1 block text-sm text-blue-100/80">
            End date
          </label>
          <div className="relative">
            <span className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-white/40">
              <CalendarDays className="size-4" />
            </span>
            <input
              id="endDate"
              name="endDate"
              type="date"
              value={endDate}
              min={startDate || undefined}
              onChange={(event) => {
                setEndDate(event.target.value);
                clearError("dates");
              }}
              className="w-full rounded-lg border border-white/20 bg-white/10 px-3 py-2 pl-10 text-white focus:ring-2 focus:ring-cyan-400 focus:outline-none"
            />
          </div>
        </div>
      </div>

      {errors.dates ? <p className="text-xs text-red-300">{errors.dates}</p> : null}

      <SubmitButton pendingText={pendingText} pendingOverride={isSubmitting}>
        {submitLabel}
      </SubmitButton>

      {mode === "demo" ? (
        <p className="text-xs leading-5 text-blue-100/55">
          Explore first, then sign in only if you want to keep this trip in your account.
        </p>
      ) : null}
    </form>
  );
}
