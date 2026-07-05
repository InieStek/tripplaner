# Timeline state drives map markers and day filtering - Plan Brief

> Full plan: `context/changes/map-sync-and-day-filter/plan.md`

## What & Why

We are turning the current read-only trip map into a synced planner surface with minimal custom-place support. The goal is to let the tourist switch between one-day and all-days map context from the same page state that already drives the timeline, and add pinned places without leaving the planning flow.

## Starting Point

Today the planner and the map are split: `TripPlannerWorkspace` owns interactive POI state on the client, while `TripMap.astro` still renders a server-built preview from the full POI list. The existing tile renderer is reusable, but moving more of the page into one shared shell means we need explicit performance guardrails around hydration, selectors, and fullscreen behavior.

## Desired End State

When this plan is done, the trip page will have one shared client state for planner and map. A user will be able to set an active day from the timeline or the map controls, see planned points for that day only, switch to `Show all days`, optionally mix in bucket-list points there, add a custom place through a `search + pin` flow, and get the same behavior in fullscreen and mobile layouts.

## Key Decisions Made

| Decision | Choice | Why | Source |
| --- | --- | --- | --- |
| Active day model | One global active day for the whole page | Keeps the timeline and map aligned without duplicate state. | Plan |
| Day control ownership | Timeline and map controls can both set active day | Gives flexibility without sacrificing one shared source of truth. | Plan |
| Map point scope | Planned points by day, plus optional bucket-list points in all-days mode | Improves clarity for day planning while preserving broader trip context when requested. | Plan |
| Map architecture | One shared React island for planner and map sync | Minimizes state drift and avoids a brittle event bridge between Astro and React. | Plan |
| Map modernization | Reuse current static tile model with richer transitions and refit behavior | Delivers a more modern feel without widening scope into a new map engine. | Plan |
| Fullscreen behavior | Fullscreen inherits the same filters as inline map | Prevents split-brain map state. | Plan |
| Custom places | `Search + pin` near map, persisted into `trip_pois` | Lets users add their own must-see places without creating a second planning system. | Plan |
| Performance strategy | Shared shell stays, but fullscreen is lazy and map selectors must stay narrow | Expands behavior without paying avoidable hydration or rerender cost. | Plan |

## Scope

**In scope:**
- shared client state for planner + map
- active day filter plus `Show all days`
- optional bucket-list visibility in all-days mode
- minimal custom places with `name + coordinates + optional day`
- synced fullscreen map behavior
- compact sticky mobile controls and marker/legend polish

**Out of scope:**
- new map library or pan/zoom engine
- route drawing or optimization
- remove-only workflows beyond existing `S-02` transitions
- rich custom-place metadata, freeform notes, or a separate custom-poi subsystem

## Architecture / Approach

The trip page becomes one shared React shell mounted from the existing server payload. The shell owns canonical POIs, active day, map filter toggles, and the custom-place create flow. The timeline and the map become sibling views over that same state. The map keeps using the existing tile-and-marker renderer, but its visible marker set and viewport will now be recomputed client-side from the filtered POI subset. Custom places should reuse the persisted `trip_pois` workflow with one lightweight create endpoint rather than introducing a new planner model.

## Phases at a Glance

| Phase | What it delivers | Key risk |
| --- | --- | --- |
| 1. Shared planner and map state | One client shell for planner, active day, map filters, and performance-safe composition | State lifting can regress the stable `S-02` planner loop if done carelessly |
| 2. Synced markers and day filtering | Reactive map markers, all-days mode, bucket toggle, fullscreen parity | Map clarity can degrade if point filtering and viewport rules are too loose |
| 3. Custom places | Minimal `search + pin` flow that persists a user-created place into the same trip planning model | Scope can sprawl into a second POI system if the contract is not kept narrow |
| 4. Modern map polish | Sticky mobile controls, marker distinction, empty states, final verification | UX polish can sprawl into broader map-system work |

**Prerequisites:** `S-02` planner workspace must stay as the canonical POI state source.
**Estimated effort:** ~3-4 sessions across 4 phases

## Open Risks & Assumptions

- The current static tile renderer is assumed to be sufficient for `S-03` if marker updates and viewport refits feel fast enough on mobile.
- Bucket-list markers in all-days mode must stay visually subordinate to planned markers, or map readability will degrade.
- Moving the map into the shared client shell must not reintroduce full-page planner refetches or duplicate state stores.
- Custom places are assumed to fit into the current `trip_pois` model with only a lightweight distinction between provider-backed and user-created records.
- If the slice grows too much, we should cut polish before cutting the shared state model or custom-place persistence.

## Success Criteria (Summary)

- A user can switch active day from the timeline or map controls and immediately see matching markers.
- `Show all days` and the bucket-list map toggle behave predictably without reloads or fullscreen drift.
- A custom place added through `search + pin` behaves like the rest of planner state and appears on the map immediately.
- The synced map remains easy to use on mobile and still passes lint, test, and build.
