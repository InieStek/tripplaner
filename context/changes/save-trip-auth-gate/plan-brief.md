# Save Guest Trips Behind Authentication - Plan Brief

> Full plan: `context/changes/save-trip-auth-gate/plan.md`

## What & Why

TripPlanner will turn an edited public demo into a durable trip owned by the authenticated user. Auth and RLS already exist; this plan completes the missing save bridge without rebuilding account management.

## Starting Point

Guests can edit a full NYC planner and keep POIs in browser storage. Save currently sends them through auth and back to the same demo, but no persisted trip is created. Existing persisted routes already derive ownership from the session and are protected by RLS.

## Desired End State

A guest starts Save, authenticates, returns to the same browser, and clicks Save again. The full canonical snapshot is validated and imported atomically into one owner-scoped trip, retries return the same trip, failures retain local work, and success redirects to `/trips/<id>`. The trip later appears on a minimal owned dashboard list.

## Key Decisions Made

| Decision            | Choice                                           | Why                                                                                        | Source |
| ------------------- | ------------------------------------------------ | ------------------------------------------------------------------------------------------ | ------ |
| Post-auth behavior  | Require a deliberate second Save click           | Avoids hidden writes during callback while preserving save intent.                         | Plan   |
| Import fidelity     | Full canonical snapshot                          | Persisted workspace must match suggested, bucket, planned, removed, and custom demo state. | Plan   |
| Missing local state | Block with explicit message                      | Never substitute and save the default demo on another device.                              | Plan   |
| Success destination | Redirect to `/trips/<id>`                        | Gives immediate proof that the trip is durable and editable.                               | Plan   |
| Duplicate handling  | Stable idempotent save key                       | Double clicks, callbacks, and retries must create one trip.                                | Plan   |
| Intent lifetime     | 24 hours                                         | Allows normal auth return without retaining stale intent indefinitely.                     | Plan   |
| Dashboard           | Minimal owned list                               | Makes saved trips discoverable without adding management scope.                            | Plan   |
| Failure recovery    | Retain snapshot and Retry                        | Network or persistence failure must not lose guest work.                                   | Plan   |
| Password auth       | Preserve as fallback                             | Avoids unrelated auth cleanup while Magic Link and Google remain primary.                  | Plan   |
| Redirect security   | Strict same-origin relative paths                | Closes open-redirect parser edge cases on the auth boundary.                               | Plan   |
| Day integrity       | Composite trip/day foreign key                   | Enforces same-trip assignment even for direct client writes.                               | Plan   |
| Test depth          | Current stack plus SQL contracts and manual auth | Matches repository patterns without adding Docker/CI infrastructure.                       | Plan   |

## Scope

**In scope:**

- versioned guest snapshot, 24-hour save intent, and strict auth return paths
- atomic owner-derived import with custom/day normalization and same-trip integrity
- authenticated second-click Save, retry, cleanup, redirect, and owner-only dashboard
- Magic Link, Google, password fallback, RLS, mobile, and failure verification

**Out of scope:**

- automatic callback save or default-demo save when local edits are unavailable
- auth/account rewrite, password removal, or rich dashboard management
- sharing, collaboration, roles, billing, profiles, or other account features
- local Supabase/Docker test harness
- implementation before PR `#11` merges

## Architecture / Approach

The browser stores a bounded, versioned envelope with a stable UUID save key. An authenticated JSON route validates and normalizes that untrusted snapshot, then invokes one `security invoker` RPC. The RPC derives ownership from `auth.uid()`, enforces idempotency, creates trip/days/POIs atomically, and maps planned POIs by day number. Existing middleware, auth routes, API checks, and RLS stay in place.

## Phases at a Glance

| Phase                            | What it delivers                                               | Key risk                                                      |
| -------------------------------- | -------------------------------------------------------------- | ------------------------------------------------------------- |
| 1. Save intent and auth security | Versioned storage, expiry, failure reporting, strict redirects | Storage fallback must never masquerade as the user's snapshot |
| 2. Atomic import and integrity   | RPC, validation, idempotency, same-trip constraint             | Day/custom normalization must preserve exact planner behavior |
| 3. Authenticated save UX         | Second-click save, retry, cleanup, persisted redirect          | Cleanup ordering must not lose work on failure                |
| 4. Dashboard and verification    | Owned trip list and complete quality gates                     | Listing must not widen into account/trip management           |

**Prerequisites:** PR `#11` / issue `#5` merged into `master`; Supabase migration access; Magic Link and Google provider configuration available for manual testing.

**Estimated effort:** ~5-7 focused sessions across 4 phases.

## Open Risks & Assumptions

- Magic Link can only recover the pending snapshot in the same browser; cross-device return is intentionally blocked.
- Browser privacy/quota restrictions can prevent safe intent persistence and must stop auth navigation.
- Existing database data is assumed to satisfy same-trip day relationships; migration preflight must verify this.
- SQL behavior is covered through contract tests and manual Supabase verification rather than a new local integration harness.
- `prd.md` documents the current auth-first persisted route while this slice completes the separately deferred demo-save flow; the plan treats the roadmap and issue `#6` save-time wording as authoritative for this delta.

## Success Criteria (Summary)

- Same-browser auth plus a second Save creates exactly one owned trip with the full edited demo state.
- Missing state, invalid payloads, failures, duplicate requests, and foreign access are handled without data loss or ownership leakage.
- Saved trips are discoverable on the owner's dashboard, and tests, lint, build, Magic Link, Google, RLS, and mobile checks pass.
