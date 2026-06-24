# TripPlanner Cloudflare Workers Deployment Plan

## Phase 1 - Local Readiness

- [ ] Confirm Node version matches `.nvmrc` (`22.14.0`) or another compatible Node 22 runtime.
- [ ] Install dependencies with `npm ci` if `node_modules` is absent or stale.
- [ ] Run `npm run lint`.
- [ ] Run `npm run build`.
- [ ] Run `npm run preview` and smoke-test the production build locally.
- [ ] Confirm `.env.example` still documents only placeholder values for `SUPABASE_URL` and `SUPABASE_KEY`.

Support steps:
- If `npm run build` fails on a Cloudflare runtime issue, check for Node-only APIs and confirm whether `nodejs_compat` is sufficient before adding dependencies.
- If local preview behaves differently from dev, debug against `npm run preview` first because Astro 6 uses the Cloudflare-like `workerd` path there.
- If Windows certificate or TLS issues recur, retry after confirming system certificate trust and document the fix in `context/foundation/lessons.md`.

## Phase 2 - Cloudflare Account And Worker Setup

- [ ] Confirm the Cloudflare account is ready and billing state is acceptable for Workers Free/paid limits.
- [ ] Confirm the Worker name is `tripplanner` in `wrangler.jsonc`.
- [ ] Keep `wrangler.jsonc` as the source of truth for Worker deployment config.
- [ ] Log in interactively once with `npx wrangler login`.
- [ ] Confirm `npx wrangler whoami` returns the expected Cloudflare account before deploying.
- [ ] Run `npx wrangler deploy --dry-run` after `npm run build` and confirm it exits before upload.
- [ ] Confirm the generated deploy config includes `ASSETS`; if Astro auto-adds `SESSION` KV or `IMAGES`, treat them as adapter-managed Cloudflare resources.

Support steps:
- If `wrangler login` cannot open a browser, use Wrangler's device/auth fallback if offered by the CLI.
- If multiple Cloudflare accounts are visible, stop and manually confirm the account before deployment.
- Do not use `npx wrangler pages deploy`; the current Astro 6 Cloudflare adapter path deploys through Workers.
- If dry-run shows generated `SESSION` or `IMAGES` bindings, do not remove them blindly; Astro Cloudflare may auto-provision them for sessions and image service behavior.

## Phase 3 - Secrets And External Integrations

- [ ] Add Worker secret `SUPABASE_URL` with `npx wrangler secret put SUPABASE_URL`.
- [ ] Add Worker secret `SUPABASE_KEY` with `npx wrangler secret put SUPABASE_KEY`.
- [ ] Add matching GitHub repository secrets only if CI build verification needs them.
- [ ] Confirm Supabase Auth redirect URLs include the deployed Cloudflare URL before testing auth.
- [ ] Confirm no production secret values are committed to `.env`, `.dev.vars`, README examples, or docs.

Support steps:
- If auth routes load but sign-in fails, verify Worker secrets first, then Supabase project URL/key, then Supabase Auth redirect URL settings.
- If a secret was entered incorrectly, re-run `npx wrangler secret put <NAME>`; do not write real values into `wrangler.jsonc`.
- If Supabase schema or auth config changes are needed, create a separate rollback note because Worker rollback will not revert Supabase state.

## Phase 4 - First Manual Deployment

- [ ] Run `npm run build` immediately before deployment.
- [ ] Deploy with `npx wrangler deploy`.
- [ ] Record the deployed URL.
- [ ] Record the deployed version ID from Wrangler output or `npx wrangler versions list --name tripplanner`.
- [ ] Confirm Cloudflare accepted or auto-provisioned adapter-managed `SESSION`, `IMAGES`, and `ASSETS` bindings.
- [ ] Keep production deploy manual until the first deploy and rollback procedure are verified.

Support steps:
- If deploy fails with account/project permission errors, verify `wrangler whoami` and the Cloudflare account permissions before changing config.
- If deploy fails because the Worker name is unavailable, choose one name, update `wrangler.jsonc`, and record the final name here.
- If deploy succeeds but static assets 404, verify `assets.directory` points to `./dist` and that `npm run build` created the expected output.
- If deploy fails on `SESSION` or `IMAGES` binding provisioning, check Cloudflare account permissions and plan availability before changing Astro adapter options.

## Phase 5 - Production Verification

- [ ] Open the deployed home page.
- [ ] Open `/auth/signin`.
- [ ] Open `/auth/signup`.
- [ ] Open `/dashboard` while signed out and confirm it redirects to sign-in.
- [ ] Complete a Supabase auth smoke test with a test account or Magic Link flow.
- [ ] Tail runtime logs with `npx wrangler tail tripplanner --format pretty` while hitting the app.
- [ ] Confirm no private trip data appears in public preview or test URLs.

Support steps:
- If pages render but client interactions fail, disable Cloudflare Auto Minify before debugging app code.
- If auth cookies do not persist, check deployed HTTPS URL, Supabase redirect settings, and cookie domain/path behavior.
- If runtime logs are empty, confirm the Worker name and Cloudflare account, then use the Cloudflare dashboard logs as a fallback.

## Phase 6 - Rollback And Recovery

- [ ] List versions with `npx wrangler versions list --name tripplanner`.
- [ ] Identify the previous known-good version ID.
- [ ] Document rollback command before the second production deploy:

  ```powershell
  npx wrangler rollback <VERSION_ID> --name tripplanner --message "rollback"
  ```

- [ ] Confirm the rollback scope is Worker code/assets only.
- [ ] For every future Supabase schema/data change, write a separate rollback note before deploying app code that depends on it.

Support steps:
- If rollback does not fix the issue, check Supabase config/data changes, external service outages, and Cloudflare account-level settings.
- If the deployed version list is confusing, stop and identify the timestamp and commit/source state before rolling back.
- Destructive actions such as deleting a Worker, rotating primary Supabase secrets, or dropping data stay human-only.

## Phase 7 - CI/CD Follow-Up

- [ ] Keep existing GitHub Actions as lint/build verification until manual deployment is stable.
- [ ] Add production deployment automation only after a scoped Cloudflare API token is created.
- [ ] Scope the token to this Worker deployment path only; do not grant DNS, billing, or unrelated Workers permissions.
- [ ] Require human approval for production deployment jobs.
- [ ] Keep GitHub secrets limited to CI needs: Cloudflare deploy token/account identifiers and Supabase build-time values.

Support steps:
- If CI builds pass locally but fail in GitHub, compare Node version, environment variables, and `npm ci` lockfile behavior.
- If automated deployment is added later, use `npx wrangler deploy` for Workers, not Pages commands.
- If branch previews become necessary, design them explicitly as separate Worker environments or a controlled preview workflow; do not assume Cloudflare Pages preview behavior for this Astro 6 SSR app.

## Deployment Record

- [ ] Cloudflare account confirmed:
- [ ] Worker name: `tripplanner`
- [ ] Adapter-managed bindings confirmed:
- [ ] First deployed URL:
- [ ] First deployed version ID:
- [ ] Supabase Auth redirect URL updated:
- [ ] Rollback version ID identified:
- [ ] Production deploy automation enabled:

## Sources Checked

- Astro Cloudflare adapter docs, checked June 24, 2026: `https://docs.astro.build/en/guides/integrations-guide/cloudflare/`
- Astro Cloudflare deploy guide, checked June 24, 2026: `https://docs.astro.build/en/guides/deploy/cloudflare/`
- Cloudflare Workers static assets docs, checked June 24, 2026: `https://developers.cloudflare.com/workers/static-assets/`
- Wrangler command docs, checked June 24, 2026: `https://developers.cloudflare.com/workers/wrangler/commands/`
