# Interactive map zoom and pan

## Summary

Upgrade the synced trip map from a static tile preview into an actually explorable planning surface. The user should be able to pan, zoom, and inspect nearby context in both the inline map and fullscreen map while the current day/filter state, custom places, and marker set stay in sync with the rest of the planner.

This slice intentionally keeps the data model and planner state from `map-sync-and-day-filter`. The change is about viewport interactivity and how that viewport is shared, not about changing trip data, marker semantics, or the planner workflow.

## Current State Analysis

- `src/components/trips/TripPlannerMapPanel.tsx` already owns the interactive map area inside the shared planner shell and currently renders a static tile surface through `TripMapSurface`.
- `src/lib/trip-map.ts` computes a deterministic tile grid and marker positions from a visible POI subset, which is still useful for fit-to-data logic and for any fallback rendering.
- `src/components/trips/TripMap.astro` still contains the old standalone fullscreen dialog behavior and static map copy, so there is a legacy map entry point that should not drift too far from the main experience.
- The planner shell already owns `activeDay`, `showBucketListInAllDays`, and custom-place creation, so a new map viewport state can be added there without creating a second planner store.
- Leaflet is a good fit for this slice because the official docs describe it as mobile-friendly and supporting drag panning, scroll-wheel zoom, and pinch zoom on mobile out of the box.

## Desired End State

A signed-in user visiting a trip can:

- pan and zoom the map inline and in fullscreen
- use touch pinch on mobile and trackpad/mouse wheel zoom on desktop
- inspect nearby context without losing the current day/filter state or marker selection context
- open fullscreen and continue from the same viewport instead of starting over
- reset back to the marker-fit view when they want the map to reframe the current itinerary

The result should feel like a lightweight explorable map, not a separate map product.

## What We're Not Doing

- Replacing the synced planner state or adding a second map data store
- Building routing, clustering, turn-by-turn directions, or street-level imagery
- Adding geocoding or place search to the map itself
- Introducing server-side map state persistence
- Reworking the trip planning data model again

## Phase 1: Introduce an interactive map engine

### Goal

Replace the static tile preview with a client-side interactive map surface that can pan, zoom, and render the current marker set without changing the planner state model.

### Changes Required

- New interactive map surface under `src/components/trips/`
  - **Intent**: Render the current map state through a library that already solves panning, zooming, pinch gestures, tile loading, and marker placement.
  - **Contract**: Accept the same trip center point and visible POI subset used today, plus a small viewport contract for initial center/zoom and marker-fit resets. Keep the renderer usable for both inline and fullscreen sizes.

- `src/components/trips/TripPlannerMapPanel.tsx`
  - **Intent**: Swap the static preview for the new interactive surface while preserving the current planner controls and legend.
  - **Contract**: Inline and fullscreen map views must both mount the interactive surface, and both must render the same marker set from the same planner state.

- `src/lib/trip-map.ts`
  - **Intent**: Keep deterministic fit-to-data math available even after the renderer becomes interactive.
  - **Contract**: Extend the map model only as needed for viewport bootstrap and reset behavior. Do not add a second map-state source or a second POI model.

### Success Criteria

#### Automated Verification:

- Source-contract tests prove the planner map panel now mounts the interactive map surface instead of the purely static renderer.
- Map helper tests prove viewport bootstrap and marker-fit calculations still work from the same visible POI subset.
- Library/package checks prove the interactive map dependency is wired once and not duplicated across planner entry points.

#### Manual Verification:

- The inline map can be dragged and zoomed with mouse, trackpad, and touch.
- The fullscreen map supports the same gestures and renders the same markers.
- Marker visibility stays correct while panning and zooming around the city.

---

## Phase 2: Share viewport state across inline and fullscreen

### Goal

Make inline and fullscreen behave like two views of one shared map viewport so the user can explore in one place and see the same location context when switching views.

### Changes Required

- Shared map viewport state in the planner shell
  - **Intent**: Keep the current zoom/center consistent across inline and fullscreen, and across open/close cycles.
  - **Contract**: Store a single viewport state in the shared planner shell, including an explicit manual-vs-auto mode so user navigation does not get overwritten unexpectedly.

- `src/components/trips/TripPlannerMapPanel.tsx`
  - **Intent**: Make fullscreen a continuation of the inline viewport rather than a separate map instance with its own unrelated camera.
  - **Contract**: Opening fullscreen should reuse the current viewport. Closing fullscreen should preserve the same viewport for the next open.

- Viewport reset behavior
  - **Intent**: Give the user a fast way back to the data-fit view when they want the map to reframe the current day or all-days marker set.
  - **Contract**: Provide a clear reset control that returns the shared viewport to the planner-derived fit-to-markers state.

### Critical Implementation Details

- Preserve the current planner filter state when the viewport changes. Zooming and panning should not clear the active day or bucket-list toggle.
- If the user manually moves the map, the planner should stop auto-recentering until they explicitly reset the view.
- The shared viewport must work the same for inline and fullscreen; they are different sizes, not different map states.

### Success Criteria

#### Automated Verification:

- State tests prove inline and fullscreen share a single viewport state.
- Tests prove the viewport reset returns to the current marker-fit bounds.
- Tests prove manual map movement is not overwritten by unrelated planner interactions.

#### Manual Verification:

- Panning inline and then opening fullscreen shows the same area.
- Changing day/filter state does not unexpectedly kick the user back to a different city frame.
- Resetting the view cleanly returns to the relevant marker cluster.

---

## Phase 3: Polish, accessibility, and legacy cleanup

### Goal

Close the UX and quality gaps that come with introducing a real interactive map, including touch accessibility, loading behavior, and any legacy map copy that now conflicts with the new experience.

### Changes Required

- Loading and hydration behavior
  - **Intent**: Keep first paint reasonable while loading the map engine only where the map is actually visible.
  - **Contract**: Lazy-load the interactive map code and keep fullscreen mounting deferred until opened.

- Accessibility and interaction affordances
  - **Intent**: Make the map discoverable and usable on touch and keyboard-driven devices.
  - **Contract**: Provide clear controls for zoom/reset and ensure the map container remains reachable with the planner chrome around it.

- Legacy map entry points
  - **Intent**: Prevent the old static standalone map from telling users the wrong thing about planner behavior.
  - **Contract**: Update or retire stale static-map copy in `src/components/trips/TripMap.astro` and related tests so they do not contradict the interactive planner map.

### Success Criteria

#### Automated Verification:

- Lint, test, and build pass with the new interactive map implementation.
- Tests prove the map code is still lazy-loaded where intended.
- Source-contract tests catch stale legacy map copy if it reappears.

#### Manual Verification:

- The map remains usable on mobile widths with touch pinch and drag.
- The map feels responsive in fullscreen and does not introduce obvious jank.
- The old static-map wording no longer contradicts the new interactive behavior.

## Testing Strategy

### Unit Tests:

- Viewport bootstrap helpers produce the expected center/zoom for a given visible POI set.
- Reset logic returns to the same fit-to-data viewport after manual exploration.
- Shared viewport state updates without losing planner filter state.

### Integration Tests:

- The trip page mounts one shared planner shell and both map views read the same viewport state.
- Switching between inline and fullscreen preserves camera state.
- Day/filter changes update visible markers without breaking the map interaction state.

### Manual Testing Steps:

1. Open a trip and drag the map around inline.
2. Zoom in to inspect nearby streets and points of interest.
3. Open fullscreen and confirm the same viewport is preserved.
4. Change active day and confirm the selected markers update without losing the ability to pan or zoom.
5. Reset the view and confirm the map snaps back to the relevant marker-fit framing.

## Performance Considerations

- Keep the map engine lazy so the initial planner hydrate path does not pay for a heavy map bundle unless the map is visible.
- Reuse the shared viewport state instead of recomputing a new interactive map instance for every planner interaction.
- Avoid loading unnecessary map plugins; prefer the smallest Leaflet feature set that satisfies drag, wheel, and pinch.

## Migration Notes

- The current static tile renderer can remain as the basis for marker-fit math and as a fallback if needed during rollout, but the planner experience should point users to the interactive surface.

## References

- Roadmap item: `context/foundation/roadmap.md`
- Current planner shell: `src/components/trips/TripPlanningShell.tsx`
- Current map panel: `src/components/trips/TripPlannerMapPanel.tsx`
- Legacy trip map: `src/components/trips/TripMap.astro`
- Static map math: `src/lib/trip-map.ts`
- Leaflet docs: https://leafletjs.com/

## Progress

> Convention: `- [ ]` pending, `- [x]` done. Append ` - <commit sha>` when a step lands. Do not rename step titles.

### Phase 1: Introduce an interactive map engine

#### Automated

- [x] 1.1 Source-contract tests prove the planner map panel now mounts the interactive map surface instead of the purely static renderer
- [x] 1.2 Map helper tests prove viewport bootstrap and marker-fit calculations still work from the same visible POI subset
- [x] 1.3 Library/package checks prove the interactive map dependency is wired once and not duplicated across planner entry points

#### Manual

- [ ] 1.4 The inline map can be dragged and zoomed with mouse, trackpad, and touch
- [ ] 1.5 The fullscreen map supports the same gestures and renders the same markers
- [ ] 1.6 Marker visibility stays correct while panning and zooming around the city

### Phase 2: Share viewport state across inline and fullscreen

#### Automated

- [x] 2.1 State tests prove inline and fullscreen share a single viewport state
- [x] 2.2 Tests prove the viewport reset returns to the current marker-fit bounds
- [x] 2.3 Tests prove manual map movement is not overwritten by unrelated planner interactions

#### Manual

- [ ] 2.4 Panning inline and then opening fullscreen shows the same area
- [ ] 2.5 Changing day/filter state does not unexpectedly kick the user back to a different city frame
- [ ] 2.6 Resetting the view cleanly returns the map to the relevant marker cluster

### Phase 3: Polish, accessibility, and legacy cleanup

#### Automated

- [x] 3.1 Lint, test, and build pass with the new interactive map implementation
- [x] 3.2 Tests prove the map code is still lazy-loaded where intended
- [x] 3.3 Source-contract tests catch stale legacy map copy if it reappears

#### Manual

- [x] 3.4 The map remains usable on mobile widths with touch pinch and drag
- [x] 3.5 The map feels responsive in fullscreen and does not introduce obvious jank
- [x] 3.6 The old static-map wording no longer contradicts the new interactive behavior
