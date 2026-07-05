# City input produces a suggested attraction pool - Plan Brief

> Full plan: `context/changes/city-input-to-poi-pool/plan.md`

## What & Why

This change stabilizes the existing `S-01` trip-start flow rather than introducing it from scratch. The goal is to make the current auth-first, live-provider-based implementation reliable: a user should either reach a trip page with a usable suggested attraction pool or stay in the start flow with a clear error, but never end up with a partial new trip that has no initial value.

## Starting Point

The city/date form, NYC demo prefill, create route, retry route, and trip page already exist. The main gap is that creation currently persists a trip before POI fetch success is known, while the surrounding docs still describe a different product contract than the one the code is actually following.

## Desired End State

After this plan, the signed-in user journey is consistent and predictable: choose a city and dates, submit, and either land on a seeded trip page or see a clear form-level failure. External provider behavior is normalized behind one service boundary, failed create writes are cleaned up so no partial new trip survives, and the docs record the implemented slice behavior without silently redefining the entire product contract.

## Key Decisions Made

| Decision | Choice | Why | Source |
| --- | --- | --- | --- |
| Auth boundary | Keep auth-first | Matches the current ownership model and avoids adding anonymous draft state in this slice | Plan |
| POI source | Keep live OSM providers | Preserves the current implementation direction without adding curated data maintenance now | Plan |
| Destination coverage | Any city, best effort | Fits the current autocomplete and live-fetch model with the smallest product correction | Plan |
| Failed initial POI fetch | Abort trip creation | Prevents low-value partial trips from being created in the first place | Plan |
| Rollback strategy | Delete newly created trip on write failure | Gives the route an explicit cleanup path using existing FK cascades | Plan |
| Retry policy | One automatic retry inside the service layer | Keeps create and retry flows aligned without introducing background jobs | Plan |
| Demo path | Prefilled create flow | Reuses the same trip-creation contract instead of maintaining a separate demo system | Plan |
| Docs alignment | Record deviation, do not fully re-baseline PRD | Keeps this slice lean while still making the implementation truth visible | Plan |
| Automated testing | Add a lightweight test harness, keep UI smoke manual | Fits the current repo baseline without pulling in full browser E2E scope | Plan |

## Scope

**In scope:** stabilize create/retry behavior, add a provider/service boundary, normalize provider failures, define rollback cleanup for failed writes, add a lightweight automated test harness, update user-facing copy, and record implementation deviations in foundation docs.

**Out of scope:** anonymous drafts, curated POI datasets, async jobs, bucket-list flows, day assignment, map sync, and schema redesign beyond the existing trip-planning core.

## Architecture / Approach

The high-level approach is to keep the current Astro + Supabase flow, but move external city/POI provider behavior behind a small internal service contract. The create route and retry route both use that service, while persistence only happens after a usable POI pool is available for initial creation.

## Phases at a Glance

| Phase | What it delivers | Key risk |
| --- | --- | --- |
| 1. Stabilize the create and retry contract | No partial new trip survives failed initial POI seeding | Tightening persistence flow without breaking the current trip page path |
| 2. Introduce a provider boundary and normalize external failures | Shared retry and failure semantics across create, retry, and search | Adding useful structure without overbuilding a larger domain layer |
| 3. Align the UI copy and foundation docs with the actual slice contract | Code and docs describe the same behavior | Missing a contradiction between implementation and planning artifacts |

**Prerequisites:** existing trip-planning schema remains the baseline; live OSM-backed provider access remains available.
**Estimated effort:** ~2-3 implementation sessions across 3 phases.

## Open Risks & Assumptions

- Live provider quality remains variable across cities; this plan clarifies and contains that risk rather than removing it.
- Initial create should not persist a new trip on empty POI results, so implementation must avoid accidental partial writes.
- Foundation doc updates are intentionally scoped to factual alignment, not broader product reprioritization.

## Success Criteria (Summary)

- Signed-in users only reach a new trip page when a non-empty initial suggested POI pool exists.
- Provider failures and empty POI outcomes are handled clearly and consistently across create and retry flows.
- The codebase and foundation docs describe the same `city-input-to-poi-pool` contract.
