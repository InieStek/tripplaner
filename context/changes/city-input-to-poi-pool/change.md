---
change_id: city-input-to-poi-pool
title: City input produces a suggested attraction pool
status: implemented
created: 2026-06-24
updated: 2026-07-05
archived_at: null
---

## Notes

Derived from roadmap item S-01 in `context/foundation/roadmap.md`.

Implementation review on `2026-07-05` found that automated verification for this change is not complete yet:

- route-level integration tests for `GET /api/cities/search`, `POST /api/trips`, and `POST /api/trips/[tripId]/retry` are still pending
- `npm run lint` was not green in the current workspace during review
- `npm run build` and `npm run test` both failed in the current environment with `spawn EPERM`

Follow-up work is tracked in `context/changes/city-input-to-poi-pool/follow-ups/review-fixes.md`.

Scope note: this change now includes a read-only trip map preview and fullscreen map view for the city plus suggested POI pool. Interactive itinerary-to-map synchronization and day-based marker filtering are still intentionally deferred to later slices.
