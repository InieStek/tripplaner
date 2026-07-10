---
change_id: save-trip-auth-gate
title: Save guest trips behind authentication
status: impl_reviewed
created: 2026-07-10
updated: 2026-07-10
archived_at: null
---

## Notes

Derived from roadmap item `S-05` in `context/foundation/roadmap.md` and GitHub issue `#6`.

This change completes the save-time auth gate by importing the edited public demo into an owner-scoped persisted trip after authentication. It preserves the existing Magic Link, Google, password fallback, session middleware, API ownership checks, and RLS foundation instead of rebuilding account management.
