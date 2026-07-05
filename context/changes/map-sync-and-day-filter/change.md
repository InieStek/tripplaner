---
change_id: map-sync-and-day-filter
title: Timeline state drives map markers and day filtering
status: implemented
created: 2026-07-05
updated: 2026-07-05
archived_at: null
---

## Notes

Derived from roadmap item `S-03` in `context/foundation/roadmap.md`.

This change turns the current read-only trip map into a synced planner surface. The selected scope keeps the existing static-tile map model and focuses on:

- sharing one client-side source of truth between timeline and map
- showing planned points on the map with an active-day filter plus `Show all days`
- keeping fullscreen and mobile map controls in sync with the same planner state
- adding minimal persisted custom places through a `search + pin` flow near the map
- preserving the existing `S-02` bucket-list/day assignment loop without pulling `S-04` remove flows forward

Map-library replacement, pan/zoom engine work, and route optimization remain deferred.
