---
bootstrapped_at: 2026-06-23T20:30:02.0559444+02:00
starter_id: 10x-astro-starter
starter_name: "10x Astro Starter (Astro + Supabase + Cloudflare)"
project_name: tripplanner
language_family: js
package_manager: npm
cwd_strategy: git-clone
bootstrapper_confidence: first-class
phase_3_status: ok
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
**Exit code**: 0
**Files moved**: 20
**Conflicts (.scaffold siblings)**: none
**.gitignore handling**: moved silently
**.bootstrap-scaffold cleanup**: deleted

Notes:
- Git clone used `git -c http.sslBackend=schannel` so Git used the Windows certificate store.
- `npm install` was retried with `NODE_OPTIONS=--use-system-ca` so Node/npm used the system certificate store.
- npm reported an engine warning: package `sitemap@9.0.1` requires npm `>=10.8.2`; current npm is `9.6.5`.

Moved top-level entries:

```text
.github
.husky
.vscode
node_modules
public
src
supabase
.env.example
.gitignore
.nvmrc
.prettierrc.json
astro.config.mjs
CLAUDE.md
components.json
eslint.config.js
package-lock.json
package.json
README.md
tsconfig.json
wrangler.jsonc
```

## Post-scaffold audit

**Tool**: `npm audit --json`
**Summary**: 0 CRITICAL, 6 HIGH, 10 MODERATE, 2 LOW
**Direct vs transitive**: direct packages flagged include `astro`, `@astrojs/check`, `supabase`, and `wrangler`; remaining findings are transitive.

#### CRITICAL findings

None.

#### HIGH findings

- `astro`: reflected XSS via unescaped slot name; host header SSRF in prerendered error page fetch; fix available.
- `devalue`: sparse array deserialization denial of service; fix available.
- `miniflare`: affected through `undici` and `ws`; fix available.
- `undici`: multiple advisories including TLS certificate validation bypass and WebSocket denial of service; fix available.
- `vite`: Windows path handling advisories; fix available.
- `ws`: memory disclosure and memory exhaustion denial of service advisories; fix available.

#### MODERATE findings

- `@astrojs/check` / `@astrojs/language-server` / `volar-service-yaml` / `yaml-language-server` chain: YAML tooling advisories; fix path may require a major downgrade according to npm.
- `@cloudflare/vite-plugin`: affected through `miniflare`, `wrangler`, and `ws`; fix available.
- `astro`: includes a moderate XSS advisory in addition to high findings; fix available.
- `js-yaml`: quadratic-complexity denial of service; fix available.
- `supabase` / `tar`: tar parser advisory; fix available.
- `undici`: additional moderate advisories; fix available.
- `wrangler`: affected through `esbuild` and `miniflare`; fix available.
- `yaml`: nested YAML stack overflow advisory; fix path may require changing `@astrojs/check`.

#### LOW / INFO findings

- `@babel/core`: arbitrary file read via source map comment; fix available.
- `esbuild`: arbitrary file read through development server on Windows; fix available.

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

Next: a future skill will set up agent context (CLAUDE.md, AGENTS.md). For now, the project is scaffolded and verified.

Build check:
- `npm run build` passed with `ASTRO_TELEMETRY_DISABLED=1`.
- The build logged a certificate warning while fetching Cloudflare `Request.cf` metadata, then fell back to a placeholder and completed.

Useful manual steps:
- `git init` if you have not already started your own repo history.
- Review the npm audit findings and decide whether to run `npm audit fix` after checking the impact.
- Consider updating npm to `>=10.8.2` to satisfy the `sitemap@9.0.1` engine warning.
