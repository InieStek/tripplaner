---
project: "TripPlanner"
version: 1
status: draft
created: 2026-06-23
context_type: greenfield
product_type: web-app
target_scale:
  users: medium
  qps: low
  data_volume: small
timeline_budget:
  mvp_weeks: 3
  hard_deadline: null
  after_hours_only: true
---

# TripPlanner PRD

## Vision & Problem Statement

Tourists planning a trip to a new city spend too much time manually finding attractions, checking where each place is on a map, and turning those places into a sensible day-by-day plan.

The core insight is that the trip plan and map context should live together: for a given day, the tourist should see the specific places they plan to visit and where those places are located, instead of keeping desired places scattered across maps, blogs, notes, and separate lists.

## User & Persona

Primary persona: a tourist planning time in a new city.

The tourist reaches for TripPlanner while preparing an itinerary for a specific destination and date range, when they need to choose attractions and assign them to concrete days with map visibility.

## Success Criteria

### Primary

- A tourist can start from a demo trip or provide a city and date range, then receive a selectable pool of attractions for that trip.
- Selecting an attraction immediately makes it visible in the trip plan for a specific day and as a marker on the map, without a page reload.

### Secondary

- At least 70% of points in user-created trip plans come from the automatically suggested pool of places.
- A tourist can plan a complete 7-day trip in less than 10 minutes.

### Guardrails

- The MVP may limit destination coverage to one pre-loaded city, such as New York, if that proves the core loop faster.
- The selected attraction state, timeline view, and map view must stay consistent after each user action.

## User Stories

### US-01: Tourist plans a day from suggested attractions

- **Given** a tourist has started from a demo trip or entered a city and date range
- **When** they select an attraction from the suggested pool and assign it to a day
- **Then** the attraction appears in the day-by-day timeline and as a marker on the map without a page reload

#### Acceptance Criteria

- Suggested attractions are available for the selected city.
- A demo path can show a preloaded NYC trip before the tourist enters their own city and dates.
- Selecting an attraction adds it to a trip bucket-list before day assignment.
- The tourist can assign selected attractions to trip days.
- The timeline and map reflect trip changes immediately.
- The map can be filtered to show only points scheduled for the currently selected day, with an option to show all days.

## Functional Requirements

- FR-001: Tourist can log in with passwordless identity or Magic Link before creating and saving a persisted trip. Priority: must-have
  > Socrates: Counter-argument considered: upfront login kills activation. Resolution: current MVP implementation is auth-first for the persisted planner flow, while the NYC demo remains the low-friction entry point.
- FR-002: Tourist can start from a demo trip or create a trip by entering city and dates. Priority: must-have
  > Socrates: Counter-argument considered: entering fields before seeing value creates friction. Resolution: revised; a "See Demo: NYC in 5 Days" entry point should deliver the first aha moment before asking for inputs.
- FR-003: Tourist can see a suggested pool of attractions for the selected city. Priority: must-have
  > Socrates: Counter-argument considered: free POI sources may be too low-quality. Resolution: stands; a curated starter list with NYC's top 15 attractions is enough to prove the automation concept.
- FR-004: Tourist can add an attraction from the suggested pool to a trip bucket-list, then assign selected attractions to days. Priority: must-have
  > Socrates: Counter-argument considered: forcing day assignment early is premature. Resolution: revised; users build a bucket-list first, then organize it into days based on map locations.
- FR-005: Tourist cannot manually create their own point of interest in the MVP. Priority: nice-to-have
  > Socrates: Counter-argument considered: custom points introduce coordinate validation overhead and dilute the automated suggested-pool value proposition. Resolution: dropped from MVP; manual POIs are explicitly postponed.
- FR-006: Tourist can remove planned points. Priority: must-have
  > Socrates: Counter-argument considered: full edit/remove may be more than the proof needs. Resolution: revised to remove-only; users can delete an item and re-add it from the pool instead of editing custom fields.
- FR-007: Tourist can see the trip as a day-by-day timeline. Priority: must-have
  > Socrates: Counter-argument considered: a rich timeline may be unnecessary. Resolution: stands as a basic vertical day list; Day 1, Day 2, and so on are the minimum required for an itinerary planner.
- FR-008: Tourist can see planned points as markers on a map. Priority: must-have
  > Socrates: Counter-argument considered: rendering every trip item at once creates visual clutter. Resolution: kept with FR-009; map markers must work with day filtering.
- FR-009: Tourist can filter map markers to display only points scheduled for the currently selected day, with a Show All Days option. Priority: must-have
  > Socrates: Counter-argument considered: day filtering could hide useful cross-day route context. Resolution: stands; day filtering is mandatory for map clarity, and cross-day context is preserved through a Show All Days toggle.

## Implementation Notes

- Current `S-01` implementation is auth-first: the trip-start flow is protected before a draft trip is created.
- Current `S-01` implementation uses live OpenStreetMap-backed city search and suggested POI fetches rather than a curated local starter dataset.
- These notes describe the present implementation baseline for planning follow-up slices; they do not replace the broader product intent elsewhere in this PRD.

## Non-Functional Requirements

- Switching the active day in the itinerary updates visible map markers in under 100 ms from the tourist's perspective.
- The web application remains fully usable on mobile Safari and mobile Chrome viewports, including map interaction while the tourist is walking on-site.
- A tourist's itinerary, travel dates, and selected locations are readable only by that tourist unless they explicitly share them in a later version.
- The MVP can operate with zero paid infrastructure cost while remaining available for normal personal-use traffic.

## Business Logic

TripPlanner converts a raw destination and date range into a curated, interactive pool of local points of interest, then structures chosen attractions into day-specific map layers to reduce manual geographic plotting.

The rule consumes user-facing trip inputs: destination, travel dates, and attraction selections from a curated pool. Its output is an itinerary where selected places can be organized into days and viewed as map layers.

The tourist encounters the rule through the planning loop: start from a destination or demo trip, choose attractions from the suggested pool, assign them to days, and use the map day filter to understand what belongs to the selected day.

## Access Control

TripPlanner uses passwordless authentication for the persisted planner flow: third-party identity login and Magic Link. There is no password-based login, password reset flow, or password validation flow in the MVP.

All authenticated users have the same role. A user can only see and edit trips that belong to their own account.

Tourists can still explore the product through the NYC demo entry point before committing to their own trip, but creating or retrying a persisted trip requires login so itinerary data always belongs to a real account.

## Non-Goals

- No flights or hotels booking; TripPlanner focuses only on planning time at the destination.
- No AI route optimization; the tourist decides what to do on each day.
- No live collaboration; shared real-time editing is outside the MVP.
- No file attachments; tickets, PDFs, and booking documents are not stored inside TripPlanner.
- No native mobile app; the MVP is a responsive web application.
- No manual custom POI creation; MVP points come from the suggested pool only.

## Open Questions

No open questions.
