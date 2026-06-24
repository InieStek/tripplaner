---
project: tripplanner
researched_at: 2026-06-24T00:00:00+02:00
recommended_platform: Cloudflare Workers with Static Assets
runner_up: Vercel
context_type: mvp
tech_stack:
  language: TypeScript
  framework: Astro 6 + React 19
  runtime: Cloudflare Workers / workerd
---

## Recommendation

**Deploy on Cloudflare Workers with Static Assets.**

TripPlanner already uses `@astrojs/cloudflare`, `wrangler`, Supabase as an external auth/database provider, and a Cloudflare deployment target in `context/foundation/tech-stack.md`. Fresh research on June 24, 2026 found that Astro 6 with `@astrojs/cloudflare` v13+ should deploy SSR apps to Cloudflare Workers, not Cloudflare Pages, because Pages support was removed from the Cloudflare adapter. Cloudflare Workers best matches the interview constraints: no persistent processes, global users, cost and developer experience both important, existing Cloudflare familiarity, and external managed services acceptable.

## Platform Comparison

| Platform | CLI-first | Managed/serverless | Agent-readable docs | Stable deploy API | MCP / integration | Total |
|---|---|---|---|---|---|---|
| Cloudflare Workers with Static Assets | Pass | Pass | Pass | Pass | Pass | 5/5 |
| Vercel | Pass | Pass | Pass | Pass | Pass | 5/5 |
| Netlify | Pass | Pass | Pass | Partial | Pass | 4.5/5 |
| Railway | Pass | Partial | Pass | Partial | Pass | 4/5 |
| Fly.io | Pass | Partial | Pass | Pass | Fail | 3.5/5 |
| Render | Pass | Partial | Pass | Partial | Pass | 3.5/5 |

Cloudflare, Vercel, and Netlify all score well for this MVP. Cloudflare wins because the scaffold already targets the Cloudflare Workers runtime, official Astro guidance for Astro 6 points Workers deployments through Wrangler, Workers static asset requests are free/unlimited, and Cloudflare publishes agent-readable documentation plus MCP resources. Vercel and Netlify remain strong, but both require replacing the Cloudflare adapter and changing runtime assumptions. Railway, Render, and Fly.io are better when the app needs always-on containers, co-located services, or persistent processes; those are not current TripPlanner requirements.

### Shortlisted Platforms

#### 1. Cloudflare Workers with Static Assets (Recommended)

Best alignment with the current starter, global latency requirement, zero/low paid infrastructure goal, and current Astro 6 adapter behavior. Wrangler covers deploy, logs, version listing, and rollback. Supabase remains the external data/auth layer.

#### 2. Vercel

Excellent Astro support, CLI, rollback/log tooling, and Vercel MCP beta. The gap is migration: this repo would need the Vercel Astro adapter and changed runtime assumptions.

#### 3. Netlify

Strong Astro support, Netlify CLI, deploy previews, agent-readable docs, and official MCP setup. The gap is migration away from the existing Cloudflare adapter plus weaker CLI rollback support.

## Anti-Bias Cross-Check: Cloudflare Workers with Static Assets

### Devil's Advocate - Weaknesses

1. Cloudflare runtime APIs differ from Node.js; Node-only libraries can fail or need replacement even with `nodejs_compat`.
2. Supabase remains external, so operations, incidents, and secrets are split across Cloudflare, Supabase, and GitHub.
3. Astro 6 Cloudflare environments are selected during build, so environment-specific deployments require separate builds instead of relying only on `wrangler deploy --env`.
4. Workers deployment does not provide the same branch-preview model as Cloudflare Pages; preview strategy must be explicit.
5. First-time account, token, custom domain, and Cloudflare Access setup may still require dashboard work.

### Pre-Mortem - How This Could Fail

Six months later, the deployment decision fails because the team treats Cloudflare Workers like a generic Node host. A new dependency assumes filesystem or long-running process behavior and passes local UI tests but fails in the Workers runtime. Secrets are copied inconsistently between local files, GitHub Actions, Cloudflare, and Supabase, so production auth breaks during a rotation. A rollback restores Worker code but does not roll back a Supabase schema or data change. The team also assumes Pages-style branch previews exist for the SSR app and shares unprotected preview URLs containing real trip data. The platform choice is still reasonable, but the operational boundary between app code, Cloudflare runtime, and Supabase state was not written down or checked before production changes.

### Unknown Unknowns

- Astro 6 with `@astrojs/cloudflare` v13+ removed Cloudflare Pages support for this adapter path; use Workers deploys through Wrangler.
- `astro preview` now runs the Cloudflare-like `workerd` path and is the local production-style smoke test after `astro build`.
- Worker rollbacks do not roll back Supabase schema, auth configuration, or stored trip data.
- Cloudflare Auto Minify can cause frontend behavior issues and should be disabled before debugging app code if hydration problems appear.
- Static asset traffic is free/unlimited, while dynamic Worker requests and logs are metered by Workers limits.

## Operational Story

- **Preview deploys**: Use manual pre-production Worker deploys or GitHub Actions preview environments only after the first production deploy path is proven. Do not assume Cloudflare Pages PR previews for this Astro 6 SSR app. Protect any preview that uses real itinerary data with Cloudflare Access or keep previews demo-data-only.
- **Secrets**: Store `SUPABASE_URL` and `SUPABASE_KEY` as Cloudflare Worker secrets with `npx wrangler secret put`. Mirror them in GitHub Actions secrets only for CI build checks. Keep Cloudflare API tokens scoped to this Worker and never commit real values.
- **Rollback**: Use `npx wrangler versions list --name tripplanner` to find versions and `npx wrangler rollback <VERSION_ID> --name tripplanner --message "rollback"` to revert Worker code. Treat Supabase schema/data changes as separate rollback plans.
- **Approval**: Agents may run read-only checks, lint/build/preview, logs, version listing, and non-production deploy rehearsals. A human approves production deploys, custom domains, token rotation, Cloudflare Access policy changes, and destructive Supabase changes.
- **Logs**: Use `npx wrangler tail tripplanner --format pretty` for runtime logs, GitHub Actions logs for CI failures, and Cloudflare dashboard logs only when CLI output is insufficient.

## Risk Register

| Risk | Source | Likelihood | Impact | Mitigation |
|---|---|---|---|---|
| Node-only package fails on Workers runtime | Devil's advocate | M | H | Prefer Web-standard APIs and verify `npm run build` plus `npm run preview` before merging platform-sensitive dependencies. |
| Supabase and Cloudflare config drift | Pre-mortem | M | M | Document env vars in `.env.example`; keep production values only in Cloudflare Worker secrets, Supabase, and GitHub Actions secrets. |
| Pages-specific deploy commands used by mistake | Research finding | M | H | Use `npx wrangler deploy`, not `npx wrangler pages deploy`, for the current Astro 6 Cloudflare adapter setup. |
| Environment-specific Worker deploy built with wrong env | Unknown unknowns | M | M | Build separately per Cloudflare environment; do not rely only on `wrangler deploy --env` for Astro 6. |
| Public previews expose private trip data | Unknown unknowns | M | H | Enable Cloudflare Access or keep previews demo-data-only before real user trip data exists. |
| Rollback misses database migration | Unknown unknowns | M | H | Pair every Supabase schema/data change with a rollback note before production deploy. |
| Local TLS/certificate trust breaks deploy tooling | Research finding | M | M | Use system CA flags where needed and document Windows setup if the issue recurs. |
| Long-running enrichment placed in request handler | Pre-mortem | L | M | Keep MVP curated POI data static or Supabase-backed; defer background jobs until explicitly needed. |

## Getting Started

1. Confirm local quality gates:

   ```powershell
   npm run lint
   npm run build
   npm run preview
   ```

2. Log in to Cloudflare with Wrangler:

   ```powershell
   npx wrangler login
   ```

3. Add Supabase secrets to the Worker:

   ```powershell
   npx wrangler secret put SUPABASE_URL
   npx wrangler secret put SUPABASE_KEY
   ```

4. Deploy the Worker:

   ```powershell
   npx wrangler deploy
   ```

5. Verify the deployed URL, auth routes, protected dashboard redirect, runtime logs, and rollback version list before adding CI production deploy automation.

## Out of Scope

The following were not evaluated in this research:
- Docker image configuration
- CI/CD production deployment automation
- Production-scale architecture such as multi-region HA or disaster recovery
