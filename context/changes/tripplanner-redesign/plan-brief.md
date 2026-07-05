# TripPlanner SaaS Redesign - Plan Brief

> Full plan: `context/changes/tripplanner-redesign/plan.md`

## What & Why

TripPlanner is being redesigned from a technical planning shell into a modern, dark-mode SaaS product. The goal is to make the app feel immediately useful and premium, with a landing page that sells the value clearly, a public NYC demo that removes the hard auth wall, and a planner workspace that feels like a real product rather than a prototype.

## Starting Point

The app already has a working planner shell, auth flow, trip creation flow, and an interactive map. What is still missing is a cohesive product layer: stronger visual identity, better landing copy, a demo-first onboarding path, a split-pane planner, and richer discovery/timeline presentation.

## Desired End State

Visitors should understand TripPlanner in seconds, try the NYC demo without logging in, and only sign in when they want to save. The planner itself should read like a polished SaaS workspace on desktop and collapse into a clean bottom-nav experience on mobile, with cards, thumbnails, and a dark integrated map.

## Key Decisions Made

| Decision | Choice | Why |
| --- | --- | --- |
| Demo access | Public demo, save requires account | Lowers friction without sacrificing persistence rules. |
| Landing story | Speed-first trip planning | Keeps the message simple and user-benefit focused. |
| Hero proof | One large proof card plus two smaller support cards | Shows the product value immediately without a cluttered hero. |
| Planner desktop | Full split into two panes | Matches the product model and removes the current list-heavy feel. |
| Mobile navigation | Bottom navigation | Best fit for thumb reach and fast switching between views. |
| Map style | Dark tiles with subtle neon accents | Keeps the map consistent with the overall dark UI. |
| Cards | Compact cards with accordion details | Preserves whitespace while still exposing depth when needed. |
| Thumbnails | Provider photos with fallback placeholders | Makes the app feel much richer even when some data is missing. |

## Scope

**In scope:** landing redesign, public NYC demo, save-gated auth behavior, split planner shell, mobile navigation, rich discovery cards, timeline cards, dark map integration, and final polish.  
**Out of scope:** new trip algorithms, native mobile app work, collaboration, booking, or major backend schema changes.

## Architecture / Approach

The redesign will reuse the existing planner shell and map state, then reshape the UI around them. Landing and auth pages establish the new tone; the planner becomes a two-pane workspace on desktop and a bottom-nav flow on mobile; cards and map styling fill in the modern SaaS feel.

## Phases at a Glance

| Phase | What it delivers | Key risk |
| --- | --- | --- |
| 1. Brand, landing, and demo access | New visual language, better copy, and a public NYC demo | Guest flow may conflict with current auth-first assumptions |
| 2. Planner shell redesign | Desktop split panes and mobile navigation | Responsive state complexity |
| 3. Discovery and timeline cards | Thumbnails, accordions, and richer day cards | Data gaps or card density could clutter the UI |
| 4. Map polish and performance | Dark map styling and final responsive cleanup | Mobile map feel and loading performance |

**Prerequisites:** Existing planner shell, auth routes, and map interaction work are already in place.  
**Estimated effort:** ~4-6 sessions across 4 phases.

## Open Risks & Assumptions

- The guest demo must stay clearly separated from persisted planner data.
- Some attractions may not have usable photos, so fallback imagery is required.
- The dark map provider needs to stay fast enough not to hurt first impression.

## Success Criteria (Summary)

- Landing and demo flow feel like a real product, not a prototype.
- The planner reads as a modern desktop/mobile SaaS workspace.
- Discovery, timeline, and map surfaces all look and behave like one coherent app.
