# Add Interactive Zoom And Pan To The Trip Map - Plan Brief

> Full plan: `context/changes/interactive-map-zoom-pan/plan.md`

## What & Why

We are upgrading the synced trip map from a static preview into a genuinely explorable surface. The goal is to let users zoom, pan, and inspect nearby context while planning without losing the current day/filter state or having to switch away from the trip page.

## Starting Point

The current planner already has one shared client shell, one active-day state, one bucket-list toggle, and one map panel. The map itself is still rendered as a static tile layout, so the remaining gap is interaction and viewport persistence rather than trip data or planner state.

## Desired End State

The inline and fullscreen maps behave like one shared viewport that the user can explore with mouse, touch, and trackpad gestures. The map remains synced to planner state, can be reset back to a marker-fit framing, and feels like a lightweight planning tool rather than a frozen screenshot.

## Key Decisions Made

| Decision | Choice | Why | Source |
| --- | --- | --- | --- |
| Map engine | Leaflet | It already provides mobile-friendly drag, wheel, and pinch interactions on tile maps. | Research |
| Viewport model | Shared viewport | Inline and fullscreen should feel like one map, not two separate cameras. | Plan |
| Gesture scope | Drag, wheel, pinch | These cover the main desktop and mobile inspection workflows without extra custom gesture code. | User |
| Renderer direction | Use a lightweight library | This is simpler and safer than hand-rolling map interactions on top of the current tiles. | User |

## Scope

**In scope:** interactive map engine, shared viewport state, reset-to-fit behavior, lazy loading, fullscreen parity, and stale legacy copy cleanup.

**Out of scope:** routing, clustering, geocoding, street view, server-side map persistence, and any new trip data model.

## Architecture / Approach

The planner shell will own the single viewport state and pass it to the map panel. The map panel will mount a lightweight interactive map engine for both inline and fullscreen views, while the existing static map math remains available for fit-to-data calculations and fallback behavior.

## Phases at a Glance

| Phase | What it delivers | Key risk |
| --- | --- | --- |
| 1. Interactive engine | Leaflet-backed map surface with drag, wheel, and pinch | Bundle size and integration details |
| 2. Shared viewport | Inline and fullscreen share one camera state | Auto-fit versus user exploration conflicts |
| 3. Polish and cleanup | Lazy load, accessibility, and stale copy removal | Regression in legacy map entry points |

**Prerequisites:** the synced planner shell from `map-sync-and-day-filter` must stay intact.
**Estimated effort:** about 1-2 implementation sessions across 3 phases.

## Open Risks & Assumptions

- Leaflet remains the simplest fit for this tile-based map; if bundle cost is too high, we may need to trim features or revisit the library choice.
- The shared viewport needs a clear rule for manual exploration versus automatic marker-fit resets so the map does not fight the user.

## Success Criteria (Summary)

- Users can pan and zoom the map inline and in fullscreen on both desktop and mobile.
- Inline and fullscreen preserve one shared viewport and still stay synced to planner state.
- The planner remains lightweight, responsive, and free of stale static-map copy.
