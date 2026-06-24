---
bootstrapped_at: 2026-06-23T20:24:33.5408910+02:00
starter_id: 10x-astro-starter
starter_name: "10x Astro Starter (Astro + Supabase + Cloudflare)"
project_name: tripplanner
language_family: js
package_manager: npm
cwd_strategy: git-clone
bootstrapper_confidence: first-class
phase_3_status: failed
audit_command: "npm audit --json"
---

## Hand-off

```yaml
---
starter_id: 10x-astro-starter
package_manager: npm
project_name: tripplanner
hints:
  language_family: js
  team_size: solo
  deployment_target: cloudflare-pages
  ci_provider: github-actions
  ci_default_flow: auto-deploy-on-merge
  bootstrapper_confidence: first-class
  path_taken: standard
  quality_override: false
  self_check_answers: null
  has_auth: true
  has_payments: false
  has_realtime: false
  has_ai: false
  has_background_jobs: false
---
```

TripPlanner is a medium-scale responsive web app with a short 3-week after-hours MVP timeline, auth only when saving a trip, and a tight interactive planning loop where itinerary state and map markers must stay in sync. The recommended JavaScript/TypeScript starter, Astro + React + Supabase + Cloudflare, gives the project typed UI and API boundaries, built-in Supabase auth and PostgreSQL persistence, and a low-cost Cloudflare deployment path without adding booking, realtime collaboration, AI, payments, or background job complexity. GitHub Actions with auto-deploy-on-merge matches the solo shipping profile and keeps the bootstrap path straightforward.

## Pre-scaffold verification

| Signal | Value | Severity | Notes |
| --- | --- | --- | --- |
| npm package | not run | n/a | Starter uses git clone rather than an npm create package. |
| GitHub repo | not run | n/a | GitHub CLI (`gh`) is not installed on PATH. |

## Scaffold log

**Resolved invocation**: `git clone https://github.com/przeprogramowani/10x-astro-starter .bootstrap-scaffold && cd .bootstrap-scaffold && npm install`
**Strategy**: git-clone
**Exit code**: 1

**Stderr (last 20 lines)**:

```text
Cloning into '.bootstrap-scaffold'...
fatal: unable to access 'https://github.com/przeprogramowani/10x-astro-starter/': SSL certificate problem: unable to get local issuer certificate
```

**.bootstrap-scaffold left in place at**: not present after failed clone

## Post-scaffold audit

**Audit not run**: scaffold halted before project files were created; no project to audit.

## Hints recorded but not acted on

| Hint | Value |
| --- | --- |
| bootstrapper_confidence | first-class |
| quality_override | false |
| path_taken | standard |
| self_check_answers | null |
| team_size | solo |
| deployment_target | cloudflare-pages |
| ci_provider | github-actions |
| ci_default_flow | auto-deploy-on-merge |
| has_auth | true |
| has_payments | false |
| has_realtime | false |
| has_ai | false |
| has_background_jobs | false |

## Next steps

Resolve the local Git TLS certificate issue, then re-run `/10x-bootstrapper`.

Useful manual checks:
- Verify Git can reach GitHub over HTTPS with the system certificate store.
- Check whether a corporate proxy or antivirus TLS inspection certificate needs to be trusted by Git.
- Re-run the bootstrapper once `git clone https://github.com/przeprogramowani/10x-astro-starter` works normally.
