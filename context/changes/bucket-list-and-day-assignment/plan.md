# Suggested attractions become a bucket-list and day plan

## Summary

Turn the current read-only trip review page into the first interactive planning workspace. A signed-in user should be able to take suggested attractions, explicitly add them to a bucket-list, assign them to concrete trip days without a page reload, and move already planned attractions between days while every action persists immediately.

This plan keeps the current `S-01` persisted-trip baseline intact. It does not introduce a new draft-save model, a map-sync subsystem, or removal flows. Instead, it uses the existing `trip_pois.status` and `day_id` fields to express a simple planning loop: `suggested -> bucket_list -> planned`, with direct assignment from the suggested pool also allowed. It also includes a narrow performance pass on the create-to-workspace handoff so the trip-creation path does not get slower as the interactive planner surface grows.

## Current State Analysis

- `src/pages/trips/[tripId].astro` server-renders the trip, days, and POI rows, but the UI is still a read-only review surface for the suggested pool plus a static map preview.
- `src/types.ts` and `src/lib/trips.ts` already model `TripPoiRecord.status` as `suggested | bucket_list | planned | removed` and expose `dayId`, so the core storage contract for `S-02` already exists.
- `supabase/migrations/20260624190000_create_trip_planning_core.sql` already enforces one POI record per trip via `(trip_id, source_provider, source_id)` uniqueness, which supports move-style reassignment but not duplicate planned entries.
- `src/pages/api/trips.ts` and `src/pages/api/trips/[tripId]/retry.ts` show the current Astro route style: narrow authenticated handlers with explicit ownership checks and Supabase writes.
- The only existing client-side trip interaction pattern is `src/components/trips/TripStartForm.tsx`, which uses local React state plus `fetch()` for non-navigation behavior. There is no shared trip-workspace client state yet.
- `src/components/trips/TripMap.astro` is intentionally still a read-only city + POI preview. Syncing the map with planned-day state belongs to `S-03`, so `S-02` must not silently grow into live map synchronization.
- The current new-trip path still waits on provider-backed POI fetch plus initial trip persistence before redirecting, so any extra round-trips or heavy client boot work added by `S-02` would be visible immediately during trip creation.

## Desired End State

A signed-in user visiting `/trips/[tripId]` can:

- explicitly add a suggested attraction to the bucket-list
- assign a suggested or bucket-list attraction to a specific day through a compact day picker
- move a planned attraction to another day while keeping one canonical assignment
- keep seeing the full suggested pool as a reference list, with badges that show whether each attraction is still suggested, in the bucket-list, or already planned
- recover cleanly from a failed single-item mutation through optimistic rollback and an inline error near the affected item or section

The trip page remains a persisted workspace. Every action writes through immediately to Supabase, and the map stays a non-authoritative preview until `S-03`.

The create-to-workspace handoff also stays lean: creating a new trip should not require any extra planner bootstrap fetch before the user can start interacting with the bucket-list and day sections.

## What We're Not Doing

- Live map synchronization or active-day marker filtering
- Removing attractions from the trip entirely
- Manual custom POI creation
- Batch save, autosave queues, offline support, or local-only draft editing
- Drag-and-drop interactions or a tabbed multi-view planner
- Duplicate planned entries for the same attraction across multiple days
- A full rearchitecture of the provider-backed create-trip flow or background precomputation for suggested POIs

## Phase 1: Establish the POI transition contract

### Goal

Add the smallest authenticated mutation surface that can move a trip POI between `suggested`, `bucket_list`, and `planned` states while validating trip ownership and day membership.

### Changes Required

- New shared trip-planning mutation helper under `src/lib/`
  - **Intent**: Keep route handlers narrow by moving ownership-safe POI/day validation and transition shaping into a single internal helper layer.
  - **Contract**: Accept a trip ID, POI ID, current user ID, and target transition (`bucket_list` or `planned` with a target `dayId`). Validate that the POI belongs to the trip, the trip belongs to the user, and any target day belongs to the same trip. Return a normalized result with the updated POI row payload needed by the client.

- New JSON mutation route for bucket-list transitions under `src/pages/api/trips/[tripId]/pois/[poiId]/bucket.ts`
  - **Intent**: Persist the explicit “Add to bucket-list” action and the “move back to bucket-list” action without page navigation.
  - **Contract**: `POST` only. Require an authenticated owner. Set `status = 'bucket_list'` and `day_id = null` for the targeted POI whether it came from `suggested` or `planned`. Return JSON for the updated POI, and use non-2xx responses plus a user-safe error message for ownership or write failures.

- New JSON mutation route for day assignment under `src/pages/api/trips/[tripId]/pois/[poiId]/assign.ts`
  - **Intent**: Support direct assignment from the suggested pool and assignment from the bucket-list through one compact server contract.
  - **Contract**: `POST` only. Accept a single trip day ID from the request body or form payload. Require an authenticated owner. Set `status = 'planned'` and `day_id = <target day>`. Reassigning an already planned POI must move it to the new day instead of duplicating it.

- `src/lib/trips.ts`
  - **Intent**: Keep shared trip mapping aligned with the new interactive workspace state.
  - **Contract**: Extend only where necessary for response mapping or derived display metadata. Do not turn this file into a mixed route/controller layer; keep it focused on parsing, mapping, and pure data helpers.

### Critical Implementation Details

- A POI must remain a single canonical database row for the trip. `S-02` can show that POI in multiple UI sections, but must not create duplicate storage rows to do it.
- The assign route must reject day IDs that belong to a different trip, even if the current user owns both trips.
- The bucket-list route is also the “unassign from day” path for this slice. That keeps `S-02` useful without pulling the full remove flow from `S-04` forward.

### Success Criteria

#### Automated Verification:

- Bucket-list mutation tests prove a POI can move from `suggested` to `bucket_list` and from `planned` back to `bucket_list` while clearing `day_id`.
- Assignment mutation tests prove a POI can move from `suggested` or `bucket_list` to `planned` for a valid day.
- Assignment mutation tests prove reassigning a planned POI moves the existing record to the new day instead of creating a duplicate.
- Mutation tests prove foreign trip IDs, foreign POI IDs, and day IDs from a different trip are rejected with non-success responses.

#### Manual Verification:

- Using the browser network panel or a direct request client, a valid bucket-list mutation returns JSON for the updated POI without redirecting.
- Using the same workflow, assigning a POI to another day updates the single record instead of creating a second planned copy.

---

## Phase 2: Build the interactive planning workspace

### Goal

Replace the read-only suggested-pool panel with a responsive planning workspace that keeps the suggested pool visible, surfaces a bucket-list panel, and renders day-by-day planned sections with immediate persistence and optimistic rollback.

### Changes Required

- New main React island under `src/components/trips/` for the trip workspace
  - **Intent**: Centralize all trip-page interaction state in one client component instead of scattering inline scripts or form posts across the Astro page.
  - **Contract**: Accept the initial trip, trip days, and POI records from the server page. Derive three client views from the same canonical POI state:
    - suggested reference list with state badges
    - bucket-list items
    - planned items grouped by day
    The component owns per-item pending state, optimistic updates, rollback, and inline mutation errors.

- Supporting trip-planning UI components under `src/components/trips/`
  - **Intent**: Keep the main workspace component readable by extracting the repeated UI primitives for suggested cards, the compact day picker, bucket-list rows, and day sections.
  - **Contract**: Suggested cards expose two explicit actions: `Add to bucket-list` and `Assign to day`. The assign action opens a compact day picker instead of rendering a full dropdown on every card. Planned items expose “move day” and “move back to bucket-list” actions. Long bucket-list, suggested-pool, and per-day sections must be collapsible so the workspace stays scannable without excessive scrolling.

- `src/pages/trips/[tripId].astro`
  - **Intent**: Keep the current server-side data loading and ownership enforcement, but hand off planner interaction to the client island.
  - **Contract**: The page continues to fetch trip, day, and POI rows server-side and passes them into the workspace island. Replace the current static suggested-pool article list with the new interactive workspace. Preserve the map preview section, but update any copy that still says bucket-list/day assignment is only a future slice. The first interactive render must come from this server payload rather than from an extra planner bootstrap request after navigation.

- `src/components/trips/TripMap.astro`
  - **Intent**: Avoid promising live synchronization before `S-03`.
  - **Contract**: Keep the map preview read-only in this slice. Copy can acknowledge that the planning workspace is now interactive while clarifying that map sync and day filtering still come next.

- `src/components/trips/TripStartForm.tsx` and `src/pages/trips/new.astro`
  - **Intent**: Keep the provider-backed create-trip flow feeling responsive while the new planner workspace becomes richer.
  - **Contract**: Preserve the current server-driven form submit, but tighten the pending-state messaging and duplicate-submit protection so users get immediate feedback during trip creation. Do not introduce extra client fetches or preload logic that would compete with the form submit path.

### Critical Implementation Details

- The suggested list remains visible even after an item becomes `bucket_list` or `planned`, but it must show the current state through badges and action availability instead of pretending the item is still untouched.
- Optimistic updates must be scoped to the affected POI so a failed mutation reverts only that item’s local state and error surface.
- The responsive layout should follow the user decision for a two-panel planning view: bucket-list as its own panel and day sections visible in the same workspace, not hidden behind tabs.
- The workspace should let users collapse long sections without losing local planner state, so suggested results and multi-day plans do not make the page unwieldy.
- The trip page must hydrate from the existing server-rendered trip payload. `S-02` should not add a second client-side “load planner state” fetch after redirecting from `/api/trips`, because that would make new-trip creation feel slower even if the eventual planner UI is richer.

### Success Criteria

#### Automated Verification:

- Workspace state tests cover grouping a single canonical POI set into suggested, bucket-list, and per-day planned views.
- Workspace interaction tests cover optimistic success for `Add to bucket-list`, `Assign to day`, and `Move to another day`.
- Workspace failure tests cover reverting the optimistic state and showing an inline error when a single mutation fails.
- Trip-page tests or assertions prove the workspace can render from the initial server-provided trip/day/POI payload without an additional planner bootstrap fetch.

#### Manual Verification:

- On desktop and mobile widths, the trip page shows a visible bucket-list panel plus day sections in one planning workspace.
- A user can add a suggested attraction to the bucket-list, assign a suggested attraction directly to a day, and move a planned attraction to another day without a page reload.
- A user can move a planned attraction back to the bucket-list without removing it from the trip entirely.
- Suggested attractions that are already bucketed or planned remain visible in the suggested list with clear state badges.
- Long bucket-list, suggested-pool, and per-day sections can be collapsed and expanded without breaking open planner interactions.
- Creating a new trip still gives immediate pending feedback and lands on an already usable planner workspace without an extra loading hop.

## Testing Strategy

### Unit Tests:

- Pure trip-workspace grouping helpers produce consistent suggested/bucket/planned sections from mixed `TripPoiRecord` input.
- Transition helper logic rejects impossible state/day combinations before a write is attempted.
- Any compact day-picker state helper correctly derives labels and currently assigned days from `TripDay[]` plus `TripPoiRecord`.

### Integration Tests:

- `POST /api/trips/[tripId]/pois/[poiId]/bucket` succeeds for owned POIs and returns normalized JSON.
- `POST /api/trips/[tripId]/pois/[poiId]/assign` succeeds for owned POIs with valid trip days and returns normalized JSON.
- Both mutation routes reject unauthorized access, foreign trip/day combinations, and malformed payloads.
- The trip workspace boot path does not require an extra client fetch beyond the redirected trip page request.

### Manual Testing Steps:

1. Open an existing seeded trip at `/trips/[tripId]` and confirm the suggested pool, bucket-list panel, and day sections all render from the same workspace.
2. Add a suggested attraction to the bucket-list and confirm the bucket section updates immediately while the same card remains visible in suggested with a new state badge.
3. Assign a suggested attraction directly to a day and confirm it appears in that day section without a page reload.
4. Reassign a planned attraction to another day and confirm it disappears from the old day and appears in the new one.
5. Force a mutation failure and confirm only the affected item rolls back while the rest of the page remains usable.
6. Collapse and expand the bucket-list, suggested pool, and at least one day section, then confirm the page becomes easier to scan and planner interactions still work afterward.
7. Create a brand-new trip from `/trips/new` and confirm the submit path shows immediate pending feedback, does not double-submit, and lands directly on a usable planner workspace.

## Verification Commands

- `npm run lint`
- `npm run build`
- `npm run test`

## Performance Considerations

- The first interactive planner should continue to hydrate from one server-provided POI array rather than introducing repeated full-trip refetches after every action.
- Optimistic local updates should patch only the affected item in memory and avoid rebuilding unrelated client state structures more than necessary.
- The suggested list can grow long for some cities, so the workspace should avoid rendering an always-open full day selector on every card.
- The create-trip handoff should not add any new network round-trip between the successful `POST /api/trips` redirect and the first usable planner render.
- Pending UI on the trip-start form should stay lightweight and synchronous so perceived responsiveness improves even when upstream provider latency does not.

## Migration Notes

- No database migration is required for the core `S-02` data model because `trip_pois.status` and `trip_pois.day_id` already support the chosen workflow.
- If route tests reveal missing query support for the chosen validation patterns, prefer adding narrow supporting indexes in a follow-up migration instead of broad schema churn in this slice.

## References

- Roadmap item: `context/foundation/roadmap.md`
- PRD: `context/foundation/prd.md`
- Existing trip page: `src/pages/trips/[tripId].astro`
- Existing trip helpers: `src/lib/trips.ts`
- Existing map preview: `src/components/trips/TripMap.astro`
- Existing create/retry route style: `src/pages/api/trips.ts`, `src/pages/api/trips/[tripId]/retry.ts`
- Existing trip schema: `supabase/migrations/20260624190000_create_trip_planning_core.sql`

## Progress

> Convention: `- [ ]` pending, `- [x]` done. Append ` — <commit sha>` when a step lands. Do not rename step titles.

### Phase 1: Establish the POI transition contract

#### Automated

- [x] 1.1 Bucket-list mutation tests prove a POI can move from `suggested` to `bucket_list` and from `planned` back to `bucket_list` while clearing `day_id`
- [x] 1.2 Assignment mutation tests prove a POI can move from `suggested` or `bucket_list` to `planned` for a valid day
- [x] 1.3 Assignment mutation tests prove reassigning a planned POI moves the existing record to the new day instead of creating a duplicate
- [x] 1.4 Mutation tests prove foreign trip IDs, foreign POI IDs, and day IDs from a different trip are rejected with non-success responses

#### Manual

- [x] 1.5 Using the browser network panel or a direct request client, a valid bucket-list mutation returns JSON for the updated POI without redirecting
- [x] 1.6 Using the same workflow, assigning a POI to another day updates the single record instead of creating a second planned copy

### Phase 2: Build the interactive planning workspace

#### Automated

- [x] 2.1 Workspace state tests cover grouping a single canonical POI set into suggested, bucket-list, and per-day planned views
- [x] 2.2 Workspace interaction tests cover optimistic success for `Add to bucket-list`, `Assign to day`, and `Move to another day`
- [x] 2.3 Workspace failure tests cover reverting the optimistic state and showing an inline error when a single mutation fails
- [x] 2.4 Trip-page tests or assertions prove the workspace can render from the initial server-provided trip/day/POI payload without an additional planner bootstrap fetch

#### Manual

- [x] 2.5 On desktop and mobile widths, the trip page shows a visible bucket-list panel plus day sections in one planning workspace
- [x] 2.6 A user can add a suggested attraction to the bucket-list, assign a suggested attraction directly to a day, and move a planned attraction to another day without a page reload
- [x] 2.7 A user can move a planned attraction back to the bucket-list without removing it from the trip entirely
- [x] 2.8 Suggested attractions that are already bucketed or planned remain visible in the suggested list with clear state badges
- [x] 2.9 Long bucket-list, suggested-pool, and per-day sections can be collapsed and expanded without breaking open planner interactions
- [x] 2.10 Creating a new trip still gives immediate pending feedback and lands on an already usable planner workspace without an extra loading hop
