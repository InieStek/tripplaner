<!-- IMPL-REVIEW-REPORT -->

# Implementation Review: Remove Planned Attractions Cleanly

- **Plan**: `context/changes/remove-planned-points/plan.md`
- **Scope**: Full plan review (Phase 1-2 of 2)
- **Date**: 2026-07-10
- **Verdict**: APPROVED
- **Findings**: 0 critical, 1 warning, 0 observations

## Verdicts

| Dimension           | Verdict |
| ------------------- | ------- |
| Plan Adherence      | PASS    |
| Scope Discipline    | PASS    |
| Safety & Quality    | WARNING |
| Architecture        | PASS    |
| Pattern Consistency | PASS    |
| Success Criteria    | PASS    |

## Verification

- Phase 1 focused command passed: 25 tests across 3 files.
- Phase 2 focused command passed: 49 tests across 6 files.
- Full repository suite passed before triage: 98 tests across 20 files.
- Post-triage concurrency tests passed: 27 tests across the two affected domain files; the full suite then passed with 101 tests across 20 files.
- `npm run lint` passed with existing `astro-eslint-parser` compatibility notices only.
- `npm run build` passed with the existing sitemap configuration warning only.
- All six manual Phase 2 checks were confirmed by the user on 2026-07-10.

## Findings

### F1 - State-checked mutations are vulnerable to lost updates

- **Severity**: WARNING
- **Impact**: MEDIUM - real tradeoff; pause to reason through it
- **Dimension**: Safety & Quality
- **Location**: `src/lib/trip-poi-mutations.ts:88`, `src/lib/trip-poi-mutations.ts:107`, `src/lib/trip-custom-poi.ts:175`, `src/lib/trip-custom-poi.ts:185`, `src/lib/trip-custom-poi.ts:397`
- **Detail**: Removal and custom resurrection each read and validate the current POI status, then issue an update filtered only by `trip_id` and `id`. A concurrent request can change the row between those operations, after which the delayed update overwrites the newer state. Removal can therefore write `removed` after another request moved the attraction to `bucket_list`, and resurrection can overwrite a row already resurrected into a different target. RLS prevents cross-user access but does not prevent same-user races across tabs or retried requests.
- **Fix**: Convert both writes to compare-and-set operations by including the expected status in the update predicate: `status = planned` for removal and `status = removed` for resurrection. When no row matches, re-read the POI so removal can distinguish an idempotent already-removed result from a `409` conflict, and resurrection can report the state conflict. Add store and domain tests for conditional predicates and lost-update behavior.
  - Strength: Enforces the planned-only and removed-only invariants at the write boundary, closing the race without adding locks or transactions.
  - Tradeoff: Requires the shared mutation store to return enough conflict information and adds a re-read path for idempotent removal.
  - Confidence: HIGH - the validation and update are separate queries and neither update currently filters by expected status.
  - Blind spot: The race was established by code-path analysis rather than reproduced against a live Supabase instance.
- **Decision**: FIXED - both updates now use expected-status compare-and-set predicates, re-read the row after a lost race, and return idempotent success or `409` without overwriting the newer state.
