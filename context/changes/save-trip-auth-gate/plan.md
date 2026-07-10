# Save Guest Trips Behind Authentication Implementation Plan

## Overview

Complete roadmap slice `S-05` by turning the current public demo's browser-local edits into an authenticated, owner-scoped persisted trip. A guest can edit the NYC demo without signing in, choose Save, authenticate through Magic Link or Google, return to the same browser, click Save again, and land in the newly persisted `/trips/<id>` workspace without losing the canonical POI state.

The implementation will preserve the auth and ownership controls that already work. Its main responsibility is the missing save bridge: a versioned local snapshot, bounded server validation, an idempotent atomic import, recovery when authentication or persistence fails, and a minimal dashboard list for later access.

## Current State Analysis

- Middleware already hydrates the Supabase session for every request and protects `/dashboard` plus persisted `/trips/<id>` routes while intentionally leaving `/trips/new?mode=demo` public.
- Magic Link, Google OAuth, callback exchange, `next` propagation, password fallback, and cookie-backed SSR sessions are implemented.
- Normal trip creation and every persisted mutation derive ownership from `context.locals.user.id`; the trip page adds an explicit owner filter and Supabase RLS protects trips, days, and POIs.
- The public demo owns a full canonical POI array in the browser and persists edits to `localStorage`, but the storage format is an unversioned array with permissive validation.
- The guest Save dialog only sends users through auth and back to the demo. It never imports the edited snapshot, never creates a persisted trip, and cannot distinguish the original browser from a different device with no local state.
- Guest day and POI IDs are synthetic and cannot be inserted into persisted tables. Planned assignments must be remapped through trusted day numbers to newly generated `trip_days` UUIDs.
- The existing `create_trip_with_pois` RPC is atomic and owner-derived, but it writes all POIs as suggested and cannot preserve bucket-list, planned, removed, or custom state.
- The dashboard is currently a welcome/sign-out panel and does not list the current user's saved trips.

## Desired End State

A guest edits the public NYC demo and clicks Save. If unauthenticated, the app records a 24-hour save intent and presents Magic Link, Google, and the existing password fallback. Auth returns to the same demo without automatically persisting anything. The now-authenticated user clicks Save again, and the app imports the exact canonical snapshot through one idempotent operation.

The import validates and bounds all browser data, derives ownership from the session, remaps guest day assignments, preserves all POI states, normalizes custom identity, and creates the trip/days/POIs atomically. Duplicate clicks and retries return the same persisted trip. Success records the saved trip ID in the local envelope, clears only the pending intent, and redirects to `/trips/<id>`; failure retains the snapshot and offers Retry.

If the local snapshot is absent, expired, corrupt, or belongs to another browser, the app does not save the default demo silently. It shows an explicit recovery message. The dashboard lists only the current user's saved trips with city, dates, and a workspace link.

### Key Discoveries:

- The guest Save dialog currently returns auth to the unchanged demo route in `src/components/trips/GuestSaveDialog.tsx:19` and `src/pages/trips/new.astro:12`.
- Canonical guest POIs are hydrated and persisted in `src/components/trips/TripPlanningShell.tsx:101` and `src/components/trips/TripPlanningShell.tsx:149`.
- Guest storage accepts a loose POI array in `src/lib/guest-trip-state.ts:301`; this boundary must be treated as untrusted input.
- Normal creation already stamps the verified user ID in `src/pages/api/trips.ts:13` and `src/pages/api/trips.ts:45`.
- RLS ownership policies already cover all trip tables in `supabase/migrations/20260624190000_create_trip_planning_core.sql:97`.
- The existing atomic creation RPC derives the owner through `auth.uid()` in `supabase/migrations/20260625163000_create_trip_with_pois_rpc.sql:17`, but its POI contract is too narrow for guest import.
- `sanitizeNextPath` in `src/lib/auth-redirect.ts:1` rejects protocol-relative paths but still needs strict same-origin canonicalization for the auth boundary.
- GitHub issue `#6` identifies save-time gating as the scope and is blocked by issue `#5` / PR `#11`.

## What We're NOT Doing

- Rebuilding Supabase auth, session middleware, Magic Link, Google OAuth, or account management
- Removing the existing password fallback; Magic Link and Google remain the primary acceptance paths
- Automatically saving on auth callback or return; the authenticated user must click Save again
- Saving a fresh default demo when the original local snapshot is missing
- Adding sharing, collaboration, roles, billing, profile management, password reset, or account deletion
- Building a rich dashboard with search, sorting controls, deletion, duplication, or trip status workflows
- Replacing RLS with service-role writes or accepting `user_id` from the browser
- Adding a Docker/local-Supabase integration harness in this slice
- Expanding guest import beyond the existing NYC demo contract
- Starting implementation before PR `#11` / issue `#5` is merged into `master`

## Implementation Approach

Introduce a versioned guest snapshot envelope that contains a stable UUID save key, timestamps, canonical POIs, a nullable 24-hour save intent, and an optional persisted trip ID. Legacy POI arrays are read as a compatibility input and upgraded on the next successful write. Storage helpers return explicit failures instead of contradicting the UI's promise that edits are preserved.

Add an authenticated JSON import route backed by a pure validation/normalization service and one `security invoker` PostgreSQL RPC. The route supplies trusted demo trip/day metadata from server code, never trusts guest IDs or ownership fields, and sends normalized POIs keyed by day number. The RPC derives `user_id` from `auth.uid()`, returns the existing trip for a repeated `(user_id, save_key)`, otherwise creates the trip, days, and POIs in one transaction.

Harden database integrity in the same migration: add the nullable client save key with owner-scoped uniqueness and replace the standalone `day_id` relationship with a composite same-trip foreign key. Existing API/service ownership checks and RLS remain defense in depth.

## Critical Implementation Details

### Snapshot identity and lifecycle

The save key is created once per guest snapshot and survives edits, auth redirects, reloads, and retries. A pending intent expires after 24 hours without deleting the edited snapshot. Successful import stores `savedTripId` and clears the intent only after the server returns success; failed import must not mutate or clear the envelope.

### Day and custom-place normalization

The client may send synthetic guest IDs only as opaque local identifiers. Server normalization maps planned POIs to a bounded day number derived from the trusted demo-day table and rejects unknown assignments. Imported custom places receive the persisted custom-source identity contract based on the new trip ID, source metadata, and rounded coordinates so later remove/re-pin behavior reuses the same row.

### Atomicity and idempotency

The import RPC must perform idempotency lookup and creation inside one database transaction. Before the lookup, acquire a transaction-scoped advisory lock derived from `auth.uid()` and the save key so concurrent requests for one snapshot serialize. After the lock, return the existing owned trip when present; otherwise create the trip and its children. A unique `(user_id, client_save_key)` constraint remains the final concurrency guard. An unguarded lookup followed by insert is not acceptable because the losing request could raise `unique_violation` instead of returning the persisted trip ID. Multi-request trip/day/POI creation with compensating deletes is not acceptable for this flow.

## Phase 1: Establish Guest Save Intent and Auth Security

### Overview

Replace the loose guest POI storage boundary with a versioned, recoverable save envelope and harden auth return paths before persistence is introduced.

### Changes Required:

#### 1. Versioned guest snapshot envelope

**Files**: `src/lib/guest-trip-state.ts`, `src/lib/guest-trip-state.test.ts`

**Intent**: Give demo edits a stable identity and explicit save lifecycle that survives auth and retry without silently substituting fallback data.

**Contract**: Add a versioned envelope containing `snapshotId`, `updatedAt`, canonical `pois`, nullable `saveIntent`, and optional `savedTripId`. Provide bounded read/write, start-intent, expire-intent, mark-saved, and clear/reset helpers. Detect the legacy array format and upgrade it on the next write. Distinguish missing/corrupt/unavailable storage from a valid fallback render state.

#### 2. Save-intent UI contract

**Files**: `src/components/trips/GuestSaveDialog.tsx`, `src/components/trips/TripPlanningShell.tsx`

**Intent**: Record the user's intent before leaving for auth while preserving the current dialog and primary authentication choices.

**Contract**: The unauthenticated dialog's auth actions mark a 24-hour pending intent before navigation. Storage failure blocks navigation and displays a clear error. The dialog continues to preserve `next=/trips/new?mode=demo&save=pending`; no automatic import occurs on return.

#### 3. Strict auth return-path validation

**Files**: `src/lib/auth-redirect.ts`, `src/lib/auth-redirect.test.ts`

**Intent**: Close open-redirect parser edge cases at the auth boundary used by the new save flow.

**Contract**: Accept only canonical same-origin relative paths beginning with one forward slash. Reject protocol/host values, backslashes, control characters, encoded or normalized host-changing variants, and malformed input while preserving safe paths, queries, and fragments.

### Success Criteria:

#### Automated Verification:

- Guest storage tests cover envelope creation, legacy upgrade, bounded validation, missing/corrupt storage, write failure, 24-hour expiry, saved-trip marking, and cleanup ordering.
- Auth redirect tests cover safe `next` preservation plus protocol-relative, backslash, encoded, control-character, and malformed rejection cases.
- Focused Phase 1 tests pass: `npm run test -- src/lib/guest-trip-state.test.ts src/lib/auth-redirect.test.ts src/components/trips/TripPlanningShell.test.tsx`

#### Manual Verification:

- Starting Save as a guest records pending intent before Magic Link, Google, or password navigation.
- Reloading the same browser preserves edits and pending intent; expiry removes only the intent, not the edits.
- A simulated storage write failure keeps the user in the demo and explains that auth cannot safely continue.

**Implementation Note**: Pause after automated checks for manual confirmation of storage and auth-navigation behavior.

---

## Phase 2: Add Atomic Import and Ownership Integrity

### Overview

Create the database and server contracts that convert one validated guest snapshot into exactly one owner-scoped persisted trip.

### Changes Required:

#### 1. Import and relational-integrity migration

**File**: `supabase/migrations/<timestamp>_import_guest_trip_atomically.sql`

**Intent**: Make ownership, idempotency, same-trip day assignment, and all-or-nothing creation database invariants rather than route conventions.

**Contract**: Add nullable `trips.client_save_key uuid`, an owner-scoped unique constraint, the required unique parent key on `trip_days`, and a composite `(trip_id, day_id)` foreign key from POIs to days after a preflight consistency check. Preserve the current day-deletion behavior with `ON DELETE SET NULL (day_id)`, which clears only the nullable child `day_id` and leaves the required `trip_id` unchanged; confirm the deployed PostgreSQL version supports column-subset `SET NULL` before applying the migration and do not silently substitute different delete semantics. Add a `security invoker` import RPC that requires `auth.uid()`, acquires a transaction-scoped advisory lock for the owner/save-key pair before its idempotency lookup, returns an existing owned trip for the same save key, creates a supplied trip ID otherwise, maps normalized day numbers to inserted day UUIDs, validates supported POI statuses, and returns the persisted trip ID atomically.

#### 2. Guest import validation and normalization

**Files**: `src/lib/guest-trip-import.ts`, `src/lib/guest-trip-import.test.ts`

**Intent**: Keep the route thin and ensure browser storage never crosses into SQL without strict domain validation.

**Contract**: Validate envelope version, UUID save key, intent age, maximum item count and payload size, numeric coordinates/ranks, allowed statuses, unique source identities, and planned day assignments. Ignore client ownership and persisted IDs. Build trusted trip/day metadata from the server demo fixture, remap planned points by day number, and normalize custom source identity using the generated persisted trip ID.

#### 3. Authenticated import route

**Files**: `src/pages/api/trips/import-demo.ts`, `src/pages/api/trips/trip-import-route.test.ts`

**Intent**: Expose one authenticated save boundary with consistent JSON errors and no partial writes.

**Contract**: Accept the versioned snapshot payload, require `context.locals.user`, create the SSR Supabase client, run domain validation, invoke the atomic RPC, and return `{ tripId }`. Use `401` for no session, `400` for invalid/tampered snapshot, `409` only for a genuine state conflict, `503` for missing configuration, and `500` for persistence failure. Never accept `userId` or owner data from JSON.

#### 4. Migration and ownership contract tests

**Files**: `src/lib/guest-trip-import.test.ts`, `src/pages/api/trips/trip-import-route.test.ts`, `src/trip-import-migration.test.ts`

**Intent**: Verify the critical SQL and route invariants using the repository's current test stack.

**Contract**: Assert session-derived ownership, `security invoker`, no service-role path, owner/save-key uniqueness, transaction-scoped owner/save-key locking before lookup, same-trip composite relation with `ON DELETE SET NULL (day_id)`, preservation of `trip_id` when a referenced day is deleted, atomic RPC structure, idempotent duplicate requests, full status preservation, day mapping, custom normalization, malformed/oversized rejection, and foreign/client-supplied owner rejection.

### Success Criteria:

#### Automated Verification:

- Import domain tests prove exact full-snapshot normalization, day remapping, custom identity, bounds, tamper rejection, and idempotent result handling.
- Route tests prove auth/config/error contracts and that no client owner field reaches the RPC.
- Migration contract tests prove `auth.uid()` ownership, owner/save-key uniqueness, composite same-trip integrity, day deletion clearing only `day_id`, supported statuses, and atomic return of one trip ID.
- Focused Phase 2 tests pass: `npm run test -- src/lib/guest-trip-import.test.ts src/pages/api/trips/trip-import-route.test.ts src/trip-import-migration.test.ts`

#### Manual Verification:

- The migration applies cleanly to a database containing existing trips, days, and POIs.
- Direct attempts to import without auth or associate a POI with another trip's day are rejected.
- Two simultaneous requests with one save key result in one owned persisted trip.

**Implementation Note**: Pause after database contract verification for manual migration and concurrency confirmation.

---

## Phase 3: Deliver Authenticated Save and Recovery UX

### Overview

Connect the browser envelope to the import route so signed-in users can deliberately save, retry safely, and enter the persisted workspace.

### Changes Required:

#### 1. Auth-aware demo page

**File**: `src/pages/trips/new.astro`

**Intent**: Let the demo distinguish guest, authenticated return, missing snapshot, expired intent, and already-saved states without protecting the public route.

**Contract**: Pass authenticated state and the `save=pending` return hint into the client shell. Keep the demo public. Server rendering must not read browser storage or auto-create a trip.

#### 2. Save, retry, and redirect state machine

**Files**: `src/components/trips/TripPlanningShell.tsx`, `src/components/trips/GuestSaveDialog.tsx`

**Intent**: Complete the save-time gate while keeping one canonical POI state and never clearing edits before persistence succeeds.

**Contract**: Guests use the auth dialog and record intent. Users returning from auth click Save again to submit the current valid envelope. If a user opens the public demo while already authenticated and no valid intent exists, that deliberate Save action first creates or refreshes the intent in storage and then submits the same envelope immediately; it must not require an artificial extra click. Show pending state, prevent duplicate clicks, retain snapshot and offer Retry on recoverable errors, block save with an explicit same-browser message when storage is unavailable, and redirect to `/trips/<id>` only after `{ tripId }` success. Mark `savedTripId` and clear intent before redirect; subsequent saves with the same snapshot open the same persisted trip.

#### 3. Save-flow regression tests

**Files**: `src/components/trips/TripPlanningShell.test.tsx`, `src/lib/guest-trip-state.test.ts`, `src/pages/trips/trip-page-shell.test.ts`

**Intent**: Lock the second-click auth behavior, cleanup ordering, missing-state protection, retry semantics, and canonical snapshot fidelity.

**Contract**: Cover guest intent creation, authenticated second click after auth return, already-authenticated first-click intent creation and submission, absent/corrupt/cross-device state, expired intent, double submit, network/server failure, idempotent success, mark-saved-before-redirect ordering, and no change to persisted planner ownership behavior.

### Success Criteria:

#### Automated Verification:

- Save-flow tests prove no automatic import on callback return, authenticated second-click submission after auth return, already-authenticated first-click intent creation and submission, duplicate-click suppression, retry without data loss, and redirect only after local saved-state update.
- Missing, corrupt, expired, and unavailable storage states never submit the default demo as if it were the user's snapshot.
- Focused Phase 3 tests pass: `npm run test -- src/lib/guest-trip-state.test.ts src/lib/guest-trip-import.test.ts src/components/trips/TripPlanningShell.test.tsx src/pages/api/trips/trip-import-route.test.ts`

#### Manual Verification:

- Magic Link and Google return to the edited demo in the same browser and require one deliberate second Save click.
- A Magic Link opened on another device shows that the original edits are unavailable and creates no trip.
- Import failure retains all edits and Retry reaches the same persisted trip without duplicates.
- Success redirects to the owned `/trips/<id>` workspace with suggested, bucket-list, planned, removed, and custom state preserved.

**Implementation Note**: Pause for manual authentication, cross-device, retry, and persisted-state confirmation.

---

## Phase 4: Add Owned Trips Dashboard and Final Verification

### Overview

Make saved trips discoverable after the initial redirect and run the complete ownership, auth, responsive, and regression gates.

### Changes Required:

#### 1. Minimal saved-trip list

**Files**: `src/pages/dashboard.astro`, `src/pages/dashboard.test.ts`

**Intent**: Give authenticated users a reliable way to return to saved trips without expanding into trip management.

**Contract**: Query only the current user's trips, ordered newest-first by `created_at desc` through the existing `(user_id, created_at desc)` index, and render city, formatted date range, and a link to `/trips/<id>`. Provide loading-independent server rendering, an empty state, and a failure state. Do not add delete, duplicate, search, filters, status actions, or parent-trip activity tracking.

#### 2. Ownership and navigation regression coverage

**Files**: `src/pages/dashboard.test.ts`, `src/pages/trips/trip-page-shell.test.ts`, `src/components/auth/auth-phase5.test.ts`

**Intent**: Confirm the new listing and save continuation do not weaken existing route protection or ownership boundaries.

**Contract**: Cover unauthenticated dashboard redirect, owner-scoped query, absence of foreign trip data, safe return paths for Magic Link/Google/password fallback, dashboard links, and persisted trip 404 behavior for a foreign owner.

### Success Criteria:

#### Automated Verification:

- Dashboard tests prove owner-only query behavior, newest-first rendering, links, empty state, and failure state.
- Full repository tests pass: `npm run test`.
- Lint passes: `npm run lint`.
- Production build and Astro type validation pass: `npm run build`.

#### Manual Verification:

- A saved trip appears on the current user's dashboard and opens the correct persisted workspace.
- Another authenticated user cannot read the trip by URL, dashboard query, direct table access, or mutation endpoint.
- Magic Link and Google complete the save flow on desktop and mobile; password fallback remains functional but secondary.
- Safe `next` paths survive auth while hostile redirect variants are rejected.
- The public demo remains fully editable without authentication and shows no regression in planner/map interactions.

**Implementation Note**: After all automated checks pass, pause for final human confirmation before marking the change implemented.

---

## Testing Strategy

### Unit Tests:

- Guest envelope versioning, legacy upgrade, storage failures, intent expiry, saved state, and cleanup ordering
- Snapshot validation bounds, statuses, coordinates, source uniqueness, day remapping, custom identity, and tamper rejection
- Idempotent import outcomes, domain error mapping, and strict auth redirect sanitization

### Integration Tests:

- Source/contract tests for the atomic SQL RPC, owner/save-key uniqueness, same-trip foreign key, and `security invoker` behavior
- Authenticated import-route contracts and dashboard owner-query contracts
- Full Vitest, ESLint, and Astro production build gates
- No new local Supabase/Docker harness in this slice

### Manual Testing Steps:

1. Edit suggested, bucket-list, planned, removed, and custom POIs in the public demo.
2. Start Save through Magic Link, return in the same browser, click Save again, and verify exact persisted state.
3. Repeat with Google and verify password fallback still works without becoming the primary path.
4. Open the Magic Link on another device/browser and verify no default demo is saved.
5. Force storage, network, validation, and RPC failures; verify edits remain and Retry is idempotent.
6. Trigger simultaneous or repeated save requests and verify one trip ID is returned.
7. Verify the trip appears only on its owner's dashboard and foreign reads/mutations fail.
8. Repeat the core save and dashboard flow at mobile widths.

## Performance Considerations

Bound snapshot size and POI count before parsing deeply or invoking SQL. The import is one request and one database transaction; do not refetch provider POIs during guest save. Dashboard queries only owner-scoped summary fields and orders by `created_at desc` on the existing owner/timestamp index. Client storage writes remain proportional to the bounded snapshot and should report quota failures rather than retry in a loop.

## Migration Notes

Implementation must start from `master` after PR `#11` is merged. Before running the migration, confirm that the deployed PostgreSQL version supports column-subset `ON DELETE SET NULL (day_id)`. The migration should preflight existing cross-trip day associations before replacing the current `day_id` foreign key and abort with a diagnostic if inconsistent data exists. Normal existing trips keep `client_save_key = null`; only imported guest snapshots use the owner-scoped idempotency key. Rollback must restore the original day foreign key only after removing the composite constraint and must not drop saved trip data.

## References

- Roadmap slice: `context/foundation/roadmap.md` (`S-05`)
- Product requirements: `context/foundation/prd.md` (`FR-001`, `FR-004`, Access Control)
- GitHub issue: `#6`
- Prerequisite GitHub issue / PR: `#5` / `#11`
- Accepted lesson: `context/foundation/lessons.md`
- Session middleware: `src/middleware.ts:5`
- Guest snapshot state: `src/lib/guest-trip-state.ts:239`
- Guest Save dialog: `src/components/trips/GuestSaveDialog.tsx:19`
- Shared planning shell: `src/components/trips/TripPlanningShell.tsx:101`
- Auth callback: `src/pages/api/auth/callback.ts:6`
- Redirect validation: `src/lib/auth-redirect.ts:1`
- Existing trip creation: `src/pages/api/trips.ts:13`
- Existing atomic RPC: `supabase/migrations/20260625163000_create_trip_with_pois_rpc.sql:17`
- Core ownership and RLS migration: `supabase/migrations/20260624190000_create_trip_planning_core.sql:97`

## Progress

> Convention: `- [ ]` pending, `- [x]` done. Append ` - <commit sha>` when a step lands. Do not rename step titles.

### Phase 1: Establish Guest Save Intent and Auth Security

#### Automated

- [x] 1.1 Guest storage tests cover envelope creation, legacy upgrade, bounded validation, missing/corrupt storage, write failure, 24-hour expiry, saved-trip marking, and cleanup ordering
- [x] 1.2 Auth redirect tests cover safe `next` preservation plus protocol-relative, backslash, encoded, control-character, and malformed rejection cases
- [x] 1.3 Focused Phase 1 tests pass: `npm run test -- src/lib/guest-trip-state.test.ts src/lib/auth-redirect.test.ts src/components/trips/TripPlanningShell.test.tsx`

#### Manual

- [x] 1.4 Starting Save as a guest records pending intent before Magic Link, Google, or password navigation
- [x] 1.5 Reloading the same browser preserves edits and pending intent; expiry removes only the intent, not the edits
- [x] 1.6 A simulated storage write failure keeps the user in the demo and explains that auth cannot safely continue

### Phase 2: Add Atomic Import and Ownership Integrity

#### Automated

- [x] 2.1 Import domain tests prove exact full-snapshot normalization, day remapping, custom identity, bounds, tamper rejection, and idempotent result handling
- [x] 2.2 Route tests prove auth/config/error contracts and that no client owner field reaches the RPC
- [x] 2.3 Migration contract tests prove `auth.uid()` ownership, owner/save-key uniqueness, composite same-trip integrity, day deletion clearing only `day_id`, supported statuses, and atomic return of one trip ID
- [x] 2.4 Focused Phase 2 tests pass: `npm run test -- src/lib/guest-trip-import.test.ts src/pages/api/trips/trip-import-route.test.ts src/trip-import-migration.test.ts`

#### Manual

- [x] 2.5 The migration applies cleanly to a database containing existing trips, days, and POIs
- [x] 2.6 Direct attempts to import without auth or associate a POI with another trip's day are rejected
- [x] 2.7 Two simultaneous requests with one save key result in one owned persisted trip

### Phase 3: Deliver Authenticated Save and Recovery UX

#### Automated

- [x] 3.1 Save-flow tests prove no automatic import on callback return, authenticated second-click submission after auth return, already-authenticated first-click intent creation and submission, duplicate-click suppression, retry without data loss, and redirect only after local saved-state update
- [x] 3.2 Missing, corrupt, expired, and unavailable storage states never submit the default demo as if it were the user's snapshot
- [x] 3.3 Focused Phase 3 tests pass: `npm run test -- src/lib/guest-trip-state.test.ts src/lib/guest-trip-import.test.ts src/components/trips/TripPlanningShell.test.tsx src/pages/api/trips/trip-import-route.test.ts`

#### Manual

- [x] 3.4 Magic Link and Google return to the edited demo in the same browser and require one deliberate second Save click
- [x] 3.5 A Magic Link opened on another device shows that the original edits are unavailable and creates no trip
- [x] 3.6 Import failure retains all edits and Retry reaches the same persisted trip without duplicates
- [x] 3.7 Success redirects to the owned `/trips/<id>` workspace with suggested, bucket-list, planned, removed, and custom state preserved

### Phase 4: Add Owned Trips Dashboard and Final Verification

#### Automated

- [x] 4.1 Dashboard tests prove owner-only query behavior, newest-first rendering, links, empty state, and failure state
- [x] 4.2 Full repository tests pass: `npm run test`
- [x] 4.3 Lint passes: `npm run lint`
- [x] 4.4 Production build and Astro type validation pass: `npm run build`

#### Manual

- [x] 4.5 A saved trip appears on the current user's dashboard and opens the correct persisted workspace
- [x] 4.6 Another authenticated user cannot read the trip by URL, dashboard query, direct table access, or mutation endpoint
- [x] 4.7 Magic Link and Google complete the save flow on desktop and mobile; password fallback remains functional but secondary
- [x] 4.8 Safe `next` paths survive auth while hostile redirect variants are rejected
- [x] 4.9 The public demo remains fully editable without authentication and shows no regression in planner/map interactions
