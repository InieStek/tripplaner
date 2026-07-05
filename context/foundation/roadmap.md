---
project: "TripPlanner"
version: 1
status: active
created: 2026-06-24
updated: 2026-06-25
prd_version: 1
main_goal: speed
top_blocker: time
---

# Roadmap: TripPlanner

## Vision recap

TripPlanner should let a tourist move from destination and date inputs to a usable trip plan without bouncing between maps, notes, and attraction lists. The first sequence should favor shipping the core planning loop quickly over broader coverage, richer editing, or automation polish.

## North star

The north star (the smallest end-to-end flow that proves the product's value) is: a tourist enters a city and date range, receives a suggested attraction pool for that trip, picks places, assigns them to days, and immediately sees those choices reflected in both the itinerary and the map.

This roadmap uses your chosen north star with a `speed` bias, so it sequences one curated-city implementation path before broader destination coverage, and assumes the current persisted planner flow stays auth-first while lower-friction demo entry points continue to carry first-time activation.

## At a glance

| Roadmap ID | Change ID | Outcome | Prerequisites | PRD refs | Status |
| --- | --- | --- | --- | --- | --- |
| F-01 | seed-city-catalog-and-trip-schema | Establish the smallest shared data contract for a curated city catalog plus trip/day/item persistence. | none | FR-002, FR-003, FR-004, US-01 | ready |
| S-01 | city-input-to-poi-pool | Tourist can enter a city and dates and receive a suggested pool of attractions for that trip. | F-01 | FR-002, FR-003, US-01 | proposed |
| S-02 | bucket-list-and-day-assignment | Tourist can move attractions from the suggested pool into a bucket-list and assign them to specific days in the timeline. | S-01 | FR-004, FR-007, US-01 | proposed |
| S-03 | map-sync-and-day-filter | Tourist can see planned points as map markers and filter them by the currently selected day. | S-02 | FR-008, FR-009, US-01 | proposed |
| S-04 | remove-planned-points | Tourist can remove planned attractions and keep timeline and map state consistent. | S-03 | FR-006, FR-007, FR-008 | proposed |
| S-05 | save-trip-auth-gate | Tourist can save a trip behind Magic Link or Google auth with per-user ownership rules. | S-04 | FR-001, FR-004, Access Control | proposed |

## Baseline

- Frontend: present. Astro 6, React islands, Tailwind UI, and route surfaces already exist.
- Backend/API: partial. Auth APIs exist, and the first trip-planning routes now cover city search, trip creation, and retry for suggested POI fetches.
- Data: partial. Supabase is connected, and the first trip domain schema plus trip/day/POI persistence flow exist. Coverage still depends on live provider-backed city and attraction data rather than a curated local catalog.
- Auth: present. Supabase Magic Link, Google OAuth, and route protection are already wired.
- Deploy / infra: present. Cloudflare Workers production deploy is live.
- Observability: partial. Runtime tailing exists, but there is no app-level logging or error tracking layer.

## Foundations

### F-01: Establish the shared trip and POI data contract

- Outcome: Create the smallest non-user-visible contract for one curated city catalog plus persisted trip, day, and selected-attraction records so downstream slices can stay vertical instead of inventing storage ad hoc.
- Change ID: `seed-city-catalog-and-trip-schema`
- PRD refs: `FR-002`, `FR-003`, `FR-004`, `US-01`
- Prerequisites: none
- Parallel with: none
- Unlocks: `S-01`, `S-02`, `S-03`
- Blockers: none
- Unknowns: none
- Risk: This can sprawl into generic content management or a full data layer rewrite; keep it limited to one curated city and only the fields the first planning loop needs.
- Status: `ready`

## Slices

### S-01: City input produces a suggested attraction pool

- Outcome: A tourist can start from city and date inputs and land in a suggested attraction pool shaped for that trip, using the current auth-first and live-provider-backed implementation path.
- Change ID: `city-input-to-poi-pool`
- PRD refs: `FR-002`, `FR-003`, `US-01`
- Prerequisites: `F-01`
- Parallel with: none
- Blockers: none
- Unknowns: none
- Risk: Live provider quality and availability can vary by city; keep the UX explicit that coverage is best-effort and avoid treating weaker destinations as hard product guarantees.
- Status: `proposed`

### S-02: Suggested attractions become a bucket-list and day plan

- Outcome: A tourist can add attractions from the suggested pool into a bucket-list and assign them to concrete days in the trip timeline without a page reload.
- Change ID: `bucket-list-and-day-assignment`
- PRD refs: `FR-004`, `FR-007`, `US-01`
- Prerequisites: `S-01`
- Parallel with: none
- Blockers: none
- Unknowns: none
- Risk: Mixing selection, assignment, and persistence too early can tangle state management; keep the first pass focused on one clear planning loop.
- Status: `proposed`

### S-03: Timeline state drives map markers and day filtering

- Outcome: A tourist can see planned points on the map and switch between one-day map context and all-days context while the itinerary remains consistent.
- Change ID: `map-sync-and-day-filter`
- PRD refs: `FR-008`, `FR-009`, `US-01`
- Prerequisites: `S-02`
- Parallel with: none
- Blockers: none
- Unknowns: none
- Risk: Map rendering can dominate effort if treated as a separate subsystem; keep it tightly coupled to the already-selected trip state.
- Status: `proposed`

### S-04: Tourist can remove planned attractions cleanly

- Outcome: A tourist can remove a planned point and see that removal reflected immediately in both timeline and map surfaces.
- Change ID: `remove-planned-points`
- PRD refs: `FR-006`, `FR-007`, `FR-008`
- Prerequisites: `S-03`
- Parallel with: none
- Blockers: none
- Unknowns: none
- Risk: Remove-only is intentionally narrow; avoid reopening edit-form scope inside this slice.
- Status: `proposed`

### S-05: Saving a trip requires auth and preserves per-user ownership

- Outcome: A tourist can authenticate with Magic Link or Google before entering the persisted planning workspace, and every saved trip remains scoped to that user's account ownership rules.
- Change ID: `save-trip-auth-gate`
- PRD refs: `FR-001`, `FR-004`, `US-01`
- Prerequisites: `S-04`
- Parallel with: none
- Blockers: none
- Unknowns: none
- Risk: Auth already exists, so the danger here is overbuilding account management instead of limiting work to ownership, session transitions, and the smallest auth UX needed around planning.
- Status: `proposed`

## Backlog Handoff

| Roadmap ID | Change ID | Suggested issue title | Ready for `/10x-plan` | Notes |
| --- | --- | --- | --- | --- |
| F-01 | seed-city-catalog-and-trip-schema | Seed one-city attraction catalog and trip persistence contract | yes | This is the only ready item and it directly unlocks the north star slice. |
| S-01 | city-input-to-poi-pool | Turn city/date input into a suggested attraction pool | no | Depends on `F-01`; implementation is now auth-first and uses live provider-backed city search and POI fetches. |
| S-02 | bucket-list-and-day-assignment | Add bucket-list flow and day assignment timeline | no | Depends on `S-01`. |
| S-03 | map-sync-and-day-filter | Sync planned points to the map with active-day filtering | no | Depends on `S-02`. |
| S-04 | remove-planned-points | Support remove-only itinerary changes with immediate UI sync | no | Depends on `S-03`. |
| S-05 | save-trip-auth-gate | Gate trip saving behind passwordless auth and per-user ownership | no | Depends on `S-04`. |

## Open Roadmap Questions

None at this time. The remaining uncertainty is mostly sequencing and implementation detail, which belongs downstream in `/10x-plan`.

## Parked

1. `manual-custom-pois` — PRD ref: `FR-005`. Deferred because manual point creation dilutes the suggested-pool proof and adds validation overhead.
2. `broader-destination-coverage` — Deferred until the first curated-city planning loop proves fast enough and useful enough to justify widening the dataset.
3. `sharing-and-collaboration` — Deferred by PRD non-goals; not needed to validate the core planning loop.

## Done

None yet.
