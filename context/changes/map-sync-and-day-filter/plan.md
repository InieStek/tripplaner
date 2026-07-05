# Timeline state drives map markers and day filtering

## Summary

Turn the current static trip map preview into a synced planning surface that reacts to the same client state as the timeline. A signed-in user should be able to pick an active day from either the timeline or the map controls, see only the points relevant to that day, switch back to an all-days view without losing the current planner context, and add their own pinned places into the same persisted trip-planning workflow.

This plan deliberately keeps the map stack light. It does not replace the current tile-based map renderer, add a full pan/zoom engine, or introduce route optimization. Instead, it promotes the existing trip page into one shared client workspace where the map becomes a reactive view of the same canonical POI state already established in `S-02`.

## Current State Analysis

- `src/components/trips/TripMap.astro` currently renders a server-built map from the full POI list and explicitly says planner edits stay off-map until the next slice.
- `src/lib/trip-map.ts` already computes a tile grid and marker positions from a center point plus POI points, so `S-03` can reuse the existing static map math instead of switching libraries.
- `src/components/trips/TripPlannerWorkspace.tsx` now owns the canonical client POI state for the trip page, including per-item optimistic mutation handling and timeline grouping.
- The trip page still composes map and workspace separately in `src/pages/trips/[tripId].astro`, so planner state does not yet flow into map rendering or day filtering.
- The `S-02` workspace already supports moving planned items back to bucket-list, which means `S-03` must treat map visibility as a pure function of current POI state rather than only of new assignment events.
- Adding manual custom POIs is now a conscious scope expansion in this slice, so it must stay narrow and reuse the existing planner model instead of inventing a second place-management system.

## Desired End State

A signed-in user visiting `/trips/[tripId]` can:

- click a day in the timeline or a compact control near the map to set one global active day for the page
- see only planned points for that day on the inline map and in fullscreen mode
- switch to `Show all days` to view planned points across the whole trip, with bucket-list points optionally visible through a dedicated toggle
- move attractions between day and bucket-list states and see the map update immediately from the same shared client state
- add a custom place through a lightweight `search + pin` flow near the map and have it enter the same bucket-list/planned workflow as other POIs
- use the same controls on mobile through a compact sticky day/filter bar that keeps the page easy to navigate

The result should feel more app-like and modern without turning `S-03` into a map-platform rewrite.

## What We're Not Doing

- Replacing the current static tile map with Mapbox, Leaflet, or another client map engine
- Adding free pan/zoom, drag interactions, clustering, or route drawing
- Building remove-only or delete flows beyond the state transitions that already exist in `S-02`
- Showing suggested-only POIs on the synced planning map
- Adding server-side map state endpoints or a second planner bootstrap fetch
- Building a separate custom-place subsystem with its own table, editor, or rich metadata model

## Phase 1: Establish shared planner and map state

### Goal

Reshape the trip page so the planner workspace and map read from one shared client state, including a global active-day model, lightweight map filter controls, and the minimal custom-place create state needed for later phases.

### Changes Required

- New shared client trip-planning shell under `src/components/trips/`
  - **Intent**: Replace the current split between Astro-rendered map and client-rendered workspace with one shared React island that owns the interactive page state.
  - **Contract**: Accept the initial trip, trip days, and POI records from `src/pages/trips/[tripId].astro`, then expose one canonical state model for:
    - POI records
    - active day (`dayId | "all"`)
    - map bucket-list visibility toggle in all-days mode
    - existing planner pending/error state
    - custom-place create state for the map-adjacent flow

- `src/components/trips/TripPlannerWorkspace.tsx`
  - **Intent**: Demote this file from "whole page" owner to timeline/workspace section within the new shared shell.
  - **Contract**: Keep the existing mutation and optimistic-update behavior, but lift shared state that now concerns the map (POIs, active day, map filter toggle) into the parent shell. Timeline day sections must be able to set the global active day as well as react to it visually.

- New map control primitives under `src/components/trips/`
  - **Intent**: Keep the shared shell readable while introducing compact active-day and visibility controls.
  - **Contract**: Add focused components for:
    - active-day switcher (`Day N` / `Show all days`)
    - bucket-list visibility toggle that appears only in all-days mode
    - mobile-friendly sticky control bar for the active day and map mode

### Critical Implementation Details

- The shared planner shell must remain the single source of truth for the trip page. Do not create a second "map state" copy that can drift from the POI state used by the timeline.
- Day selection must be settable from both the timeline and the map controls, but both entry points must write into the same `activeDay` state.
- Existing mutation rollback logic from `S-02` must remain scoped to the affected POI, even after state is lifted.
- Fullscreen map UI must mount lazily so the initial planner hydrate path does not pay for hidden map UI up front.
- Derived selectors should recompute only the currently visible marker subset when `activeDay` or the bucket-list toggle changes, rather than rebuilding unrelated planner structures.

### Success Criteria

#### Automated Verification:

- Shared-shell state tests prove the page can derive `activeDay`, `showAllDays`, and map-visible POI subsets from one canonical POI array.
- Planner interaction tests still pass after the timeline state is lifted into the new shared shell.
- Trip-page render assertions prove the trip page hydrates map and planner from one server-provided payload without adding a second planner bootstrap fetch.
- Shared-shell tests prove the fullscreen map surface is not mounted eagerly during first hydrate.

#### Manual Verification:

- The trip page still loads into one coherent planner workspace with the map and timeline visible together on desktop and mobile widths.
- Clicking a day section in the timeline visibly marks that day as active for the page without a reload.
- Initial load still feels no slower than the `S-02` planner page on the same trip data.

---

## Phase 2: Sync planned markers and day filtering onto the map

### Goal

Make the existing tile-based map react to planned trip state, including one-day filtering, `Show all days`, and fullscreen parity.

### Changes Required

- New client map panel under `src/components/trips/`
  - **Intent**: Keep the existing visual map style while making it reactive to the shared planner state.
  - **Contract**: Build map data client-side from the current shared state:
    - one-day mode: show planned POIs for the active day only
    - all-days mode: show planned POIs across the trip
    - optional bucket-list markers only when all-days mode is active and the toggle is enabled
    The map panel must reuse the current static tile model rather than introducing a new map library.

- `src/lib/trip-map.ts`
  - **Intent**: Extend the existing static map model so it can support richer marker styling and client-side viewport recomputation for filtered POI sets.
  - **Contract**: Add only the metadata needed for `S-03`, such as marker state/kind or visual weight. Keep this module pure and deterministic: given center point plus map-visible POIs, it returns tile and marker positions for inline and fullscreen variants.

- `src/components/trips/TripMap.astro` and `src/components/trips/TripMapSurface.astro`
  - **Intent**: Replace the old read-only trip map composition with a shared client map panel and updated marker presentation.
  - **Contract**: The fullscreen map must inherit the same active day, `Show all days`, and bucket-list visibility state as the inline map. No independent fullscreen-only filters.

- `src/pages/trips/[tripId].astro`
  - **Intent**: Hand off the whole interactive trip page to the shared client shell while preserving server-side data loading and auth checks.
  - **Contract**: The page continues to fetch trip, days, and POIs server-side once, then mounts the shared shell with that payload. Remove copy that says planner edits stay off-map.

### Critical Implementation Details

- A planned POI moving back to bucket-list through existing `S-02` actions must disappear from one-day map mode immediately and remain eligible for all-days bucket-list visibility according to the new toggle.
- Bucket-list markers should appear only in `Show all days`; one-day mode is reserved for planned points belonging to the active day.
- The map should recompute its viewport when the visible POI set changes so day switches feel intentional rather than leaving the user on an irrelevant city-wide frame.
- Empty-day map mode must show a clear empty state plus a path back to `Show all days`; do not silently fall back to all days.

### Success Criteria

#### Automated Verification:

- Map data tests prove one-day mode includes only planned POIs for the active day.
- Map data tests prove all-days mode includes planned POIs across the trip and includes bucket-list POIs only when the all-days bucket toggle is enabled.
- Fullscreen map tests or state assertions prove the fullscreen view inherits the same active day and visibility filters as the inline map.
- Shared-shell tests prove moving a POI between planned and bucket-list states updates map-visible markers without a page reload.

#### Manual Verification:

- Selecting a day in the timeline updates visible map markers for that day without a page reload.
- The map controls can switch between one-day mode and `Show all days`, and the marker set updates immediately.
- In `Show all days`, the bucket-list visibility toggle adds or removes bucket-list points without changing planned markers.
- Moving a planned point back to bucket-list removes it from one-day map mode immediately and updates the all-days map according to the bucket-list toggle.
- Opening fullscreen shows the same active day and marker set as the inline map.

---

## Phase 3: Add custom places into the shared planning model

### Goal

Let a signed-in user add their own place through a lightweight `search + pin` flow near the map and have that custom place participate in the same persisted planner and map workflow as other trip POIs.

### Changes Required

- New custom-place creation flow near the map under `src/components/trips/`
  - **Intent**: Give the user a fast way to add their own must-see place without leaving the trip page.
  - **Contract**: Add a lightweight flow that:
    - searches for a place or address through the existing provider family
    - lets the user confirm the selected or pinned result
    - lets the user choose whether the place enters `bucket_list` or a specific planned day

- `trip_pois` data contract and trip POI creation backend
  - **Intent**: Persist user-created places through the same model the planner already understands.
  - **Contract**: Reuse the current persisted POI model, extending it only enough to distinguish provider-backed and user-created entries. Add one minimal create endpoint that accepts trip ID, name, coordinates, target status, and an optional day ID while validating ownership and day membership.

- Shared planner and map rendering behavior for custom places
  - **Intent**: Make custom places first-class trip POIs from the moment they are created.
  - **Contract**: A custom place must behave like any other trip POI in the timeline, inline map, fullscreen map, one-day/all-days filtering, and bucket-list visibility logic. Custom places do not enter the suggested pool; they go directly into `bucket_list` or a planned day.

### Critical Implementation Details

- Reuse the same `planned` / `bucket_list` workflow and optimistic update shape as existing trip POIs rather than branching into a parallel status model.
- The selected provider or search result must yield stable coordinates at creation time; do not persist incomplete custom places.
- Fullscreen, all-days, and active-day filtering must treat custom places as first-class markers from the first release.

### Success Criteria

#### Automated Verification:

- A signed-in owner can create a custom place into `bucket_list` or directly into a planned day.
- Invalid coordinates, malformed payloads, and foreign day IDs are rejected by the create flow.
- Shared-shell tests prove a newly created custom place appears in the timeline and map without a page reload.

#### Manual Verification:

- A user can add a custom place through the map-adjacent `search + pin` flow and see it appear immediately.
- The custom place behaves the same as existing POIs across timeline, inline map, fullscreen map, and one-day/all-days filters.

---

## Phase 4: Polish the modern map UX without expanding scope

### Goal

Add the minimal modern polish needed so the synced map feels intentional on mobile and desktop, while keeping the static-tile architecture light.

### Changes Required

- Mobile-first map control bar under `src/components/trips/`
  - **Intent**: Make day/filter switching fast on small screens without excessive scrolling.
  - **Contract**: Add a compact sticky control bar that exposes:
    - active-day switcher
    - `Show all days`
    - bucket-list toggle in all-days mode
    It must not obscure core planner content or create a second state source.

- Marker styling and legend polish in the map panel
  - **Intent**: Make planned, bucket-list, and custom-place states readable at a glance within the current renderer.
  - **Contract**: Marker treatments and legend copy must make the three states understandable without introducing custom marker editors or hover-heavy interaction requirements.

- Empty-state and copy refresh across the trip page
  - **Intent**: Ensure the synced map behavior explains itself in low-data cases and makes the custom-place entry point discoverable.
  - **Contract**: Add concise copy for:
    - empty active day
    - all-days bucket-list visibility
    - synced timeline/map behavior
    - adding a custom place from the map area

### Success Criteria

#### Automated Verification:

- Responsive component tests or assertions prove the mobile control bar renders without duplicating day/filter state.
- Marker/legend render tests prove planned, bucket-list, and custom places are visually understandable in the map panel state model.
- Lint, test, and build all pass for the final synced map implementation.

#### Manual Verification:

- On mobile widths, the active day and map mode controls remain easy to reach while scrolling through the planner page.
- The map clearly distinguishes planned markers from bucket-list markers and keeps custom places understandable.
- Switching between active days feels fast and visually coherent, with no obvious stale marker state.
- The custom-place entry point feels discoverable and consistent with a more modern trip-planning workflow.

## Testing Strategy

### Unit Tests:

- Shared planner-shell selectors derive active day, all-days mode, and visible map POIs from canonical trip state.
- Map builder helpers return correct inline/fullscreen marker sets for one-day, all-days, and bucket-list-visible states.
- Empty-day state helpers derive the correct fallback messaging and control availability.
- Custom-place creation helpers normalize `search + pin` results into the persisted trip POI contract.

### Integration Tests:

- The trip page mounts one shared client shell from the server payload and does not fetch planner/map state again on hydration.
- Timeline interactions update the shared active day and re-render the map-visible POI set.
- Existing planner mutations still update both timeline and map views through the same POI state source.
- Custom-place creation writes through once, then flows through the same timeline and map update path as existing POIs.

### Manual Testing Steps:

1. Open an existing trip and confirm the timeline and map now behave as one shared planner surface.
2. Select each day from the timeline and confirm only that day's planned points remain visible on the map.
3. Switch to `Show all days` and confirm all planned points return.
4. Enable and disable the bucket-list map toggle in all-days mode and confirm only bucket-list markers change.
5. Move a planned POI back to bucket-list and confirm the map updates immediately without reload.
6. Add a custom place through the `search + pin` flow and confirm it appears immediately in bucket-list or the selected day.
7. Open fullscreen and confirm it matches the inline map's active day and marker state, including custom places.
8. Repeat the day/filter flow on mobile width and confirm the sticky controls remain usable.

## Performance Considerations

- Keep one server payload and one client state tree for the planner page. `S-03` must not add a second fetch or a second canonical POI store.
- Recompute tile/marker output only from the currently visible POI subset, and avoid rebuilding unrelated planner UI structures when only map filters change.
- Client-side map transitions should stay lightweight enough for mobile Safari; prefer small viewport/marker animations over general-purpose map-engine behavior.
- Fullscreen map behavior must stay lazy so it does not increase first interactive cost for users who never open it.

## Migration Notes

- A narrow schema or contract extension may be required to distinguish user-created trip POIs from provider-backed ones, but it must stay inside the existing `trip_pois` model rather than introducing a second table.

## References

- Roadmap item: `context/foundation/roadmap.md`
- PRD: `context/foundation/prd.md`
- Existing trip page: `src/pages/trips/[tripId].astro`
- Current planner workspace: `src/components/trips/TripPlannerWorkspace.tsx`
- Current map preview: `src/components/trips/TripMap.astro`
- Current tile renderer: `src/components/trips/TripMapSurface.astro`
- Current map model: `src/lib/trip-map.ts`
- Shared planner state helpers: `src/lib/trip-workspace.ts`

## Progress

> Convention: `- [ ]` pending, `- [x]` done. Append ` - <commit sha>` when a step lands. Do not rename step titles.

### Phase 1: Establish shared planner and map state

#### Automated

- [x] 1.1 Shared-shell state tests prove the page can derive `activeDay`, `showAllDays`, and map-visible POI subsets from one canonical POI array
- [x] 1.2 Planner interaction tests still pass after the timeline state is lifted into the new shared shell
- [x] 1.3 Trip-page render assertions prove the trip page hydrates map and planner from one server-provided payload without adding a second planner bootstrap fetch
- [x] 1.4 Shared-shell tests prove the fullscreen map surface is not mounted eagerly during first hydrate

#### Manual

- [x] 1.5 The trip page still loads into one coherent planner workspace with the map and timeline visible together on desktop and mobile widths
- [x] 1.6 Clicking a day section in the timeline visibly marks that day as active for the page without a reload
- [x] 1.7 Initial load still feels no slower than the `S-02` planner page on the same trip data

### Phase 2: Sync planned markers and day filtering onto the map

#### Automated

- [x] 2.1 Map data tests prove one-day mode includes only planned POIs for the active day
- [x] 2.2 Map data tests prove all-days mode includes planned POIs across the trip and includes bucket-list POIs only when the all-days bucket toggle is enabled
- [x] 2.3 Fullscreen map tests or state assertions prove the fullscreen view inherits the same active day and visibility filters as the inline map
- [x] 2.4 Shared-shell tests prove moving a POI between planned and bucket-list states updates map-visible markers without a page reload

#### Manual

- [x] 2.5 Selecting a day in the timeline updates visible map markers for that day without a page reload
- [x] 2.6 The map controls can switch between one-day mode and `Show all days`, and the marker set updates immediately
- [x] 2.7 In `Show all days`, the bucket-list visibility toggle adds or removes bucket-list points without changing planned markers
- [x] 2.8 Moving a planned point back to bucket-list removes it from one-day map mode immediately and updates the all-days map according to the bucket-list toggle
- [x] 2.9 Opening fullscreen shows the same active day and marker set as the inline map

### Phase 3: Add custom places into the shared planning model

#### Automated

- [x] 3.1 A signed-in owner can create a custom place into `bucket_list` or directly into a planned day
- [x] 3.2 Invalid coordinates, malformed payloads, and foreign day IDs are rejected by the create flow
- [x] 3.3 Shared-shell tests prove a newly created custom place appears in the timeline and map without a page reload

#### Manual

- [x] 3.4 A user can add a custom place through the map-adjacent `search + pin` flow and see it appear immediately
- [x] 3.5 The custom place behaves the same as existing POIs across timeline, inline map, fullscreen map, and one-day/all-days filters

### Phase 4: Polish the modern map UX without expanding scope

#### Automated

- [x] 4.1 Responsive component tests or assertions prove the mobile control bar renders without duplicating day/filter state
- [x] 4.2 Marker/legend render tests prove planned, bucket-list, and custom places are visually understandable in the map panel state model
- [x] 4.3 Lint, test, and build all pass for the final synced map implementation

#### Manual

- [x] 4.4 On mobile widths, the active day and map mode controls remain easy to reach while scrolling through the planner page
- [x] 4.5 The map clearly distinguishes planned markers from bucket-list markers and keeps custom places understandable
- [x] 4.6 Switching between active days feels fast and visually coherent, with no obvious stale marker state
- [x] 4.7 The custom-place entry point feels discoverable and consistent with a more modern trip-planning workflow
