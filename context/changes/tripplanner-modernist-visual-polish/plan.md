# TripPlanner Modernist Visual Polish Implementation Plan

## Overview

Transform the trip-start and planner workspace into a dark editorial travel tool: high-contrast serif/sans typography, textured depth, asymmetric planner composition, 60/40 POI cards, accessible drag-and-drop, and a cinematic dark Leaflet map. Reuse the current trip state, mutations, guest mode, and shared map viewport rather than creating a parallel planner.

## Current State Analysis

The planner already has a dark visual base and clear React boundaries: `TripPlanningShell` owns canonical POI state, optimistic mutations, active day, mobile mode, and viewport; child panels render schedule, discovery, and map surfaces. The current desktop layout is a three-column grid, POI cards are horizontal, and Leaflet uses bright/Voyager tiles plus its default zoom UI. A public NYC demo exists, but it does not provide the requested deterministic November scenario.

## Desired End State

`/trips/new` offers a public “November NYC demo” using The Capital Hotel as display-only stay context plus MoMA and Central Park for the eight-day period 11–18 November 2026. The demo and persisted workspace share a deliberately editorial planner: timeline at 38% desktop width, Discover above a sticky dark map, responsive mobile Plan/Discover/Map modes, and accessible DnD from the source-only suggestion pool or bucket/day cards into bucket-list and concrete day destinations.

Cards use a fixed 60/40 media/content rhythm with real imagery when available and procedural CSS mesh plus Lucide fallback otherwise. The map remains Leaflet-backed and viewport-synchronized, but uses dark-only tiles, custom glass zoom controls, and custom pill markers. Loading uses geometry-matched skeletons; reduced-motion users receive the same functionality without decorative motion.

### Key Discoveries:

- `src/components/trips/TripPlanningShell.tsx:738` owns the current responsive three-column composition and existing POI transition callbacks, making it the only DnD orchestration boundary.
- `src/components/trips/TripPlannerPoiCard.tsx:83` already owns POI actions and Accordion details; preserve those contracts while changing its visual hierarchy.
- `src/components/trips/TripInteractiveMapSurface.tsx:82` already creates Leaflet `divIcon` HTML markers and shares viewport state with inline/fullscreen mounts; restyle it instead of replacing Leaflet.
- `src/styles/global.css:141` contains the reusable `bg-cosmic`, panel, and card utilities; scope the new film-grain and editorial tokens to trip-start/planner wrappers only.
- `src/components/trips/TripStartForm.tsx:1` and `src/pages/trips/new.astro:1` are the start-flow surfaces; `src/lib/guest-trip-state.ts` is the existing local demo-state boundary.

## What We're NOT Doing

- No reordering within a day or bucket-list, and no persistence schema/ordering migration.
- No redesign of auth, dashboard, landing page, or global application chrome.
- No new POI provider, photo provider, routing, route optimization, or map-engine replacement.
- No light-tile fallback when dark map providers are unavailable.
- No automated screenshot-diff or new browser-test runner in this change.

## Implementation Approach

Keep the shell as the state boundary. Introduce DnD adapters that translate a source/target into the shell's existing bucket, assignment, and removal-independent mutation callbacks; the APIs and guest/persisted branching remain unchanged. Add `@dnd-kit/react` for sensor handling, keyboard support, a dedicated drag handle, and a `DragOverlay`; do not make entire interactive cards draggable.

Use CSS variables/utilities for the editorial layer and a route-level wrapper for grain so auth/dashboard are untouched. Rebuild POI card presentation around a shared media/content contract. Restrict Leaflet changes to tile policy, custom controls, marker HTML/CSS, and dark failure presentation while retaining escaped marker data, viewport callbacks, and lazy loading.

## Critical Implementation Details

DnD must never invent state transitions: drops only call the same shell actions as existing buttons, with the same optimistic rollback and guest-mode behavior. A handle has `touch-action: none`; the rest of each card stays scrollable/clickable. For a no-reorder scope, drop targets must resolve to bucket or a concrete day, never an insertion index.

`TripInteractiveMapSurface` interpolates POI data into marker HTML. Preserve `escapeHtml`, marker kind semantics, and tooltip/accessibility behavior when replacing the visual markup. If all dark tile providers fail, retain the dark map shell and render an explicit unavailable state with the existing visible-point context rather than falling back to light OSM tiles.

## Phase 1: Editorial Foundation and November NYC Fixture

### Overview

Establish route-scoped editorial tokens and a stable demo scenario before modifying planner geometry.

### Changes Required:

#### 1. Scoped visual system

**Files**: `src/styles/global.css`, `src/pages/trips/new.astro`, `src/pages/trips/[tripId].astro`

**Intent**: Introduce serif/sans roles, cinematic dark surfaces, fine grain, colored interaction glows, thin scrollbars, and reduced-motion rules without restyling non-planner routes.

**Contract**: Add reusable utilities/tokens for the modernist trip experience. A dedicated trip wrapper owns the `pointer-events-none` grain overlay; heading/city/day roles use `font-serif`, while controls and metadata use `font-sans`.

#### 2. Deterministic November NYC demo

**Files**: `src/lib/guest-trip-state.ts`, `src/lib/guest-trip-import.ts`, `src/pages/api/trips/import-demo.ts`, `src/pages/trips/new.astro`, `src/pages/trips/trip-page-shell.test.ts`, `src/pages/trips/new-trip-save-flow.test.ts`, `src/lib/guest-trip-state.test.ts`, `src/lib/guest-trip-import.test.ts`, `src/pages/api/trips/trip-import-route.test.ts`

**Intent**: Let a reviewer enter a public local demo with known dates, accommodation context, MoMA, and Central Park.

**Contract**: Add a named fixture builder alongside the existing guest-demo builder. It produces a local, non-persisted eight-day NYC trip for 2026-11-11 through 2026-11-18 and is selected through an explicit start-page CTA; ordinary city/date planning remains unchanged. Extend the versioned guest envelope and import normalization with validated trip identity/date metadata so an authenticated save imports this fixture's city and dates rather than reconstructing the default demo. The Capital Hotel is display-only fixture metadata rendered on the start/demo surface; it is excluded from the persisted trip contract.

### Success Criteria:

#### Automated Verification:

- Tests prove the fixture contains the agreed dates, NYC, display-only The Capital Hotel context, MoMA, and Central Park.
- Tests prove envelope normalization and the import route preserve fixture city/date metadata while excluding stay context.
- Tests prove trip-start routes render the scoped editorial wrapper and fixture CTA without changing the standard plan flow.
- `npm run lint`, `npm run test`, and `npm run build` pass.

#### Manual Verification:

- The new CTA opens the November NYC guest planner without authentication or backend writes.
- Planner/start screens show serif hierarchy, subtle grain, and dark surfaces while dashboard/auth retain their existing appearance.

---

## Phase 2: Asymmetric Workspace and 60/40 POI Cards

### Overview

Recompose the existing panels into the approved desktop hierarchy and establish the reusable visual grammar for days, discovery, cards, empty states, and skeletons.

### Changes Required:

#### 1. Desktop and mobile panel composition

**Files**: `src/components/trips/TripPlanningShell.tsx`, `src/components/trips/SchedulePanel.tsx`, `src/components/trips/MobilePlannerNav.tsx`

**Intent**: Make the timeline the 38% planning rail and place Discover above the sticky map in the remaining desktop surface, while keeping mobile Plan/Discover/Map modes.

**Contract**: Preserve existing panel props, active-day state, map viewport, and compact breakpoint ownership. Desktop uses the asymmetric 38/62 layout; mobile continues to render one intentional mode at a time and does not expose the desktop three-panel grid.

#### 2. Editorial day rails and empty/loading states

**Files**: `src/components/trips/TripPlannerDaySection.tsx`, `src/components/trips/SchedulePanel.tsx`

**Intent**: Turn day sections into tactile timeline artifacts with sticky translucent headers, offset day numerals/badges, and premium empty drop zones.

**Contract**: Day header remains associated with its day and does not hide controls. Empty days use the approved dashed dark drop-zone geometry; pending schedule content uses pulse skeletons matching final geometry, never circular spinners.

#### 3. 60/40 POI card and procedural media

**Files**: `src/components/trips/TripPlannerPoiCard.tsx`, `src/components/trips/TripPoiThumbnail.tsx`, `src/components/trips/DiscoverPanel.tsx`

**Intent**: Replace compact horizontal POI cards with vertical cards: 60% media and 40% content, retaining actions and the Accordion for secondary description.

**Contract**: The media region shows a supplied image when available; otherwise it renders category-driven CSS mesh gradients and a centered Lucide icon. The content keeps existing action callbacks, picker integration, error/pending states, and exclusive Accordion behavior; summaries default to two lines.

### Success Criteria:

#### Automated Verification:

- Component tests cover 60/40 media fallback, two-line summary/Accordion contract, and skeleton/no-spinner pending states.
- Source-contract tests cover asymmetric desktop composition, mobile mode boundaries, sticky day headers, and the dark empty drop-zone contract.
- `npm run lint`, `npm run test`, and `npm run build` pass.

#### Manual Verification:

- At desktop width, timeline occupies roughly 38%; Discover sits above a useful sticky map without horizontal overflow.
- At phone width, Plan, Discover, and Map remain individually usable, with safe-area padding above the mobile nav.
- Several POIs across multiple days remain easy to scan and card actions remain usable.

---

## Phase 3: Accessible Drag-and-Drop Planning

### Overview

Add the approved direct-manipulation flow on top of current POI mutations, with no ordering model or backend-contract change.

### Changes Required:

#### 1. DnD dependency and planner adapter

**Files**: `package.json`, `src/components/trips/TripPlanningShell.tsx`, new `src/components/trips/trip-planner-dnd.ts`

**Intent**: Centralize DnD source/target interpretation so visual components never duplicate business transitions.

**Contract**: Add `@dnd-kit/react`. The adapter accepts POI identity and a semantic destination (`bucket` or `dayId`), validates supported source contexts, and delegates to the shell's existing `moveToBucketList`/assignment paths. The suggestion pool is source-only: it never accepts a drop and no `suggested` API transition is introduced. No destination represents a sort index or deletion.

#### 2. Draggable cards and droppable destinations

**Files**: `src/components/trips/TripPlannerPoiCard.tsx`, `src/components/trips/DiscoverPanel.tsx`, `src/components/trips/TripPlannerDaySection.tsx`, `src/components/trips/SchedulePanel.tsx`

**Intent**: Expose visible drag handles and clear drop zones in discovery, bucket-list, and day rails without breaking buttons, Accordion triggers, or scrolling.

**Contract**: Attach DnD listeners only to the handle. Bucket/day zones announce eligible drops; unsupported drops leave source state unchanged. Keyboard drag and touch drag are supported, and existing buttons/pickers remain equivalent alternatives.

#### 3. Drag feedback and failure recovery

**Files**: `src/components/trips/TripPlanningShell.tsx`, `src/styles/global.css`, component tests for planner transitions

**Intent**: Give drag an unmistakable premium state while preserving optimistic update/error behavior.

**Contract**: `DragOverlay` uses a slightly rotated card with a deep colored shadow. Reduced-motion removes nonessential movement. Failed persisted transitions roll back exactly as button-driven mutations do; guest drops remain local.

### Success Criteria:

#### Automated Verification:

- Tests map suggestion/bucket/planned sources to the existing bucket/day transitions and reject suggested-pool, unsupported, and reorder destinations.
- Tests cover guest and persisted mutation routing, failure rollback, keyboard activation, and visible drag-handle contracts.
- `npm run lint`, `npm run test`, and `npm run build` pass.

#### Manual Verification:

- Mouse, touch, and keyboard users can move eligible POIs from discovery/bucket to a day and between days.
- Scrolling, Accordion details, picker controls, and map gestures remain usable during normal interaction.
- Dropping on an invalid target leaves the plan unchanged and does not show a false success.

---

## Phase 4: Cinematic Dark Map

### Overview

Polish the existing Leaflet map into a dark-only planning instrument while retaining its shared inline/fullscreen viewport model and error resilience.

### Changes Required:

#### 1. Dark tile policy and loading/failure state

**Files**: `src/components/trips/TripInteractiveMapSurface.tsx`, `src/components/trips/TripPlannerMapPanel.tsx`

**Intent**: Enforce dark tiles and prevent a light fallback from breaking the art direction.

**Contract**: Prefer Carto Dark Matter and allow only compatible dark fallback providers. Preserve tile error chaining and the existing point context; when all providers fail, show a dark unavailable map state rather than any light tile source. Use map-shaped pulse placeholders while Leaflet initializes.

#### 2. Custom controls and marker language

**Files**: `src/components/trips/TripInteractiveMapSurface.tsx`, `src/styles/global.css`

**Intent**: Replace Leaflet defaults with floating glass controls and visual markers that fit the planner.

**Contract**: `TripPlannerMapPanel` owns a `selectedMarkerId` and selection callback shared by its inline and fullscreen surfaces. Initialize Leaflet with default zoom controls disabled. Add accessible custom zoom-in, zoom-out, and existing reset/recenter controls that call the current map instance. Keep `escapeHtml`, marker kind semantics, anchors, and tooltip support; render focusable dark pill markers with a glowing dot, expanding label on desktop hover/focus and mobile tap selection. Reapply selected visual state whenever Leaflet rebuilds marker layers.

#### 3. Map contract-test synchronization

**Files**: `src/components/trips/tripplanner-phase4.test.ts`, `src/components/trips/TripPlanningShell.test.tsx`, focused map tests as needed

**Intent**: Update the existing source contracts in the same phase that replaces provider and control strings, so Phase 4 can pass its own verification gate.

**Contract**: Replace assertions for Voyager/OSM/HOT and Leaflet defaults with the approved dark-only tile, disabled-default-control, custom-control, marker-safety, and shared-selected-marker contracts. Do not defer these changes to Phase 5.

### Success Criteria:

#### Automated Verification:

- Tests assert default Leaflet zoom controls are disabled, dark-only tile policy is used, and custom controls call the map zoom/reset contract.
- Tests assert marker output retains escaping and kind semantics while exposing pill/glow/selected-state hooks, and that inline/fullscreen mounts receive the same selected marker contract.
- `npm run lint`, `npm run test`, and `npm run build` pass.

#### Manual Verification:

- Inline and fullscreen maps preserve the same viewport, marker filter, and selected-marker behavior.
- Zoom/recenter controls work by keyboard, mouse, and touch.
- A simulated tile failure remains dark and communicates unavailable map context without erasing visible trip points.

---

## Phase 5: Motion, Responsive Polish, and Fixture Verification

### Overview

Complete cross-component motion and responsive edge cases, then verify the end-to-end visual scenario on desktop and mobile.

### Changes Required:

#### 1. Motion and overflow consistency

**Files**: `src/styles/global.css`, `src/components/trips/DiscoverPanel.tsx`, `src/components/trips/TripPlanningShell.tsx`, `src/components/trips/TripPlannerMapPanel.tsx`

**Intent**: Apply consistent intentional motion and clean scrolling without hiding functionality.

**Contract**: Add short entrance/hover/focus transitions only where they convey hierarchy or state; honor `prefers-reduced-motion`. Horizontal discovery scrolling keeps usable controls while scrollbars are hidden or ultra-thin. Do not add parallax or motion that competes with planning.

#### 2. Fixture-driven regression coverage and manual smoke guide

**Files**: `src/components/trips/tripplanner-phase6.test.ts`, focused fixture/motion component tests as needed, `context/changes/tripplanner-modernist-visual-polish/verification.md`

**Intent**: Make the November NYC scenario the repeatable verification surface for visual contracts and manual review.

**Contract**: Update only fixture and final motion/overflow source contracts introduced in this phase. Record desktop and mobile smoke steps for start CTA, fixture data, POI fallback, DnD, map controls/markers, tile failure, and reduced motion. Do not introduce browser automation or screenshot diffs.

### Success Criteria:

#### Automated Verification:

- All updated Vitest suites pass with the November NYC fixture.
- `npm run lint`, `npm run test`, and `npm run build` pass.

#### Manual Verification:

- Test the fixture at desktop and phone widths: start it, inspect MoMA/Central Park cards, move points by DnD, switch mobile modes, and operate the map.
- Verify reduced-motion behavior and no page-level horizontal overflow.
- Verify uncommitted change scope is reviewed as one completed task before commits are grouped logically.

## Testing Strategy

### Unit Tests:

- Fixture dates/POIs/accommodation context and non-persisted guest behavior.
- Category image versus procedural mesh rendering, Accordion summary limit, day empty/skeleton states, and reduced-motion styling hooks.
- DnD semantic destination mapping, invalid drops, keyboard/handle contracts, guest routing, and persisted rollback.
- Dark tile provider policy, custom map controls, safe HTML markers, and hover/tap marker state.

### Integration Tests:

- `TripPlanningShell` remains the single owner of DnD actions, planner state, mobile mode, and shared map viewport.
- A fixture POI moved through DnD produces the same planned/bucket state as existing controls.
- Inline/fullscreen map surfaces keep the same visible points and viewport after visual changes.

### Manual Testing Steps:

1. Open the November NYC demo from `/trips/new`; confirm dates, The Capital Hotel context, MoMA, and Central Park.
2. At desktop width, inspect the 38/62 layout, sticky day headers, card fallback art, accordion, empty day, and map.
3. Move POIs through every supported DnD route with mouse and keyboard; repeat at phone width with the drag handle.
4. Switch Plan/Discover/Map mobile modes, select a marker by tap, zoom/recenter, and inspect fullscreen continuity.
5. Enable reduced motion and simulate dark tile failure; verify no light fallback, unexpected animation, or page overflow.

## Performance Considerations

Keep Leaflet lazy loading and current shared viewport behavior. Avoid moving map ownership into DnD components or mounting duplicate map instances. Mesh art is CSS/Lucide only; no additional network image provider. The DnD overlay renders one visual clone, not a second planner list.

## Migration Notes

No database migration is required. `@dnd-kit/react` is the only new dependency. Existing public demo behavior stays available; the November NYC fixture is an additional explicit entry point. Its versioned guest-envelope metadata is validated by the existing import path so the authenticated save creates the fixture's city/date trip; display-only stay context is not persisted.

## References

- Previous visual baseline: `context/changes/tripplanner-product-redesign-v2/plan.md`
- Previous map interaction plan: `context/changes/interactive-map-zoom-pan/plan.md`
- Current planner shell: `src/components/trips/TripPlanningShell.tsx:738`
- Current card: `src/components/trips/TripPlannerPoiCard.tsx:83`
- Current map: `src/components/trips/TripInteractiveMapSurface.tsx:82`
- DnD accessibility: https://docs.dndkit.com/guides/accessibility
- Leaflet map API: https://leafletjs.com/reference

## Progress

> Convention: `- [ ]` pending, `- [x]` done. Append ` — <commit sha>` when a step lands. Do not rename step titles.

### Phase 1: Editorial Foundation and November NYC Fixture

#### Automated

- [x] 1.1 Add scoped editorial tokens, grain, typography roles, and reduced-motion utilities
- [x] 1.2 Add the deterministic November NYC guest fixture and entry CTA
- [x] 1.3 Cover fixture city, dates, display-only stay context, MoMA, and Central Park
- [x] 1.4 Cover envelope/import preservation of fixture city/date metadata and exclusion of stay context
- [x] 1.5 Cover editorial wrapper and fixture CTA without regression to the standard plan flow
- [x] 1.6 Pass lint, test, and build for editorial foundation and fixture changes

#### Manual

- [x] 1.7 Verify the new CTA opens the local NYC demo without authentication or backend writes
- [x] 1.8 Verify editorial styling is scoped to trip-start/planner routes and auth/dashboard are unchanged

### Phase 2: Asymmetric Workspace and 60/40 POI Cards

#### Automated

- [x] 2.1 Implement the 38/62 desktop composition and preserved mobile mode boundaries
- [x] 2.2 Implement editorial day rails, empty zones, and skeleton states
- [x] 2.3 Implement 60/40 cards with mesh fallback and update visual contracts
- [x] 2.4 Cover media fallback, two-line summary/Accordion, and no-spinner pending contracts
- [x] 2.5 Cover asymmetric layout, mobile boundaries, sticky headers, and empty drop-zone contracts
- [x] 2.6 Pass lint, test, and build for the workspace/card changes

#### Manual

- [x] 2.7 Verify the 38/62 desktop composition, sticky map, and absence of horizontal overflow
- [x] 2.8 Verify Plan, Discover, and Map modes at phone width with safe-area padding
- [x] 2.9 Verify multi-day card scanability and all existing card actions

### Phase 3: Accessible Drag-and-Drop Planning

#### Automated

- [x] 3.1 Add DnD dependency and semantic source/destination adapter
- [x] 3.2 Wire handles, droppable zones, keyboard/touch sensors, and drag overlay
- [x] 3.3 Cover supported transition routing and rejected reorder/invalid destinations
- [x] 3.4 Cover guest and persisted mutation routing with failure rollback
- [x] 3.5 Cover keyboard activation and visible drag-handle accessibility contracts
- [x] 3.6 Pass lint, test, and build for DnD

#### Manual

- [x] 3.7 Verify mouse, touch, and keyboard movement across all supported destinations
- [x] 3.8 Verify scrolling, Accordion details, picker controls, and map gestures remain usable
- [x] 3.9 Verify invalid drops leave the plan unchanged without false success

### Phase 4: Cinematic Dark Map

#### Automated

- [x] 4.1 Enforce dark-only tiles and dark loading/unavailable map states
- [x] 4.2 Replace Leaflet zoom controls and marker presentation with accessible custom contracts
- [x] 4.3 Synchronize existing map source contracts with dark tile and custom control behavior
- [x] 4.4 Cover disabled default controls, dark tile policy, and custom zoom/reset calls
- [x] 4.5 Cover marker escaping, kind semantics, and pill/glow/selected-state hooks
- [x] 4.6 Pass lint, test, and build for map changes

#### Manual

- [x] 4.7 Verify inline/fullscreen viewport, marker filter, and selected-marker continuity
- [x] 4.8 Verify zoom/recenter controls with keyboard, mouse, and touch
- [x] 4.9 Verify simulated tile failure remains dark and retains visible-point context

### Phase 5: Motion, Responsive Polish, and Fixture Verification

#### Automated

- [x] 5.1 Apply final motion/overflow rules and update stale source contracts
- [x] 5.2 Write the fixture-driven manual verification guide
- [x] 5.3 Pass all updated Vitest suites with the November NYC fixture
- [x] 5.4 Pass final lint, test, and build

#### Manual

- [x] 5.5 Verify the fixture workflow at desktop and phone widths, including cards, DnD, modes, and map
- [x] 5.6 Verify reduced-motion behavior and absence of page-level horizontal overflow
- [x] 5.7 Verify the completed task is reviewed before logical commits are grouped
