---
change_id: bucket-list-and-day-assignment
title: Suggested attractions become a bucket-list and day plan
status: impl_reviewed
created: 2026-07-05
updated: 2026-07-05
archived_at: null
---

## Notes

Derived from roadmap item `S-02` in `context/foundation/roadmap.md`.

This change plans the first interactive trip-planning workspace on top of the existing `S-01` persisted trip page. The selected scope keeps the current auth-first trip model and read-only map preview, while adding:

- explicit add-to-bucket-list actions from the suggested pool
- direct assignment to a specific day from either the suggested pool or the bucket-list
- immediate persistence for each action with optimistic UI rollback on failure
- a narrow performance pass on the create-to-workspace handoff so creating a new trip stays responsive as the planner grows

Map marker synchronization, active-day filtering, and remove flows remain deferred to later slices.
