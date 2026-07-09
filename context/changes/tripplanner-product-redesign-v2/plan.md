# TripPlanner Product Redesign v2

## Summary

This plan is the second product-focused redesign iteration for TripPlanner. It builds on the completed `tripplanner-redesign` change rather than rewriting it, and focuses on turning the current working dark-mode planner into a modern SaaS product that is coherent across landing, planner, auth, map, desktop, and mobile.

The main outcomes are a stronger shared component foundation, a schedule-first desktop planner with Discover and sticky map context, a hybrid mobile navigation model, local guest demo interactivity, and resilient Magic Link fallback behavior when Supabase OTP is disabled.

## Current State Analysis

- `context/changes/tripplanner-redesign/plan.md` is complete, so this work should live in a new change folder.
- `src/styles/global.css` already contains Tailwind v4 theme variables and dark-mode defaults, but the product tokens still need to be made more deliberate and consistently reused.
- `src/components/ui/button.tsx` already follows a shadcn-style primitive pattern with `cva`, `Slot`, and `cn`; the missing primitives are Tabs, Accordion, Dialog, and Toast/Sonner.
- `src/components/Welcome.astro` has improved copy and demo CTA, but it still does not fully match the requested benefit-led H1, Manhattan visual proof, or bento-style "Jak to działa" section.
- `src/components/trips/TripPlanningShell.tsx` currently owns trip POI state, active day, mobile mode, map viewport, optimistic mutations, and custom place creation. It is the correct shell anchor, but it should be split into clearer subcomponents.
- `src/components/trips/TripPlannerWorkspace.tsx` is still a large mixed component containing Discover, bucket-list, suggested pool, grouping filters, collapsible sections, day timeline, and picker behavior. Prior review already flagged this as a maintainability issue.
- `src/components/trips/TripInteractiveMapSurface.tsx` now uses Leaflet and provider fallback handling, but the map still needs final dark-mode/fallback policy and mobile/fullscreen polish.
- `src/components/auth/SignInForm.tsx` and `src/pages/api/auth/signin.ts` are Magic Link-first. They redirect with server errors but do not yet provide an inline password fallback or Sonner toast for Supabase OTP-disabled failures.
- `src/pages/trips/new.astro` exposes a public demo preview, but the demo is not yet a true local interactive guest planner with save-gated persistence.
- `context/foundation/lessons.md` warns that shared component props must match all real call sites. New UI primitives should keep optional props optional unless every usage truly requires them.

## Desired End State

TripPlanner should feel like a polished SaaS product rather than a technical shell. The landing page explains the benefit in seconds, shows visual proof of a ready NYC plan, and clearly separates the primary "Zacznij planowanie" action from the secondary demo path.

The desktop planner should put the user's schedule first on the left, place Discover on the right, and keep a sticky interactive map available without overwhelming the workspace. The mobile planner should use a hybrid interaction model: bottom navigation for Plan/Odkrywaj/Mapa plus category chips inside Discover.

Guests should be able to manipulate the demo locally without backend writes. When they try to save, the app opens an auth dialog. If Magic Link fails because Supabase OTP is disabled, loading states clear immediately, a red toast explains the issue, and the UI switches to email/password login.

## Key Decisions Made

| Decision | Choice | Rationale |
| --- | --- | --- |
| Change identity | New `tripplanner-product-redesign-v2` | The previous redesign is complete and should not be overwritten. |
| Component system | Fuller shadcn conventions | Fits the existing `Button` primitive and gives consistent Tabs, Accordion, Dialog, and Toast. |
| Guest demo model | Local-only interactions until save | Allows real exploration without anonymous backend writes. |
| Map style | Dark tiles with readable fallback | Preserves dark-mode visual direction while avoiding unusable blank maps. |
| Phase priority | Design system plus planner shell first | The main app experience needs the strongest foundation before landing polish. |
| Desktop layout | Schedule left, Discover right, sticky map | Keeps itinerary planning primary while retaining discovery and geographic context. |
| Mobile layout | Hybrid bottom nav plus chips | Meets thumb-reach needs and keeps category filtering accessible. |
| Auth fallback | Magic Link plus password fallback on 422 | Handles the observed Supabase failure mode without a dead end. |
| POI images | Category-based local fallback art | Gives cards visual weight without introducing photo-provider dependencies. |
| Notifications | Sonner global provider | Centralizes auth and planner feedback. |
| Workspace structure | Extract `DiscoverPanel`, `SchedulePanel`, `MobilePlannerNav` | Reduces component size and isolates responsive behavior. |
| Performance | Balanced perceived performance plus guardrails | Improves loading feel without turning this into a dedicated profiling project. |

## Scope

### In Scope

- Global product tokens for dark background, card surfaces, borders, accent color, typography, radii, shadows, and focus states.
- shadcn-style primitives for Tabs, Accordion, Dialog, and Sonner-compatible Toast usage.
- Landing page rewrite with benefit-led copy, primary/secondary CTA hierarchy, Manhattan glassmorphism visual proof, and bento "Jak to działa" cards.
- Desktop planner refactor into schedule-first left panel, Discover right panel, and sticky map context.
- Discover category chips, two-column desktop grid, compact POI cards, line-clamped descriptions, exclusive accordion details, and local fallback imagery.
- Schedule cards with day rows, POI artifacts, thumbnails, time/category cues, and active-map feedback.
- Mobile hybrid planner with bottom navigation and category chips.
- Guest demo local state and save-gated auth dialog.
- Magic Link 422/OTP-disabled fallback to email/password with immediate loading reset and red toast.
- Lazy map/perceived performance guardrails and targeted tests.

### Out of Scope

- New POI ranking/recommendation algorithm beyond display grouping and fallback image presentation.
- Paid or new external photo provider integrations.
- Route optimization, travel-time calculation, bookings, payments, collaboration, or native mobile apps.
- Large trip/POI schema redesign.
- Full production observability or deep performance profiling beyond basic guardrails.

## Architecture / Approach

Use the current Astro + React + Tailwind + Supabase architecture. Avoid replacing the data model. The redesign should happen through clearer component boundaries, shared UI primitives, and explicit state contracts.

`TripPlanningShell` remains the top-level hydrated React island for the trip page. It should own canonical POI state, active day, visible map IDs, map viewport, guest/persisted mode, and mutation routing. `SchedulePanel` should own day/timeline rendering. `DiscoverPanel` should own bucket/suggested discovery, category chips, card grid, and exclusive detail accordions. `MobilePlannerNav` should own bottom navigation and small-screen view selection. `TripPlannerMapPanel` should remain the map container and receive state from the shell.

For guest demo mode, introduce a local client state boundary instead of calling persisted POI APIs. Persisted trips keep existing API mutation behavior. When a guest clicks save, open the auth dialog and preserve enough local state to transfer or replay after auth in a later slice if needed.

## Phase 1: Design System and Planner Shell Foundation

### Changes Required

#### 1. Global product tokens

**Files:**
- `src/styles/global.css`
- `src/layouts/Layout.astro`

**Intent:** Make dark mode, accent colors, typography, card surfaces, borders, and radii feel intentionally productized rather than assembled per component.

**Contract:** Keep Tailwind v4 CSS-variable theming. Define reusable tokens for app background, panel background, elevated card background, accent, muted text, border, and radius. Keep body dark by default and avoid breaking existing Astro pages.

#### 2. shadcn-style primitives

**Files:**
- `src/components/ui/button.tsx`
- `src/components/ui/tabs.tsx`
- `src/components/ui/accordion.tsx`
- `src/components/ui/dialog.tsx`
- `src/components/ui/sonner.tsx`
- `package.json`

**Intent:** Establish a shared component base so planner, auth, and landing pages do not keep hand-rolling interaction primitives.

**Contract:** Follow the existing `Button` pattern using `cn`, `cva` where useful, and optional props that match real call sites. Add dependencies only for primitives that require Radix/Sonner support.

#### 3. Planner shell extraction

**Files:**
- `src/components/trips/TripPlanningShell.tsx`
- `src/components/trips/DiscoverPanel.tsx`
- `src/components/trips/SchedulePanel.tsx`
- `src/components/trips/MobilePlannerNav.tsx`
- `src/components/trips/TripPlannerWorkspace.tsx`

**Intent:** Reduce the current workspace component size and create stable boundaries for schedule, discover, and responsive navigation work.

**Contract:** `TripPlanningShell` remains the public trip-page entry point. Extracted panels receive explicit props for POIs, days, active day, pending/error state, picker state, and callbacks. Existing assign/bucket/custom-place behavior must remain intact.

#### 4. Schedule-first desktop shell

**Files:**
- `src/components/trips/TripPlanningShell.tsx`
- `src/components/trips/SchedulePanel.tsx`
- `src/components/trips/DiscoverPanel.tsx`
- `src/components/trips/TripPlannerMapPanel.tsx`

**Intent:** Change desktop information architecture to put the itinerary on the left, discovery on the right, and the map as sticky planning context.

**Contract:** For desktop, render a split workspace where schedule is primary. Discover remains independently scrollable where possible. Map remains synchronized through existing `activeDay`, `visibleMapPoiIds`, and `TripMapViewport` contracts.

### Success Criteria

#### Automated Verification:

- `npm run lint -- --fix` passes.
- `npm run test -- src/components/trips/TripPlanningShell.test.tsx src/components/trips/tripplanner-phase3.test.ts src/components/trips/tripplanner-phase4.test.ts` passes or equivalent tests are updated for the new contracts.
- `npm run build` passes.

#### Manual Verification:

- Desktop trip page shows a clear schedule-first split layout with Discover and map context still available.
- Existing add-to-bucket, assign-to-day, collapse, picker-close, and map-filter interactions still work.
- Shared UI primitives do not force required props that real call sites do not provide.

## Phase 2: Landing and Visual Proof Refresh

### Changes Required

#### 1. Benefit-led landing copy and CTA hierarchy

**Files:**
- `src/components/Welcome.astro`
- `src/components/Topbar.astro`
- `src/pages/index.astro`

**Intent:** Replace remaining prototype/product-internal language with conversion-focused copy and clear primary/secondary actions.

**Contract:** H1 should use a benefit-led message close to "Od pomysłu do gotowego planu zwiedzania w kilku kliknięciach". Avoid technical jargon such as slice, POI, seed, protected flow. Primary CTA should be "Zacznij planowanie"; secondary CTA should be "Zobacz wersję demo".

#### 2. Manhattan visual proof hero

**Files:**
- `src/components/Welcome.astro`
- `src/styles/global.css`

**Intent:** Show value immediately through a glassmorphism sample NYC itinerary card rather than abstract product claims.

**Contract:** Use a blurred Manhattan-inspired background treatment and an overlay card using `bg-white/5`, `backdrop-blur-md`, and `border-white/10`. The card should present a readable NYC plan for November 2026.

#### 3. Bento "Jak to działa" section

**Files:**
- `src/components/Welcome.astro`

**Intent:** Explain the product flow with visual rhythm and asymmetry rather than a linear technical checklist.

**Contract:** Add bento cards with vector icons, strong headings, muted helper text, and responsive single-column mobile behavior.

### Success Criteria

#### Automated Verification:

- Landing source tests assert no technical jargon in visible copy.
- Landing source tests assert primary and secondary CTA hierarchy exists.
- `npm run lint -- --fix` passes.
- `npm run build` passes.

#### Manual Verification:

- Landing page feels like a modern SaaS homepage.
- The hero proof card communicates what a generated plan looks like without needing login.
- Mobile landing does not overflow horizontally and CTAs remain touch-friendly.

## Phase 3: Discover and Schedule Cards

### Changes Required

#### 1. Discover category chips and grid

**Files:**
- `src/components/trips/DiscoverPanel.tsx`
- `src/components/trips/trip-poi-display.ts`
- `src/components/trips/TripPlannerPoiCard.tsx`

**Intent:** Make Discover scannable by category rather than a long mixed list.

**Contract:** Render horizontal category chips for meaningful groups. Desktop Discover uses `grid-cols-2` for compact cards; mobile uses a single column. Filtering should update displayed cards without changing persisted POI state.

#### 2. Exclusive accordion details

**Files:**
- `src/components/trips/DiscoverPanel.tsx`
- `src/components/ui/accordion.tsx`
- `src/components/trips/TripPlannerPoiCard.tsx`

**Intent:** Keep long descriptions and secondary data hidden until requested, preventing page sprawl.

**Contract:** Use single/exclusive accordion behavior inside Discover so opening one detail section closes the previous one in that panel.

#### 3. Category fallback imagery

**Files:**
- `src/components/trips/TripPoiThumbnail.tsx`
- `src/components/trips/TripPlannerPoiCard.tsx`
- `src/components/trips/trip-poi-display.ts`

**Intent:** Ensure every POI card has a visually meaningful thumbnail even without external photos.

**Contract:** Use local category-based gradients/patterns/icons as fallback art. Do not add a new external photo API in this plan.

#### 4. Schedule timeline cards

**Files:**
- `src/components/trips/SchedulePanel.tsx`
- `src/components/trips/TripPlannerDaySection.tsx`
- `src/components/trips/TripPlannerPoiCard.tsx`

**Intent:** Make planned day items feel like physical planning artifacts with thumbnails, labels, and map-aware state.

**Contract:** Day sections render compact card rows for planned POIs, with active-day affordance and existing assign/move controls preserved.

### Success Criteria

#### Automated Verification:

- Unit/source tests cover category filtering and exclusive accordion behavior.
- Thumbnail fallback tests cover missing image URLs and category fallback rendering.
- `npm run lint -- --fix` passes.
- `npm run build` passes.

#### Manual Verification:

- Discover no longer feels like one long raw list.
- Opening details does not make the page excessively tall.
- Schedule cards remain clear with several POIs assigned to multiple days.

## Phase 4: Mobile Hybrid Planner

### Changes Required

#### 1. Bottom navigation

**Files:**
- `src/components/trips/MobilePlannerNav.tsx`
- `src/components/trips/TripPlanningShell.tsx`

**Intent:** Make mobile planner usable one-handed with explicit Plan, Odkrywaj, and Mapa modes.

**Contract:** Render a fixed bottom nav below desktop breakpoint. Each item must have icon, label, active state, and at least 44x44 px touch target. Add bottom padding to avoid content being hidden behind the nav.

#### 2. Hybrid Discover chips

**Files:**
- `src/components/trips/DiscoverPanel.tsx`
- `src/components/trips/MobilePlannerNav.tsx`

**Intent:** Preserve fast category switching on mobile without requiring users to scroll through all POIs.

**Contract:** Keep category chips near the top of Discover mode. Chips should be horizontally scrollable if needed and not overlap the fixed nav.

#### 3. Mobile map mode

**Files:**
- `src/components/trips/TripPlannerMapPanel.tsx`
- `src/components/trips/TripInteractiveMapSurface.tsx`
- `src/components/trips/TripPlanningShell.tsx`

**Intent:** Give the map enough room to be useful on phones.

**Contract:** Mobile Mapa mode should render the interactive map as the primary surface with day filters and recenter/fullscreen controls still accessible.

### Success Criteria

#### Automated Verification:

- Source tests assert mobile nav modes and labels exist.
- Source tests assert desktop-only and mobile-only visibility contracts are present.
- `npm run lint -- --fix` passes.
- `npm run build` passes.

#### Manual Verification:

- On a phone-width viewport, Plan, Odkrywaj, and Mapa are reachable from the bottom nav.
- Category chips are usable by touch and do not cause horizontal page overflow.
- Map mode is usable without excessive scrolling.

## Phase 5: Guest Demo and Auth Resilience

### Changes Required

#### 1. Local guest demo state

**Files:**
- `src/pages/trips/new.astro`
- `src/components/trips/TripPlanningShell.tsx`
- `src/lib/guest-trip-state.ts`
- `src/components/trips/GuestSaveDialog.tsx`

**Intent:** Let guests fully manipulate the public demo without writing to Supabase.

**Contract:** Guest demo mode routes mutations through local state. Persisted trip mode keeps existing API calls. Save action opens an auth dialog instead of calling protected mutation endpoints.

#### 2. Save-gated auth dialog

**Files:**
- `src/components/trips/GuestSaveDialog.tsx`
- `src/components/ui/dialog.tsx`
- `src/components/auth/SignInForm.tsx`
- `src/components/auth/SignUpForm.tsx`

**Intent:** Ask for authentication only when the guest wants persistence.

**Contract:** Dialog should present sign-in/sign-up options and preserve the user's next path. It must not block basic demo interactions.

#### 3. Global Sonner provider

**Files:**
- `src/layouts/Layout.astro`
- `src/components/ui/sonner.tsx`
- `src/components/ClientToastProvider.tsx`
- `package.json`

**Intent:** Make auth and planner errors visible as consistent toasts.

**Contract:** Provider is mounted globally once. Toast usage should be client-safe in Astro and not break server-rendered pages.

#### 4. Magic Link 422 fallback

**Files:**
- `src/components/auth/SignInForm.tsx`
- `src/components/auth/SignUpForm.tsx`
- `src/pages/api/auth/signin.ts`
- `src/pages/api/auth/signup.ts`

**Intent:** Handle Supabase OTP-disabled errors without leaving users stuck.

**Contract:** When backend returns status 422 or an error message containing `otpotp`, loading states clear, a red toast says "Logowanie kodem jednorazowym jest obecnie wyłączone. Skorzystaj z logowania hasłem.", and the auth UI switches to email/password fields.

### Success Criteria

#### Automated Verification:

- Tests cover local guest mutations without fetch calls to persisted POI APIs.
- Tests cover Magic Link 422 normalization and UI fallback mode.
- `npm run lint -- --fix` passes.
- `npm run build` passes.

#### Manual Verification:

- Guest can filter, expand, bucket, and assign demo items without signing in.
- Clicking save as guest opens auth dialog instead of silently failing or writing backend data.
- Simulated OTP-disabled auth error shows the red toast and switches to password login.

## Phase 6: Performance and Regression Hardening

### Changes Required

#### 1. Lazy map and resilient tile loading

**Files:**
- `src/components/trips/TripPlannerMapPanel.tsx`
- `src/components/trips/TripInteractiveMapSurface.tsx`

**Intent:** Keep the map useful but prevent it from making the whole planner feel slow or broken.

**Contract:** Preserve lazy fullscreen behavior where useful, keep dark tiles as preferred provider, and retain readable fallback tiles. Loading state must not render fake duplicate markers under the real map.

#### 2. Skeletons and perceived performance

**Files:**
- `src/components/trips/DiscoverPanel.tsx`
- `src/components/trips/SchedulePanel.tsx`
- `src/components/trips/TripPlanningShell.tsx`

**Intent:** Improve perceived loading and reduce layout jumps.

**Contract:** Use lightweight skeletons/placeholders for expensive panels and thumbnails. Avoid full-page spinners when existing content can remain visible.

#### 3. Regression tests and accessibility sweep

**Files:**
- `src/components/trips/*.test.tsx`
- `src/lib/*.test.ts`
- `src/tripplanner-redesign-phase1.test.ts`

**Intent:** Lock down the product-level contracts that have been fragile during prior iterations.

**Contract:** Cover landing CTA/copy, planner layout modes, category filters, map tile fallback contracts, guest save gating, auth fallback, and no obvious mobile overflow patterns.

### Success Criteria

#### Automated Verification:

- `npm run lint -- --fix` passes.
- `npm run test` passes.
- `npm run build` passes.

#### Manual Verification:

- Desktop planner remains responsive with many POIs.
- Mobile planner has no horizontal overflow and no controls hidden behind bottom navigation.
- Map displays real streets or a clear loading/fallback state, never only floating points on an empty grid.

## Testing Strategy

### Unit and Source Tests

- Global UI primitive source contracts for Tabs, Accordion, Dialog, Sonner provider, and Button compatibility.
- Landing source tests for non-technical copy, CTA hierarchy, and visual proof presence.
- Planner shell source tests for schedule/discover/map structure and mobile navigation.
- Discover tests for category filtering, exclusive accordion behavior, and local fallback imagery.
- Guest state tests for local-only mutations and save-gated auth behavior.
- Auth tests for OTP-disabled error normalization and password fallback mode.
- Map tests for dark preferred provider, readable fallback provider, and no static duplicate marker fallback.

### Integration-Oriented Manual Tests

1. Visit `/` on desktop and mobile widths; verify copy, CTAs, bento section, and visual proof.
2. Visit `/trips/new?mode=demo` as a guest; verify exploration is not blocked by auth.
3. Open a demo trip/planner; filter Discover categories, expand details, add to bucket, assign to days, and switch map filters.
4. On mobile width, switch Plan/Odkrywaj/Mapa via bottom nav and verify no horizontal overflow.
5. Simulate Magic Link 422/OTP disabled and verify toast plus password fallback.
6. Verify persisted signed-in trip mutation behavior still uses backend APIs and optimistic rollback.

## Performance Considerations

- Keep the planner as a single shell for shared state, but avoid hydrating additional islands unnecessarily.
- Use lazy map/fullscreen behavior where it reduces initial load cost.
- Avoid mounting heavy map surfaces in hidden mobile modes if they are not needed yet.
- Prefer local category fallback art over remote image lookups.
- Use skeletons and stable card dimensions to reduce perceived layout jumps.
- Keep category filtering client-side over already-loaded POIs; do not introduce server roundtrips for chip changes.

## Migration Notes

No database migration is planned. Existing trip, day, and POI records should remain compatible. Any guest-local state must be treated as non-durable until a future save/import flow explicitly persists it after authentication.

## References

- Previous completed redesign: `context/changes/tripplanner-redesign/plan.md`
- Map sync plan: `context/changes/map-sync-and-day-filter/plan.md`
- Interactive map plan: `context/changes/interactive-map-zoom-pan/plan.md`
- Current planner shell: `src/components/trips/TripPlanningShell.tsx`
- Current workspace: `src/components/trips/TripPlannerWorkspace.tsx`
- Current map surface: `src/components/trips/TripInteractiveMapSurface.tsx`
- Current landing: `src/components/Welcome.astro`
- Current auth form: `src/components/auth/SignInForm.tsx`
- Shared component lesson: `context/foundation/lessons.md`

## Progress

> Convention: `- [ ]` pending, `- [x]` done. Append ` - <commit sha>` when a step lands. Do not rename step titles.

### Phase 1: Design System and Planner Shell Foundation

#### Automated

- [x] 1.1 `npm run lint -- --fix` passes
- [x] 1.2 Planner shell and phase contract tests pass
- [x] 1.3 `npm run build` passes

#### Manual

- [x] 1.4 Desktop trip page shows a clear schedule-first split layout
- [x] 1.5 Existing planner interactions still work
- [x] 1.6 Shared UI primitives match real call sites

### Phase 2: Landing and Visual Proof Refresh

#### Automated

- [x] 2.1 Landing source tests assert no technical jargon
- [x] 2.2 Landing source tests assert CTA hierarchy
- [x] 2.3 `npm run lint -- --fix` passes
- [x] 2.4 `npm run build` passes

#### Manual

- [x] 2.5 Landing page feels like a modern SaaS homepage
- [x] 2.6 Hero proof card communicates generated-plan value
- [x] 2.7 Mobile landing has no horizontal overflow

### Phase 3: Discover and Schedule Cards

#### Automated

- [x] 3.1 Category filtering and exclusive accordion tests pass
- [x] 3.2 Thumbnail fallback tests pass
- [x] 3.3 `npm run lint -- --fix` passes
- [x] 3.4 `npm run build` passes

#### Manual

- [x] 3.5 Discover no longer feels like one long raw list
- [x] 3.6 Details expansion does not create excessive page height
- [x] 3.7 Schedule cards remain clear across multiple days

### Phase 4: Mobile Hybrid Planner

#### Automated

- [x] 4.1 Mobile nav source tests assert modes and labels
- [x] 4.2 Responsive visibility contract tests pass
- [x] 4.3 `npm run lint -- --fix` passes
- [x] 4.4 `npm run build` passes

#### Manual

- [x] 4.5 Plan, Odkrywaj, and Mapa are reachable from bottom nav
- [x] 4.6 Category chips are touch-friendly and do not overflow
- [x] 4.7 Mobile map mode is usable without excessive scrolling

### Phase 5: Guest Demo and Auth Resilience

#### Automated

- [x] 5.1 Guest local mutation tests pass without persisted POI API fetches
- [x] 5.2 Magic Link 422 fallback tests pass
- [x] 5.3 `npm run lint -- --fix` passes
- [x] 5.4 `npm run build` passes

#### Manual

- [x] 5.5 Guest can manipulate demo items without signing in
- [x] 5.6 Guest save opens auth dialog
- [x] 5.7 OTP-disabled auth error shows toast and password fallback

### Phase 6: Performance and Regression Hardening

#### Automated

- [x] 6.1 `npm run lint -- --fix` passes
- [x] 6.2 `npm run test` passes
- [x] 6.3 `npm run build` passes

#### Manual

- [x] 6.4 Desktop planner remains responsive with many POIs
- [x] 6.5 Mobile planner has no horizontal overflow or hidden controls
- [x] 6.6 Map displays streets or a clear loading/fallback state, never floating points only
