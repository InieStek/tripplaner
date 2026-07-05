<!-- IMPL-REVIEW-REPORT -->
# Implementation Review: Suggested attractions become a bucket-list and day plan

- **Plan**: `context/changes/bucket-list-and-day-assignment/plan.md`
- **Scope**: Full plan review (Phase 1-2 of 2)
- **Date**: 2026-07-05
- **Verdict**: NEEDS ATTENTION
- **Findings**: 0 critical, 3 warnings, 0 observations

## Verdicts

| Dimension | Verdict |
|-----------|---------|
| Plan Adherence | WARNING |
| Scope Discipline | PASS |
| Safety & Quality | FAIL |
| Architecture | PASS |
| Pattern Consistency | PASS |
| Success Criteria | FAIL |

## Findings

### F1 - Failed optimistic rollback can discard other in-flight planner updates

- **Severity**: WARNING
- **Impact**: HIGH - architectural stakes; think carefully before deciding
- **Dimension**: Safety & Quality
- **Location**: `src/components/trips/TripPlannerWorkspace.tsx:111`, `src/components/trips/TripPlannerWorkspace.tsx:138`
- **Detail**: `mutatePoi()` snapshots the entire `pois` array before each request and, on failure, restores that full snapshot. If two different POIs are updated concurrently, a later failure on one request can roll back a successful optimistic or server-confirmed update from the other request. That breaks the phase-2 contract that a failed mutation should revert only the affected item.
- **Fix A Recommended**: Roll back only the failed POI by restoring that record from a per-POI previous-state snapshot instead of replacing the whole array.
  - Strength: Matches the plan's "affected POI only" rollback requirement and preserves unrelated successful edits.
  - Tradeoff: Requires threading previous-item state through the mutation helper instead of reusing the current full-array helper.
  - Confidence: HIGH - the bug follows directly from the current `setPois(previousPois)` rollback path.
  - Blind spot: No automated interaction test currently simulates overlapping requests on different POIs.
- **Fix B**: Serialize all planner mutations so only one request can be in flight at a time.
  - Strength: Avoids cross-request rollback races with a simpler state model.
  - Tradeoff: Regresses UX because unrelated POIs become mutually blocking.
  - Confidence: MEDIUM - it removes the race, but changes the intended per-item pending behavior.
  - Blind spot: I did not verify whether the product wants concurrent POI edits.
- **Decision**: FIXED (Fix A)

### F2 - Planned component extraction did not land; all trip-workspace UI stays in one large island

- **Severity**: WARNING
- **Impact**: MEDIUM - real tradeoff; pause to reason through it
- **Dimension**: Plan Adherence
- **Location**: `src/components/trips/TripPlannerWorkspace.tsx:73`
- **Detail**: Phase 2 explicitly planned "supporting trip-planning UI components under `src/components/trips/`" to keep the main workspace readable by extracting repeated primitives such as suggested cards, the day picker, bucket-list rows, and day sections. The implementation kept everything inside one `TripPlannerWorkspace` file instead. The feature works, but this is implementation drift from the agreed structure.
- **Fix A Recommended**: Extract the repeated card, picker, and day-section UI into focused sibling components under `src/components/trips/`.
  - Strength: Brings the implementation back in line with the plan and makes future planner slices less risky to edit.
  - Tradeoff: More files and prop plumbing for a feature that is currently still small enough to function as one island.
  - Confidence: HIGH - the plan called for this explicitly and the current file is already large.
  - Blind spot: I did not benchmark whether the team prefers fewer files in React islands of this size.
- **Fix B**: Keep the single island and amend the plan to accept the consolidated structure.
  - Strength: Avoids churn late in the slice when the user-facing behavior is already verified.
  - Tradeoff: Leaves the plan as post-hoc documentation rather than the original implementation contract.
  - Confidence: MEDIUM - acceptable only if the team consciously prefers this structure.
  - Blind spot: Future planner slices may make this file harder to maintain than it appears today.
- **Decision**: FIXED (Fix A)

### F3 - Repo-level verification commands are still red, so the plan's automation gate is not fully satisfied

- **Severity**: WARNING
- **Impact**: LOW - quick decision; fix is obvious and narrowly scoped
- **Dimension**: Success Criteria
- **Location**: `N/A`
- **Detail**: During review, `npm run build` passed outside the sandbox, but the full verification set did not go green: `npm run lint` fails with 2423 repo-wide Prettier/CRLF errors across many unrelated files, and `npm run test` fails on a pre-existing assertion in `src/lib/trip-planning-service.test.ts:274` (`suggestionRank` expected `100`, received `1`). The planner-focused tests added in this change do pass (`15 passed`). This looks mostly pre-existing, but the plan's verification commands are still not all green.
- **Fix**: Decide whether to accept these existing repo failures as out of scope for this change or fix them before merge so the documented verification commands match reality again.
  - Strength: Makes the merge gate explicit instead of silently treating broken repo checks as "good enough."
  - Tradeoff: Fixing them may broaden scope beyond the planner slice.
  - Confidence: HIGH - the failures were reproduced during this review.
  - Blind spot: I did not audit every CRLF-affected file because the lint failure is repo-wide noise, not localized to this change.
- **Decision**: FIXED
