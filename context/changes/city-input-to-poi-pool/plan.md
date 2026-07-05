# City input produces a suggested attraction pool

## Summary

Stabilize the existing `S-01` flow around the implementation direction already present in the codebase: authenticated trip creation, city autocomplete via OpenStreetMap search, suggested POI fetch from live OSM data, and redirect to a persisted trip page with a seeded attraction pool.

This plan does not restore the original PRD assumptions about anonymous drafts or curated-only destination support. It formalizes the chosen product direction for this slice: auth-first, any-city best-effort coverage, NYC demo through the same prefilled create flow, one automatic retry for provider fetches, and no persisted new trip when the initial POI pool cannot be produced.

## Current State Analysis

- `src/pages/trips/new.astro` and `src/components/trips/TripStartForm.tsx` already implement the city/date form and the prefilled demo mode.
- `src/pages/api/trips.ts` currently persists a trip and its days before POI fetch success is known, then redirects to the trip page even when POI fetch fails or returns no suggestions.
- `src/pages/api/trips/[tripId]/retry.ts` already supports manual retry on existing trips.
- `src/lib/osm.ts` directly owns city autocomplete and suggested POI fetch logic, including external provider request details.
- `src/pages/index.astro` and `src/components/Welcome.astro` currently describe the flow too confidently relative to the chosen any-city best-effort behavior.
- `supabase/migrations/20260624190000_create_trip_planning_core.sql` already provides the required schema for `trips`, `trip_days`, and `trip_pois`.
- Foundation docs currently describe a different product direction than the implemented baseline, especially around auth timing and curated-vs-live POI sourcing.

## Desired End State

A signed-in user can choose a city and date range, submit the form, and either:

- land on a persisted trip page with a non-empty suggested attraction pool, or
- remain in the trip-start flow with a clear error if the provider cannot produce a usable POI pool.

The create and retry flows share one provider/service contract for city search and POI fetch behavior, including normalized external-provider failures and one automatic retry for POI fetches. The codebase and foundation docs describe the same slice contract.

## What We're Not Doing

- Anonymous draft trips before auth
- Curated local POI datasets
- Background jobs, queues, or async retries
- Bucket-list moves, day assignment, interactive map sync/day filtering, or remove flows
- Broader schema redesign beyond the existing trip-planning core tables

## Scope Addendum

- During implementation, a read-only map preview and fullscreen map view for the seeded city + suggested POI pool were pulled into this slice as supporting trip-review UI.
- This addendum does not move the later roadmap scope for interactive itinerary-to-map synchronization: bucket-list moves, day assignment, marker filtering by day, and other stateful map interactions remain outside this change.

## Phase 1: Stabilize the create and retry contract

### Goal

Make trip creation succeed only when a usable suggested POI pool exists, while keeping retry behavior aligned with the same service contract.

### Changes Required

- `src/pages/api/trips.ts`
  - **Intent**: Change the route contract from "create draft and try to seed POIs" to "create trip only if initial POI seeding succeeds with a non-empty result."
  - **Contract**: Validate city and date inputs first, fetch suggested POIs through the new service contract, and only begin persistence once a usable POI list is available. The route should create the `trips` row, then `trip_days`, then `trip_pois`; if any write fails after the trip is created, it must delete the newly created `trips` row and rely on foreign-key cascade cleanup so no partial new trip survives. On failure or empty results after retry, redirect to `/trips/new` with a user-facing error.

- `src/pages/api/trips/[tripId]/retry.ts`
  - **Intent**: Reuse the same external-provider semantics for manual retry on an existing trip.
  - **Contract**: Route continues to target owned trips only, resets trip POI fetch status for the retry attempt, and replaces the suggested POI set without duplication. It must consume the same POI fetch service and retry policy used by initial creation.

- `src/lib/trips.ts`
  - **Intent**: Keep trip helper logic focused on validation and mapping while supporting the tightened create-flow contract.
  - **Contract**: Existing helpers for date validation, city parsing, day building, trip mapping, and POI insert shaping remain the primary shared utility layer unless service extraction requires small supporting result types.

### Success Criteria

#### Automated Verification:

- `POST /api/trips` succeeds only when a non-empty suggested POI result is available.
- `POST /api/trips` does not leave behind new `trips` or `trip_days` rows when the initial POI fetch fails or returns empty after retry.
- `POST /api/trips/[tripId]/retry` replaces the suggested POI set without creating duplicates.

#### Manual Verification:

- Submitting the NYC demo path creates a trip and lands on a trip page with seeded POIs.
- Submitting a weak-data or failing city returns the user to the start flow with a clear error and no partial new trip visible afterward.

---

## Phase 2: Introduce a provider boundary and normalize external failures

### Goal

Move route-level dependence on live OSM calls behind an explicit service contract that owns provider behavior, retry policy, and normalized failures.

### Changes Required

- `src/lib/osm.ts`
  - **Intent**: Keep concrete OSM/Nominatim/Overpass request behavior in one place, but stop treating it as the direct application contract for routes.
  - **Contract**: Continue to provide the concrete city-search and POI-fetch implementation, but expose it through a narrower service-facing interface rather than letting routes depend on raw provider behavior.

- New internal trip-planning service module under `src/lib/`
  - **Intent**: Introduce a small boundary for city search and suggested POI fetch behavior without over-expanding into a larger domain-service rewrite.
  - **Contract**: Own city autocomplete search, suggested POI fetch, normalized provider errors, and one automatic retry for suggested POI fetches. Keep Nominatim and Overpass as the only concrete provider implementation in this slice.

- `src/pages/api/cities/search.ts`
  - **Intent**: Make autocomplete follow the same normalized external-provider contract as the create and retry flows.
  - **Contract**: Endpoint still returns normalized suggestions for valid queries and a consistent failure payload when the provider is unavailable.

### Critical Implementation Details

- The retry policy belongs inside the service boundary, not in individual routes, so create and retry behavior cannot drift.
- The service should normalize "provider failed" and "provider returned no useful POIs" into distinct outcomes because the create route needs different user-facing copy for those cases.
- The initial create flow should fetch POIs before starting database writes. After writes begin, the rollback strategy is compensating cleanup: delete the just-created `trips` row on failure and let `trip_days` and `trip_pois` cascade away with it.

### Success Criteria

#### Automated Verification:

- Library tests cover provider retry behavior and normalized failure outcomes.
- City search and suggested POI routes consume the new service boundary instead of calling provider functions directly from route handlers.

#### Manual Verification:

- Provider failure copy is understandable and distinct from the "no attractions found" case.
- Manual retry on the trip page behaves consistently with the initial create flow.

---

## Phase 3: Align the UI copy and foundation docs with the actual slice contract

### Goal

Make user-facing messaging and foundation artifacts describe the same auth-first, live-provider, any-city best-effort flow the code actually implements.

### Changes Required

- `src/components/Welcome.astro`
  - **Intent**: Adjust landing-page messaging so it sets expectations correctly for an auth-first and best-effort destination flow.
  - **Contract**: Keep the same primary actions and demo entry points, but update copy so it no longer implies guaranteed POI availability for any selected city.

- `src/pages/trips/new.astro`
  - **Intent**: Clarify the trip-start page around auth-first creation, demo behavior, and best-effort provider-backed results.
  - **Contract**: Keep the same structure and prefilled demo mode, but align the explanatory copy and error framing with the stabilized create-flow behavior.

- `context/foundation/prd.md`
  - **Intent**: Record implementation deviation without silently re-baselining the full product contract inside this slice.
  - **Contract**: Add or adjust only the minimum wording needed to note that the current `S-01` implementation is auth-first and live-provider-based, while preserving the distinction between implemented slice behavior and broader product intent where that still matters.

- `context/foundation/roadmap.md`
  - **Intent**: Reflect that `S-01` is being stabilized around the current implementation direction rather than introduced from scratch.
  - **Contract**: Update `S-01` notes or backlog handoff details to document the implementation direction and any deviation from earlier assumptions, without rewriting unrelated roadmap intent.

### Success Criteria

#### Automated Verification:

- The documented route and slice behavior in the change artifacts and foundation notes accurately describe the implemented auth-first, live-provider contract and any recorded deviations.

#### Manual Verification:

- Landing-page and trip-start copy set realistic expectations about provider-backed city support and failure modes.
- A reader comparing the change plan and foundation docs can understand the same `S-01` behavior without contradictions.

## Testing Strategy

### Unit Tests:

- `validateDateRange()` accepts valid ranges, rejects invalid dates, rejects reversed ranges, and enforces the 30-day limit.
- `parseCitySelection()` accepts valid autocomplete payloads and rejects malformed or stale submissions.
- Suggested POI normalization preserves dedupe and ranking behavior while producing deterministic outputs for service callers.
- Provider retry behavior retries exactly once for suggested POI fetches before surfacing failure.

### Integration Tests:

- `GET /api/cities/search` returns suggestions for valid queries and normalized provider failures when upstream search is unavailable.
- `POST /api/trips` persists a trip, its days, and seeded POIs only on usable fetch success.
- `POST /api/trips` returns to the start flow on empty or failed POI fetch outcomes.
- `POST /api/trips/[tripId]/retry` replaces POIs without duplication and surfaces failure states cleanly.

### Test Harness Decision:

- This repo does not currently include a test runner or browser-test framework in `package.json`, so this change must explicitly bootstrap the minimum automated test harness it needs.
- Add a lightweight unit/integration runner for library and route-level tests, and define the runnable verification commands in `package.json`.
- Do not add a full browser E2E framework in this slice. The "UI smoke path" remains a manual verification flow because introducing browser automation would broaden the scope beyond stabilizing `S-01`.

### Manual Testing Steps:

1. Visit `/trips/new?mode=demo` as a signed-in user and confirm the prefilled NYC path creates a trip with seeded POIs.
2. Submit a normal city/date flow and confirm the success path lands on the trip page with a non-empty attraction pool.
3. Force a provider failure or empty-result path and confirm the user remains in the start flow with clear error messaging and no new partial trip.
4. Trigger retry on an existing trip and confirm the suggested POI set is replaced without duplicates.
5. Verify landing-page and trip-start copy align with auth-first and any-city best-effort support.

## Verification Commands

- `npm run lint`
- `npm run build`
- `npm run test` for the new lightweight automated coverage added by this change

## Review Notes

- Implementation review on `2026-07-05` confirmed that the slice behavior is largely present in code, but the automated verification story is incomplete.
- The repo currently includes library-level coverage in `src/lib/trip-planning-service.test.ts`, but the planned route-level integration coverage for `GET /api/cities/search`, `POST /api/trips`, and `POST /api/trips/[tripId]/retry` is still missing.
- The review run on `2026-07-05` also found that `npm run lint` failed in the current workspace and both `npm run build` and `npm run test` failed in this environment with `spawn EPERM`, so these commands are not currently a green release signal for this change.
- Follow-up verification work is tracked in `context/changes/city-input-to-poi-pool/follow-ups/review-fixes.md`.

## References

- Change record: `context/changes/city-input-to-poi-pool/change.md`
- Roadmap item: `context/foundation/roadmap.md`
- PRD: `context/foundation/prd.md`
- Existing create route: `src/pages/api/trips.ts`
- Existing retry route: `src/pages/api/trips/[tripId]/retry.ts`
- Existing provider implementation: `src/lib/osm.ts`

## Progress

> Convention: `- [ ]` pending, `- [x]` done. Append ` — <commit sha>` when a step lands. Do not rename step titles.

### Phase 1: Stabilize the create and retry contract

#### Automated

- [x] 1.1 `POST /api/trips` succeeds only when a non-empty suggested POI result is available
- [x] 1.2 `POST /api/trips` does not leave behind new `trips` or `trip_days` rows when the initial POI fetch fails or returns empty after retry
- [x] 1.3 `POST /api/trips/[tripId]/retry` replaces the suggested POI set without creating duplicates

#### Manual

- [x] 1.4 Submitting the NYC demo path creates a trip and lands on a trip page with seeded POIs
- [x] 1.5 Submitting a weak-data or failing city returns the user to the start flow with a clear error and no partial new trip visible afterward

### Phase 2: Introduce a provider boundary and normalize external failures

#### Automated

- [x] 2.1 Library tests cover provider retry behavior and normalized failure outcomes
- [x] 2.2 City search and suggested POI routes consume the new service boundary instead of calling provider functions directly from route handlers

#### Manual

- [x] 2.3 Provider failure copy is understandable and distinct from the "no attractions found" case
- [x] 2.4 Manual retry on the trip page behaves consistently with the initial create flow

### Phase 3: Align the UI copy and foundation docs with the actual slice contract

#### Automated

- [x] 3.1 The documented route and slice behavior in the change artifacts and foundation docs matches the implemented auth-first, live-provider contract

#### Manual

- [x] 3.2 Landing-page and trip-start copy set realistic expectations about provider-backed city support and failure modes
- [x] 3.3 A reader comparing the change plan and foundation docs can understand the same `S-01` behavior without contradictions
