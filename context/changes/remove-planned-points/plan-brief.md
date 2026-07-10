# Remove Planned Attractions Cleanly - Plan Brief

> Full plan: `context/changes/remove-planned-points/plan.md`

## What & Why

TripPlanner will let tourists remove an attraction from a planned day after confirming the action. The removal must appear immediately in the day timeline and both map surfaces, while retaining a clear path to re-add provider-backed and custom places later.

## Starting Point

The implemented `S-03` workspace already keeps schedule and map state in one canonical POI array with per-item optimistic rollback. The storage model already includes a `removed` status, but there is no removal transition, API route, confirmation UI, guest behavior, or safe resurrection path for custom places.

## Desired End State

A tourist can remove a planned point without leaving the selected day. The card and marker disappear immediately, failures restore only that item with an inline error, provider attractions remain available in Discover, removed custom places can be pinned again, and the guest demo behaves the same way across reloads.

## Key Decisions Made

| Decision          | Choice                                     | Why                                                                     | Source   |
| ----------------- | ------------------------------------------ | ----------------------------------------------------------------------- | -------- |
| Action scope      | Planned cards only                         | Matches `FR-006` and prevents slice expansion into list management.     | Plan     |
| Safeguard         | Confirmation dialog                        | Makes a destructive itinerary action explicit.                          | Plan     |
| Persistence       | Soft-remove with cleared day               | Existing schema supports recovery without migration or hard deletion.   | Research |
| Provider recovery | Keep removed rows in Discover              | Reuses current controls and satisfies the PRD re-add workflow.          | Plan     |
| Custom recovery   | Resurrect matching removed row on re-pin   | Avoids unique-source conflicts while preserving soft-removal semantics. | Plan     |
| Guest behavior    | Full local-storage parity                  | Keeps the public demo representative of the real planning loop.         | Plan     |
| Active day        | Preserve empty selected day                | Maintains user context and avoids implicit navigation.                  | Plan     |
| Failure handling  | Per-item rollback with inline error        | Reuses the concurrency-safe mutation pattern accepted after `S-02`.     | Plan     |
| Verification      | Current focused unit and contract patterns | Covers domain behavior without adding test infrastructure.              | Plan     |

## Scope

**In scope:**

- planned-card remove action and accessible confirmation dialog
- owner-scoped planned-to-removed API transition
- immediate timeline, inline-map, and fullscreen-map synchronization
- per-item optimistic rollback and inline failure feedback
- provider re-add through Discover
- custom-place resurrection on re-pin
- guest-demo removal persisted in local storage
- focused tests plus full lint, test, and build gates

**Out of scope:**

- removal from suggested or bucket-list cards
- edit forms, undo toasts, or a removed-items screen
- hard deletion or schema changes
- automatic active-day navigation
- new DOM interaction-test infrastructure
- suggestion-refresh uniqueness redesign

## Architecture / Approach

The server extends the existing POI transition service and action-route pattern with a strict `removed` target. The shared React shell optimistically upserts the returned status, so existing selectors automatically remove the point from timeline and map views. Custom creation checks deterministic identity before insert and updates a matching removed row; guest mode applies the same transition to its local canonical array.

## Phases at a Glance

| Phase                             | What it delivers                                               | Key risk                                                              |
| --------------------------------- | -------------------------------------------------------------- | --------------------------------------------------------------------- |
| 1. Removal and recovery contracts | Secure removal endpoint plus safe custom resurrection          | Identity lookup must not overwrite an active custom row               |
| 2. Confirmed synchronized removal | Dialog, optimistic UI, guest parity, and complete verification | UI rollback and deferred selectors must not drift across map surfaces |

**Prerequisites:** `S-03` is implemented; the shared planner shell and map selectors remain canonical.

**Estimated effort:** ~2 focused implementation sessions across 2 phases.

## Open Risks & Assumptions

- The existing Discover selector is assumed to remain the recovery surface for removed provider attractions.
- Custom resurrection expands the current insert-only custom-place store and must preserve row identity and rank.
- The suggestion-refresh RPC can conflict with retained provider rows in non-suggested states; this pre-existing issue is outside `S-04`.
- Current source-contract tests do not exercise Radix dialog interaction, so cancel, focus, and responsive behavior require manual verification.
- Deferred schedule derivation may briefly trail canonical map state, but both continue to converge from one source of truth.

## Success Criteria (Summary)

- Confirmed removal immediately updates the selected day and both map modes without changing active-day context.
- Failed removal restores only the affected attraction and presents a contextual error.
- Provider, custom, authenticated, and guest recovery paths work without duplicate rows or reload-dependent state.
