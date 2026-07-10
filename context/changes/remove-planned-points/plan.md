# Remove Planned Attractions Cleanly Implementation Plan

## Overview

Add the remove-only itinerary behavior defined by roadmap slice `S-04`. A tourist can confirm removal from a planned attraction card and immediately see the point disappear from the selected day, inline map, and fullscreen map while preserving the current day context. Provider-backed attractions remain recoverable through Discover, custom places are resurrected when pinned again, and guest-demo edits follow the same behavior in local storage.

## Current State Analysis

- `S-03` is implemented and the trip page now mounts one `TripPlanningShell` that owns canonical POI state for the schedule, discovery panel, and map.
- The TypeScript model, row mapper, and PostgreSQL enum already support `status: "removed"`; no schema change is needed.
- Existing POI transitions support only `bucket_list` and `planned`, but already provide owner checks, trip-scoped lookups, normalized responses, optimistic per-POI reconciliation, and rollback.
- Workspace selectors already exclude removed rows from day sections and map markers while leaving non-custom catalog rows in Discover, so provider-backed attractions already have a re-add path.
- Custom POIs are intentionally excluded from Discover. Their deterministic source IDs and the unique `(trip_id, source_provider, source_id)` constraint mean re-pinning a soft-removed custom place must update the existing row instead of inserting a duplicate.
- The guest demo persists its canonical POI array in `localStorage`, but its local transition contract currently supports only bucket-list and planned targets.

## Desired End State

A planned card exposes a remove action and an accessible confirmation dialog. Cancelling leaves all state unchanged. Confirming immediately transitions the point to `removed`, clears its day assignment, closes the dialog, and removes the point from the timeline and every map surface without changing the selected day. A failed persisted mutation restores only that point and its marker and shows an inline error.

Removed provider-backed attractions remain visible in Discover with their existing `Removed` state label and can be assigned again through current controls. Removed custom places remain soft-deleted but are resurrected into the requested bucket-list or day target when the same search result is pinned again. The public guest demo applies and persists the same removal behavior locally.

### Key Discoveries:

- Canonical POI, active-day, pending, and error state already live together in `src/components/trips/TripPlanningShell.tsx:101`.
- Timeline and map visibility are pure derivations of canonical POIs in `src/lib/trip-workspace.ts:59` and `src/lib/trip-workspace.ts:80`; no separate marker-removal mechanism is required.
- The safe per-item optimistic update and rollback path is established in `src/components/trips/TripPlanningShell.tsx:175` and `src/lib/trip-workspace.ts:109`.
- The existing storage contract includes `removed` in `src/types.ts:63`, `src/lib/trips.ts:147`, and `supabase/migrations/20260624190000_create_trip_planning_core.sql:14`.
- Custom source IDs are deterministic in `src/lib/trip-custom-poi.ts:58`, and uniqueness is enforced in `supabase/migrations/20260624190000_create_trip_planning_core.sql:78`.
- Existing accessible dialog primitives can be reused from `src/components/ui/dialog.tsx` without adding UI or test dependencies.

## What We're NOT Doing

- Adding edit forms, custom metadata editing, route optimization, or other itinerary actions
- Offering remove actions on suggested or bucket-list cards
- Physically deleting provider-backed or custom POI rows
- Adding undo toasts or a separate removed-items section
- Changing the selected day automatically after its last planned point is removed
- Adding a new database migration or changing the `TripPoiRecord` type
- Introducing DOM interaction-test infrastructure; confirmation behavior remains a manual browser gate
- Fixing the pre-existing suggestion-refresh uniqueness risk for non-suggested rows

## Implementation Approach

Extend the existing POI transition service with a planned-only `removed` target and expose it through an action-style API route consistent with the assignment and bucket-list routes. The transition clears `day_id`, is idempotent for an already removed row, rejects other source states, and returns the normalized POI used by the current optimistic reconciliation path.

Extend custom-place creation to look up the deterministic source identity before insertion. If the matching owner-scoped row is removed and custom, update that row with current place metadata plus the requested bucket/day target and return it; otherwise preserve current insert behavior. On the client, add a focused confirmation dialog to planned cards and route confirmed removal through the existing per-POI mutation helper or the guest local-state path.

## Critical Implementation Details

### Data identity

Custom resurrection must compute the same deterministic source ID before deciding between update and insert. A matching removed custom row keeps its existing ID and suggestion rank, receives refreshed place metadata, and changes only to the validated requested target; an active matching row returns a conflict instead of creating or overwriting a duplicate.

### State sequencing

Close the confirmation flow and optimistically upsert `status: "removed"` with `dayId: null` through the existing per-item mutation path. Do not remove the row from the canonical array, reset `activeDay`, or roll back the full POI collection; those alternatives break recovery, focused-day continuity, or concurrent updates.

## Phase 1: Establish Removal and Recovery Contracts

### Overview

Add the owner-scoped server transition for planned-point removal and make custom-place creation safely resurrect a matching removed row. Lock both behaviors with focused domain and store tests before exposing the UI.

### Changes Required:

#### 1. Planned-to-removed domain transition

**File**: `src/lib/trip-poi-mutations.ts`

**Intent**: Extend the existing transition service instead of creating a parallel deletion service, preserving ownership checks, normalized rows, and one mutation model.

**Contract**: Add a `removed` target that writes `status: "removed"` and `day_id: null`. Accept `planned -> removed`, treat `removed -> removed` as an idempotent success, reject removal from suggested or bucket-list state with a conflict response, and allow the store update patch to include `removed`.

#### 2. Owner-scoped removal route

**File**: `src/pages/api/trips/[tripId]/pois/[poiId]/remove.ts`

**Intent**: Expose removal through the same authenticated action-route pattern as assignment and bucket-list transitions.

**Contract**: Add `POST` handling with the established `401`, `404`, `503`, domain error, and normalized `{ poi }` response conventions. The route passes the current user, trip ID, POI ID, and `removed` target into the shared transition service.

#### 3. Custom-place resurrection

**File**: `src/lib/trip-custom-poi.ts`

**Intent**: Let a tourist re-pin a previously removed custom place without violating the deterministic source identity or unique database constraint.

**Contract**: Extend the store with trip-scoped lookup and update operations for the computed custom source ID. After ownership, input, coordinate, and day validation, update a matching removed custom row to the requested target while retaining its ID and suggestion rank; reject a matching active row as a conflict; insert only when no match exists.

#### 4. Create-route compatibility

**File**: `src/pages/api/trips/[tripId]/pois/index.ts`

**Intent**: Preserve the existing custom-place request shape while allowing the domain result to report active-row conflicts and successful resurrection.

**Contract**: Keep the current JSON payload and `{ poi }` success response. Forward the expanded custom-place domain status without changing suggested-POI materialization behavior.

#### 5. Domain, route, and persistence regression tests

**Files**: `src/lib/trip-poi-mutations.test.ts`, `src/lib/trip-custom-poi.test.ts`, `src/pages/api/trips/trip-poi-action-routes.test.ts`

**Intent**: Prove removal boundaries and resurrection behavior without adding new test infrastructure.

**Contract**: Cover planned removal, `day_id` clearing, removed idempotency, invalid source-state conflict, foreign trip/POI rejection, failed writes, removed-custom resurrection into bucket-list and a valid day, retained ID/rank, active duplicate conflict, and store query/update contracts. Add a source-contract assertion that the remove route preserves the established authentication, configuration, parameter, shared-service delegation, and normalized response pattern.

### Success Criteria:

#### Automated Verification:

- Focused mutation, custom-place, and route tests pass: `npm run test -- src/lib/trip-poi-mutations.test.ts src/lib/trip-custom-poi.test.ts src/pages/api/trips/trip-poi-action-routes.test.ts`
- The route contract test proves removal delegates to the shared owner-scoped transition service.
- Custom-place tests prove a removed matching row is updated rather than duplicated and an active match is rejected.

**Implementation Note**: After completing this phase and all automated verification passes, pause here before proceeding to the client phase.

---

## Phase 2: Deliver Confirmed, Synchronized Removal

### Overview

Add the planned-card confirmation dialog, connect persisted and guest removal to canonical POI state, and verify immediate timeline/map synchronization, contextual rollback, recovery, and responsive behavior.

### Changes Required:

#### 1. Planned-card confirmation flow

**Files**: `src/components/trips/TripPlannerPoiCard.tsx`, `src/components/trips/TripPoiRemoveDialog.tsx`

**Intent**: Make removal deliberate without interrupting unrelated planner interactions or exposing the action outside planned cards.

**Contract**: Add a destructive remove action only for `context === "planned"`. The focused dialog names the attraction, provides cancel and confirm actions, uses existing Radix dialog primitives, and calls the supplied removal callback only after confirmation. Pending state prevents duplicate submission.

#### 2. Canonical persisted and guest removal

**File**: `src/components/trips/TripPlanningShell.tsx`

**Intent**: Reuse the shared shell's per-POI optimistic pipeline so every schedule and map surface reacts to one state transition.

**Contract**: Thread `onRemovePlanned` into planned cards. For persisted trips, optimistically upsert `status: "removed"` and `dayId: null`, call the removal route, reconcile its returned POI, and roll back only the failed item with inline error text. For guest trips, apply the equivalent local transition. Preserve `activeDay`, map filters, and unrelated in-flight mutations.

#### 3. Guest removal parity

**Files**: `src/lib/guest-trip-state.ts`, `src/lib/guest-trip-state.test.ts`

**Intent**: Keep the public demo representative of the persisted planner and retain edits across reloads in the current browser.

**Contract**: Extend the guest target model with `removed`, clear `dayId` on removal, and persist the resulting row through the existing `localStorage` array. Tests prove removed guest points are absent from timeline and map derivations.

#### 4. Shared-state removal regressions

**Files**: `src/lib/trip-workspace.test.ts`, `src/components/trips/TripPlanningShell.test.tsx`

**Intent**: Lock the existing selector behavior and shell wiring that make removal immediate across timeline, inline map, and fullscreen map.

**Contract**: Cover removed provider rows remaining in Discover, removed rows disappearing from focused/all-days map modes and day sections, last-point removal leaving an empty focused day, rollback restoring the original day and marker while preserving unrelated mutations, and source contracts for the planned-only dialog and persisted/guest branches.

### Success Criteria:

#### Automated Verification:

- Focused removal tests pass: `npm run test -- src/lib/trip-poi-mutations.test.ts src/lib/trip-custom-poi.test.ts src/pages/api/trips/trip-poi-action-routes.test.ts src/lib/trip-workspace.test.ts src/lib/guest-trip-state.test.ts src/components/trips/TripPlanningShell.test.tsx`
- Full repository tests pass: `npm run test`
- Lint passes: `npm run lint`
- Production build and Astro type validation pass: `npm run build`

#### Manual Verification:

- On desktop, cancelling the planned-card dialog leaves the card and marker unchanged; confirming removes both immediately.
- Removing the final point from the active day preserves that day and shows the existing empty timeline/map state in inline and fullscreen views.
- A forced request failure restores only the removed card and marker and displays its inline error.
- A removed provider attraction remains in Discover and can be returned to the bucket-list or assigned directly to a day.
- A removed custom place can be found and pinned again without a duplicate-row error, retaining one canonical database row.
- On mobile, persisted and guest-demo removal work across Plan, Discover, and Map views and guest removal survives reload.

**Implementation Note**: After automated verification passes, pause for human confirmation of the dialog, responsive behavior, failure rollback, and recovery flows before marking the change implemented.

---

## Testing Strategy

### Unit Tests:

- Exercise removal source-state rules, idempotency, ownership, day clearing, write failures, and normalized response payloads.
- Exercise deterministic custom identity lookup, resurrection, retained identity/rank, active duplicate conflict, and valid target handling.
- Exercise guest removal and workspace derivations for timeline, focused map, all-days map, Discover recovery, and per-item rollback.

### Integration Tests:

- Keep route wiring covered with a focused source-contract test and run the full Vitest suite.
- Use the production Astro build as the TypeScript and server-route integration gate.
- Do not introduce a browser component-testing dependency in this slice.

### Manual Testing Steps:

1. Open an authenticated trip with planned provider and custom attractions and select a populated day.
2. Open removal, cancel it, and verify no timeline or map state changes.
3. Confirm removal and verify immediate schedule, inline map, fullscreen map, count, and empty-day behavior.
4. Force the removal request to fail and verify per-item rollback and inline error handling.
5. Re-add the removed provider attraction from Discover and re-pin the removed custom place from search.
6. Repeat the removal flow in mobile Plan/Map views and in the guest demo, then reload to verify guest persistence.

## Performance Considerations

Removal remains an O(n) per-item array upsert followed by the existing deferred workspace/map selectors. Do not add a refetch, second state store, or full-array rollback. The confirmation dialog should mount only for the selected card interaction, and removal must preserve the existing under-100-ms perceived map update target for local state changes.

## Migration Notes

No migration is required because the database enum, TypeScript type, and row mapper already support `removed`. Custom resurrection works within the existing unique source identity and RLS policies. The existing suggestion-refresh RPC can still conflict with retained non-suggested provider rows; that pre-existing issue is recorded as a risk and remains outside this change.

## References

- Roadmap slice: `context/foundation/roadmap.md` (`S-04`)
- Product requirements: `context/foundation/prd.md` (`FR-006`, `FR-007`, `FR-008`)
- Accepted lesson: `context/foundation/lessons.md`
- Prerequisite plan: `context/changes/map-sync-and-day-filter/plan.md`
- Prior optimistic rollback review: `context/changes/bucket-list-and-day-assignment/reviews/impl-review.md`
- Shared planner shell: `src/components/trips/TripPlanningShell.tsx:101`
- POI mutation service: `src/lib/trip-poi-mutations.ts:41`
- Workspace selectors: `src/lib/trip-workspace.ts:59`
- Custom-place identity: `src/lib/trip-custom-poi.ts:58`
- Core schema and RLS: `supabase/migrations/20260624190000_create_trip_planning_core.sql:14`

## Progress

> Convention: `- [ ]` pending, `- [x]` done. Append ` - <commit sha>` when a step lands. Do not rename step titles.

### Phase 1: Establish Removal and Recovery Contracts

#### Automated

- [x] 1.1 Focused mutation, custom-place, and route tests pass: `npm run test -- src/lib/trip-poi-mutations.test.ts src/lib/trip-custom-poi.test.ts src/pages/api/trips/trip-poi-action-routes.test.ts`
- [x] 1.2 The route contract test proves removal delegates to the shared owner-scoped transition service
- [x] 1.3 Custom-place tests prove a removed matching row is updated rather than duplicated and an active match is rejected

### Phase 2: Deliver Confirmed, Synchronized Removal

#### Automated

- [x] 2.1 Focused removal tests pass: `npm run test -- src/lib/trip-poi-mutations.test.ts src/lib/trip-custom-poi.test.ts src/pages/api/trips/trip-poi-action-routes.test.ts src/lib/trip-workspace.test.ts src/lib/guest-trip-state.test.ts src/components/trips/TripPlanningShell.test.tsx`
- [x] 2.2 Full repository tests pass: `npm run test`
- [x] 2.3 Lint passes: `npm run lint`
- [x] 2.4 Production build and Astro type validation pass: `npm run build`

#### Manual

- [x] 2.5 On desktop, cancelling the planned-card dialog leaves the card and marker unchanged; confirming removes both immediately
- [x] 2.6 Removing the final point from the active day preserves that day and shows the existing empty timeline/map state in inline and fullscreen views
- [x] 2.7 A forced request failure restores only the removed card and marker and displays its inline error
- [x] 2.8 A removed provider attraction remains in Discover and can be returned to the bucket-list or assigned directly to a day
- [x] 2.9 A removed custom place can be found and pinned again without a duplicate-row error, retaining one canonical database row
- [x] 2.10 On mobile, persisted and guest-demo removal work across Plan, Discover, and Map views and guest removal survives reload
