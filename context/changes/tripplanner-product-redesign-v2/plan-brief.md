# TripPlanner Product Redesign v2 - Plan Brief

> Full plan: `context/changes/tripplanner-product-redesign-v2/plan.md`

## What & Why

TripPlanner already has a working dark UI, public demo entry, planner shell, and interactive map, but the product still needs a more deliberate SaaS-grade structure. This plan turns the current redesigned prototype into a cohesive product surface with stronger shared UI primitives, a better planner information architecture, a local guest demo flow, and reliable auth fallback handling.

## Starting Point

The previous `tripplanner-redesign` change is complete, so this plan starts a new change rather than rewriting completed history. Current anchors include `TripPlanningShell`, `TripPlannerWorkspace`, `TripPlannerMapPanel`, `TripInteractiveMapSurface`, `Welcome.astro`, auth forms, global Tailwind v4 tokens, and a shadcn-style `Button` primitive.

## Desired End State

The app has a consistent dark-mode design system, a landing page that sells the planning benefit without technical jargon, and a desktop planner where the schedule leads on the left, Discover sits on the right, and the map remains sticky and useful. On mobile, users switch through a hybrid bottom-nav experience with category chips, while guests can manipulate demo plans locally and are asked to sign in only when saving.

## Key Decisions Made

| Decision | Choice | Why |
| --- | --- | --- |
| Change identity | New `tripplanner-product-redesign-v2` change | Keeps the completed redesign history intact. |
| Component system | Fuller shadcn conventions | Standardizes Tabs, Accordion, Dialog, and Sonner-style toasts. |
| Guest demo | Local-only mutations until save | Preserves low-friction exploration without backend writes. |
| Map styling | Dark tiles with readable fallback | Meets dark-mode goal while avoiding blank/unreadable maps. |
| First phase priority | Design system plus planner shell | Fixes the main product surface before polishing landing details. |
| Desktop layout | Schedule left, Discover right, sticky map | Keeps the user's plan primary while preserving discovery context. |
| Mobile navigation | Hybrid bottom nav plus chips | Gives thumb-friendly switching and category filtering. |
| Auth fallback | Magic Link plus password fallback on 422 | Handles Supabase OTP-disabled failures without trapping the user. |
| POI imagery | Local category fallback art | Avoids new provider risk while keeping cards visually rich. |
| Toasts | Sonner global provider | Gives consistent error feedback for auth and planner actions. |
| Workspace refactor | Split into smaller panels | Reduces current component size and lowers future regression risk. |
| Performance | Balanced perceived performance guardrails | Prioritizes lazy map, skeletons, and hydration discipline without a full profiling project. |

## Scope

**In scope:**
- Global dark design tokens, typography, radii, card surfaces, and shadcn-style primitives.
- Landing page copy/visual proof refresh.
- Desktop planner split with schedule-first layout, Discover panel, sticky map, chips, thumbnails, and accordions.
- Mobile hybrid navigation with Plan, Odkrywaj, Mapa plus category chips.
- Local guest demo state, save-gated auth dialog, and Sonner toasts.
- Magic Link 422 fallback to email/password login.
- Category-based image placeholders and performance guardrails.

**Out of scope:**
- New POI recommendation algorithm, paid photo APIs, route optimization, bookings, payments, collaboration, native mobile app, and large database redesign.

## Architecture / Approach

The implementation should reuse the existing trip data model and planner mutation contracts, but introduce clearer UI boundaries: `TripPlanningShell` owns shared state and responsive mode, `SchedulePanel` renders days, `DiscoverPanel` renders bucket/suggested POIs, `MobilePlannerNav` controls small-screen mode, and the map panel remains synchronized through existing `activeDay` and viewport state. Guest demo actions use a local client store and only cross into Supabase-backed APIs when the user chooses to save.

## Phases at a Glance

| Phase | What it delivers | Key risk |
| --- | --- | --- |
| 1. Design system and planner shell foundation | Shared tokens/primitives plus schedule-first shell structure | Refactor can break existing planner interactions |
| 2. Landing and visual proof refresh | Conversion-focused homepage and demo proof card | Visual work can drift from real app capabilities |
| 3. Discover and schedule cards | Category chips, grids, accordions, thumbnails, and timeline cards | Card density can reintroduce scroll fatigue |
| 4. Mobile hybrid planner | Bottom nav, mobile chips, full-screen map mode | Responsive state can become inconsistent |
| 5. Guest demo and auth resilience | Local demo editing, save-gated dialog, Sonner toasts, Magic Link fallback | Guest and persisted states can diverge if contracts are unclear |
| 6. Performance and regression hardening | Lazy map, skeletons, tests, accessibility and final polish | Map/provider failures can still affect perceived quality |

**Prerequisites:** Existing branch contains completed planner/map redesign work and the current dirty changes should be reviewed before implementation starts.  
**Estimated effort:** ~6 implementation phases across multiple sessions.

## Open Risks & Assumptions

- The current worktree already contains uncommitted map and POI quality changes; implementation should not revert them accidentally.
- Password login must be supported by Supabase project settings for the fallback to be useful.
- Dark tile providers can fail or load slowly, so the map needs a readable fallback path and visible loading state.
- Guest local state must be clearly labeled so users understand unsaved changes are not durable.

## Success Criteria (Summary)

- A visitor understands the product from the landing page and can explore a convincing demo without logging in.
- Desktop and mobile planner layouts feel intentionally designed, compact, and responsive.
- Auth and map failures degrade gracefully instead of producing dead ends or blank/pseudo-map states.
