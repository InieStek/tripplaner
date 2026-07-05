# TripPlanner SaaS Redesign

## Summary

Redesign TripPlanner from a technical planning shell into a modern, user-facing SaaS experience. The new product should feel premium, dark, fast, and visually confident from the landing page through the planner itself, while still preserving the core loop: discover places, shape a trip, assign days, and see the plan on a live map.

This slice builds on the current Astro + React + Tailwind app, the existing auth flow, and the shared planner shell. The main change is presentation and information architecture, not a new trip model.

## Current State Analysis

- `src/components/Welcome.astro` and the auth pages still read like a prototype with technical copy and hard auth framing.
- `src/components/trips/TripPlanningShell.tsx` already gives us a single planner shell, which is the right anchor for a split-pane desktop redesign and mobile navigation.
- `src/components/trips/TripPlannerWorkspace.tsx` still uses a dense vertical list, while `TripPlannerMapPanel.tsx` already contains a strong map-focused surface that can become the planning proof area.
- `src/components/trips/TripCustomPlaceCreator.tsx`, `TripPlannerPoiCard.tsx`, and `TripPlannerDaySection.tsx` already expose the building blocks for richer cards, thumbnails, and collapsible details.
- The map stack already has an interactive Leaflet renderer and shared viewport behavior, so the redesign can focus on presentation and integration rather than rebuilding mapping from scratch.

## Desired End State

A visitor can land on a polished dark-mode homepage, understand the product in seconds, and try a NYC demo without first hitting a hard login wall. A guest can explore the demo freely, but saving a real trip still requires an account.

Inside the app, the desktop planner feels like a two-pane SaaS workspace: schedule on the left, discovery on the right, and the map integrated as a first-class planning surface. On mobile, the same experience collapses into a clean tabbed or bottom-nav flow that keeps the interface usable without endless scrolling.

The visual language should feel intentional and modern: strong typography, bento-style cards, consistent spacing, dark tiles on the map, and thumbnails/expanded details where they help decision-making.

## Key Decisions Made

| Decision | Choice | Why |
| --- | --- | --- |
| Demo access | Public demo, save requires account | Removes the hard wall while protecting persisted user data. |
| Landing message | Speed-first trip planning | Speaks to the main user value without technical jargon. |
| Hero proof | One large proof card plus two smaller support cards | Shows immediate value while still leaving room for supporting arguments. |
| Hero CTA | Strong primary + quieter secondary | Keeps the main action obvious and lets the demo feel supportive, not competing. |
| Desktop planner | Full split into two main panels | Matches the product model and removes the current vertical-list feel. |
| Mobile planner | Bottom navigation | Gives clear thumb-reach switching between Plan, Discover, and Map. |
| Mobile default | Plan day first | Optimizes for the main planning task on small screens. |
| Map style | Dark tiles with subtle neon accents | Aligns the map with the app theme instead of making it feel like a separate tool. |
| Discovery layout | Category chips + grid cards | Supports fast scanning without overwhelming scroll. |
| Card detail depth | Compact card plus accordion details | Keeps the layout breathable while still exposing enough context. |
| Thumbnails | Provider photos with fallback placeholders | Gives a rich visual surface without blocking on perfect source data. |

## Scope

**In scope:**
- Landing page redesign with modern dark-mode styling, stronger copy, and proof-of-value cards.
- Public NYC demo entry without a login wall, with saving deferred until auth.
- Desktop planner redesign into a left/right split workspace.
- Mobile planner redesign with bottom navigation or equivalent tabbed switching.
- Discovery cards, timeline cards, thumbnails, and collapsible details.
- Map theming, integration, and responsive polish.
- Shared spacing, typography, and component consistency across the main surfaces.

**Out of scope:**
- New trip recommendation logic or route optimization.
- Native app work.
- Collaboration or real-time multiplayer editing.
- Booking, payments, or travel reservations.
- A new data model for trips, days, or POIs beyond what the redesign needs.

## Architecture / Approach

The redesign should reuse the current planner shell and data flow, then reshape the UI around it. The landing and auth surfaces establish the new product tone; the planner shell provides the responsive layout and navigation; the discovery and timeline components render richer cards and details; the map stays synchronized with the planner state and becomes a visually integrated planning surface.

The demo path should be implemented as a first-class guest experience, not a visual trick. Guests can interact locally, but the transition to persistence happens only when they choose to save or sign in.

## Phases at a Glance

| Phase | What it delivers | Key risk |
| --- | --- | --- |
| 1. Brand, landing, and demo access | New dark-mode visual system, revised landing page, public demo entry, and save-gated auth flow | The new guest flow can conflict with current auth-first assumptions |
| 2. Planner shell redesign | Desktop two-pane layout, mobile bottom navigation, and the new workspace structure | Responsive state can become brittle if each view owns its own layout logic |
| 3. Discovery and timeline cards | Grid-based attraction discovery, thumbnails, accordion details, and richer day cards | Card density and data availability can make the UI feel cluttered if not tuned carefully |
| 4. Map polish and performance | Dark map styling, integration with the new layout, and final accessibility/performance cleanup | Interactive map behavior can regress on mobile or add too much visual weight |

**Prerequisites:** Existing planner shell, auth routes, and map interaction work are already in the codebase.  
**Estimated effort:** ~4-6 implementation sessions across 4 phases.

## Open Risks & Assumptions

- The guest demo must stay clearly separated from persisted planning so users do not assume unsaved changes are durable.
- Provider photos may be missing for some attractions, so fallback imagery and empty states must be part of the plan from the start.
- A dark-tile provider should be chosen carefully so we do not trade visual quality for slow or flaky map loads.
- The redesign should not accidentally reintroduce auth friction into the demo path.

## Success Criteria (Summary)

- A new visitor can understand the product and try a live NYC demo without being blocked by login.
- The planner feels like a modern SaaS workspace on desktop and remains usable on mobile through bottom navigation or tabs.
- The landing, discovery, timeline, and map surfaces all look like one coherent product instead of separate prototype panels.

## Progress

> Convention: `- [ ]` pending, `- [x]` done. Append ` - <commit sha>` when a step lands. Do not rename step titles.

### Phase 1: Brand, landing, and demo access

#### Automated

- [x] 1.1 Landing and auth copy/tests reflect the new product story and demo-first flow
- [x] 1.2 Demo routing works without requiring a login before exploration
- [x] 1.3 Save-gated auth behavior remains intact for persisted trip creation

#### Manual

- [x] 1.4 The landing page reads like a modern SaaS homepage, not a prototype
- [x] 1.5 The NYC demo is easy to discover and use without logging in
- [x] 1.6 Signing in still works cleanly when the user chooses to save

### Phase 2: Planner shell redesign

#### Automated

- [x] 2.1 Planner shell tests reflect the new two-pane desktop structure
- [x] 2.2 Mobile navigation or tabs are wired into the shared planner shell
- [x] 2.3 The planner still preserves active-day and map-filter state across layout changes

#### Manual

- [x] 2.4 Desktop layout feels like a split SaaS workspace with clear hierarchy
- [x] 2.5 Mobile layout is usable with a thumb-friendly bottom-nav or tab flow
- [x] 2.6 Map, schedule, and discovery remain understandable as separate but connected tasks

### Phase 3: Discovery and timeline cards

#### Automated

- [x] 3.1 Attraction cards render thumbnails with fallbacks and controlled loading behavior
- [x] 3.2 Collapsible details keep the list layout compact without losing information
- [x] 3.3 Timeline cards show richer day context without breaking existing assignment flows

#### Manual

- [x] 3.4 The right column feels scannable and category-driven rather than like a raw list
- [x] 3.5 Expanding details does not make the page feel overly tall or noisy
- [x] 3.6 The timeline cards feel like planning artifacts instead of plain text rows

### Phase 4: Map polish and performance

#### Automated

- [x] 4.1 The map uses the dark visual treatment and stays integrated with the planner shell
- [x] 4.2 Map loading remains lazy where intended
- [x] 4.3 Accessibility and responsive checks pass for the new layout and controls

#### Manual

- [x] 4.4 The map feels native to the dark theme instead of visually pasted in
- [x] 4.5 The planner stays responsive and readable with the redesigned spacing
- [x] 4.6 Mobile and desktop interactions remain smooth enough for normal trip planning
