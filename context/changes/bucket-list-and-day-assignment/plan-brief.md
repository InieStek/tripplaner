# Suggested attractions become a bucket-list and day plan - Plan Brief

> Full plan: `context/changes/bucket-list-and-day-assignment/plan.md`

## What & Why

This change turns the current read-only trip review page into the first interactive planning workspace. The goal is to let a user move from a suggested attraction pool into real itinerary structure by adding places to a bucket-list, assigning them to specific days, and reorganizing those assignments without a page reload.

## Starting Point

`S-01` already creates a persisted trip, seeds `trip_days`, and stores suggested POIs in `trip_pois`. The trip page now loads those rows and shows them in a read-only suggested pool plus a static map preview, but it does not yet expose any bucket-list or day-assignment mutations.

## Desired End State

After this plan, the trip page behaves like a lightweight planner workspace: the user can explicitly add an attraction to a bucket-list, assign a suggested or bucketed attraction to a day, and move already planned attractions to another day. The suggested pool stays visible as a reference list with state badges, while bucket-list and per-day sections show the same canonical POIs in their active planning context. The handoff from creating a new trip into that workspace also stays lean, with no extra planner bootstrap hop after redirect.

## Key Decisions Made

| Decision | Choice | Why (1 sentence) | Source |
| --- | --- | --- | --- |
| Suggested entry action | Explicit `Add to bucket-list` button | Keeps the bucket-list as a deliberate intermediate step instead of hiding state changes behind card clicks. | Plan |
| Direct planning path | Allow assignment from suggested and bucket-list | Supports both exploratory and decisive planning without adding a separate planner mode. | Plan |
| Suggested list behavior | Keep suggested items visible with state badges | Preserves the full attraction pool as planning context while still reflecting current status. | Plan |
| Persistence model | Persist every action immediately | Matches the existing auth-first persisted workspace and avoids inventing a second save model. | Plan |
| Day assignment UI | Compact day picker opened from an explicit action | Keeps suggested cards lighter than a permanent inline dropdown while still enabling direct assignment. | Plan |
| Reassignment semantics | Move a planned POI to the new day | Fits the existing one-row-per-trip-POI data model and avoids duplicate itinerary entries. | Plan |
| Workspace layout | Two-panel bucket-list + day sections | Makes the `bucket-list -> day plan` workflow visible in one screen without tab switching. | Plan |
| Failure handling | Optimistic UI with per-item rollback and inline errors | Preserves responsiveness while keeping server truth authoritative when a mutation fails. | Plan |
| Create-flow performance | Reuse the redirected trip-page payload as the planner bootstrap | Keeps the new-trip path responsive without reopening the whole `S-01` provider flow. | Plan |

## Scope

**In scope:** JSON mutation routes for bucket-list and day assignment, React workspace state on the trip page, a visible bucket-list panel, direct day assignment from suggested cards, moving planned items between days, inline mutation error handling, and a narrow performance pass on the create-to-workspace handoff.

**Out of scope:** live map sync, active-day marker filtering, full remove flows, drag-and-drop, local-only drafts, and duplicate itinerary entries for the same attraction.

## Architecture / Approach

The server page keeps loading the trip, days, and POIs on the Astro side, but hands the interactive planner surface to a new React island. That island derives suggested, bucket-list, and planned-day views from one canonical POI array and talks to two narrow authenticated JSON routes: one for moving a POI into `bucket_list`, and one for assigning or reassigning it to a specific `trip_day`. The same server payload is also the planner bootstrap after creating a new trip, so the richer UI does not introduce another loading step.

## Phases at a Glance

| Phase | What it delivers | Key risk |
| --- | --- | --- |
| 1. Establish the POI transition contract | Authenticated JSON routes plus shared validation for bucket-list and day assignment transitions | Weak ownership/day validation would create unsafe cross-trip writes |
| 2. Build the interactive planning workspace | Suggested pool, bucket-list, and day sections wired together with immediate persistence and optimistic rollback | UI state can sprawl if the canonical POI model is not kept central |

**Prerequisites:** `S-01` trip creation and trip-page loading remain the baseline, and seeded trips already exist for manual verification.
**Estimated effort:** ~2-3 implementation sessions across 2 phases.

## Open Risks & Assumptions

- Keeping the suggested list visible after assignment increases UI complexity; badges and action disabling must stay unambiguous on mobile.
- The current repo has Vitest, but not a browser E2E harness, so interaction confidence must come from narrow route tests plus focused client-state tests.
- The map preview must stay explicitly non-live in this slice, or users will infer that itinerary changes should already sync there.
- Upstream provider latency still dominates worst-case create time; this scope only removes avoidable extra client/bootstrap work rather than redesigning suggestion generation.

## Success Criteria (Summary)

- A signed-in user can add a suggested attraction to the bucket-list and assign attractions to concrete trip days without a page reload.
- A planned attraction can be moved to another day or back to the bucket-list while remaining a single canonical POI record.
- Failed single-item mutations roll back locally and surface an inline error without breaking the rest of the planning workspace.
- Creating a new trip lands directly on a usable planner workspace with immediate pending feedback and no extra planner bootstrap fetch.
