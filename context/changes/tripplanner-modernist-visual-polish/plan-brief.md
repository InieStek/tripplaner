# TripPlanner Modernist Visual Polish — Plan Brief

> Full plan: `context/changes/tripplanner-modernist-visual-polish/plan.md`

## What & Why

TripPlanner will become a dark editorial planning instrument rather than a conventional glassy SaaS workspace. The change turns the trip-start flow and planner into a cinematic, modernist experience while keeping the product's existing trip data, auth, guest mode, and planning logic intact.

## Starting Point

The application already has a shared React planner shell, schedule/discovery/map components, a public local demo, Leaflet with shared inline/fullscreen viewport state, and dark visual primitives. Its current desktop grid is evenly split, POI cards are compact/horizontal, map tiles and controls are not strict dark mode, and there is no DnD interaction.

## Desired End State

Users can open a deterministic eight-day November NYC demo from the trip-start page and explore a planner with The Capital Hotel as display-only stay context, MoMA, and Central Park. Its authenticated save preserves the fixture city/dates through validated guest-envelope metadata without persisting hotel data. Desktop uses a 38/62 timeline-to-right-surface composition; mobile keeps focused Plan/Discover/Map modes. Cards are 60/40 media/content artifacts, POIs move through existing planning states with accessible DnD, and a dark Leaflet map has bespoke controls and markers.

## Key Decisions Made

| Decision | Choice | Why |
| --- | --- | --- |
| DnD scope | Suggested pool is source-only; bucket/day destinations, no reordering | Supports direct planning without a new ordering data model or API transition to `suggested`. |
| Mobile drag | Dedicated handle | Prevents scroll and card-control conflicts while retaining keyboard access. |
| Typography | Serif for city/day identity; sans for UI | Creates editorial character without slowing dense planning work. |
| Desktop layout | Timeline 38%; Discover over sticky map | Keeps itinerary primary and map context continuously useful. |
| Demo | Explicit November NYC fixture with validated save metadata | Makes the review scenario repeatable and preserves its city/dates without adding hotel data to trips. |
| Map failure | Dark unavailable state with point context | Enforces strict dark mode without hiding the plan. |
| Map behavior | Shared selected marker with hover/focus desktop and tap mobile | Preserves premium marker detail when moving between inline and fullscreen maps. |
| Verification | Vitest plus manual fixture smoke | Protects behavior without introducing a browser-test stack. |

## Scope

**In scope:** route-scoped typography/tokens/grain, trip-start demo CTA, planner composition, cards, DnD, Leaflet skin/controls/markers, responsive/motion polish, fixture-based tests and manual verification.

**Out of scope:** auth/dashboard/landing redesign, ordering migration, new providers, light map fallback, routing, database changes, browser E2E or screenshot-diff infrastructure.

## Architecture / Approach

`TripPlanningShell` stays the single state/mutation owner. A DnD adapter maps semantic drops back to its existing bucket/day actions, preserving optimistic and guest behavior. Cards and panels receive presentation changes without data-contract changes. Leaflet stays in place with dark-only tiles and custom controls; the shared viewport remains untouched.

## Phases at a Glance

| Phase | What it delivers | Key risk |
| --- | --- | --- |
| 1. Editorial foundation + fixture | Scoped visual system and November NYC demo | Styling leaks into non-planner routes |
| 2. Workspace + cards | 38/62 layout, day rails, 60/40 cards | Planner controls regress during layout work |
| 3. Accessible DnD | Direct manipulation across planner destinations | Drag bypasses existing mutation rules |
| 4. Cinematic dark map | Dark tiles, custom controls, pill markers | Tile failure or marker safety regresses |
| 5. Motion + verification | Final responsive polish and fixture smoke guide | Visual changes hide functional regressions |

**Prerequisites:** The current planner, guest-demo, and Leaflet behavior must remain intact. `@dnd-kit/react` is added during implementation.

**Estimated effort:** ~3–5 focused implementation sessions across five phases.

## Open Risks & Assumptions

- Font families are assumed available through the existing Tailwind font roles, as specified.
- Dark tile providers can fail; the dark unavailable state is intentional, not a visual defect.
- DnD must preserve the current accessible action controls as an alternative path.

## Success Criteria (Summary)

- The November NYC fixture shows an unmistakably editorial, high-contrast planner at desktop and mobile widths.
- POIs can move by mouse, touch, or keyboard through supported planning states without changing persisted-data rules.
- The dark map stays synchronized, accessible, and comprehensible even when tiles fail; lint, tests, and production build pass.
