# TripPlanner Cloudflare Workers Deployment Plan

## Phase 0 - Pre-Flight Environment Verification

- [x] Node 22 runtime available for deployment checks via ignored local toolchain: `.tools/node-v22.14.0-win-x64/node.exe`.
- [x] `.gitignore` excludes `.tools/` so the local Node runtime is not committed.
- [x] Project dependencies are present in `node_modules`.
- [x] Supabase CLI is available: `npx supabase --version` returned `2.98.2`.
- [x] Wrangler CLI is available: `npx wrangler --version` returned `4.104.0`.
- [x] Cloudflare auth is confirmed with `NODE_OPTIONS=--use-system-ca`: `npx wrangler whoami` returned the expected account.
- [x] Production build passed using Node `22.14.0`.
- [x] Non-deploying Cloudflare dry run passed: `npx wrangler deploy --dry-run`.
- [x] Dry run confirmed adapter-managed bindings: `SESSION`, `IMAGES`, and `ASSETS`.
- [x] Docker/local Supabase decision recorded: Docker Desktop is installed but daemon is not running, so Phase 0 proceeds with hosted Supabase for production smoke testing and skips local Supabase.

Support notes:
- The active system Node remains `v24.14.1`; use the project-local Node 22 runtime for build verification until a system Node version manager is installed.
- Wrangler connectivity requires the system CA workaround in this environment:

  ```powershell
  $env:NODE_OPTIONS = "--use-system-ca"
  npx wrangler whoami
  ```

- Node 22.14.0 does not accept `--use-system-ca`; use system Node plus `NODE_OPTIONS=--use-system-ca` for Wrangler network calls, and use the project-local Node 22 runtime for `npm run build`.
- `npm run build` still prints the known certificate warning while fetching `Request.cf`, but the build completes successfully.

## Prerequisites - CLI And Account Setup

- [x] Confirm Node.js is available and compatible with this repo:

  ```powershell
  node --version
  npm --version
  ```

- [x] Install project dependencies before using local CLIs:

  ```powershell
  npm ci
  ```

- [x] Use project-local CLIs through `npx`; do not require global installs:

  ```powershell
  npx wrangler --version
  npx supabase --version
  ```

- [x] Confirm Docker Desktop or another Docker-compatible runtime is available if local Supabase is needed:

  ```powershell
  docker --version
  docker info
  ```

- [x] Confirm access to the target Cloudflare account before production deploy.
  - Result: `wrangler whoami` confirmed account `Michal001d9@gmail.com's Account` (`3e40fab8e464c4e0b2138e34b39b86cf`).
- [x] Confirm access to the target Supabase organization/project before production auth testing.
  - Result: Supabase CLI listed project `TripPlanner` with ref `jkldjcnvbstvmgbjcsub`.

Support steps:
- If `npx supabase` fails, run `npm ci` again; the Supabase CLI is already listed as a dev dependency.
- If Docker is not running, hosted Supabase can still be used for deployment, but local Supabase smoke tests must be skipped and recorded.
- If PowerShell blocks command execution, retry from a normal PowerShell session outside restricted shells before changing project config.

## Prerequisites - Cloudflare CLI Configuration

- [x] Authenticate Wrangler interactively:

  ```powershell
  npx wrangler login
  ```

- [x] Verify the active Cloudflare account:

  ```powershell
  npx wrangler whoami
  ```

- [x] Confirm `wrangler.jsonc` names the production Worker `tripplanner`.
- [x] Confirm the deployment command is Workers-based:

  ```powershell
  npx wrangler deploy --dry-run
  ```

- [x] For later CI automation, create a scoped Cloudflare API token only after the manual deploy succeeds.
  - Result: intentionally deferred; not needed for the first manual deployment.

Support steps:
- If `wrangler login` opens the wrong browser/profile, complete login manually and rerun `npx wrangler whoami`.
- If multiple Cloudflare accounts are listed, stop and record the exact account before deploying.
- If `npx wrangler deploy --dry-run` reports `SESSION`, `IMAGES`, or `ASSETS` bindings, keep them unless a later implementation deliberately changes Astro Cloudflare adapter options.
- If the CI token is created later, limit it to this Worker deployment path; do not grant DNS, billing, or unrelated Worker permissions.

## Prerequisites - Supabase Configuration

- [x] Decide whether the current Phase 3 work uses hosted Supabase or the local Supabase stack first.
  - Decision: local Supabase first for auth-flow alignment and local validation.
  - Constraint: hosted Supabase is still required before any production Cloudflare smoke testing.
  - Constraint: local Supabase is useful before deploy, but it is not reachable from Cloudflare Workers production.
- [x] For hosted Supabase, create or select the `tripplanner` Supabase project.
  - Result: selected hosted project `TripPlanner` with project ref `jkldjcnvbstvmgbjcsub`.
- [x] In Supabase Dashboard, copy the project URL and the anon/publishable browser-safe key.
  - Result: derived hosted URL `https://jkldjcnvbstvmgbjcsub.supabase.co` from the project ref and retrieved available API keys via Supabase CLI.
- [x] Do not use the Supabase service-role key for `SUPABASE_KEY`.
  - Decision: use the hosted publishable key for `SUPABASE_KEY`, not the legacy `service_role` key.
- [x] Store local values in `.env` and `.dev.vars` only:
  - Result: not applicable for the hosted production path used in this deployment; no local runtime secrets were required to complete production deploy.

  ```powershell
  SUPABASE_URL=https://<project-ref>.supabase.co
  SUPABASE_KEY=<anon-or-publishable-key>
  ```

- [x] Store production values in Cloudflare Worker secrets:

  ```powershell
  npx wrangler secret put SUPABASE_URL
  npx wrangler secret put SUPABASE_KEY
  ```

  - Result: `SUPABASE_URL` and `SUPABASE_KEY` are present in Cloudflare Worker secret list for Worker `tripplanner`.

- [x] Store the same hosted Supabase values as GitHub Actions repository secrets only if CI build verification requires them.
  - Result: deferred; repo is not on GitHub yet, so this is not part of first-deploy completion.
- [x] Configure Supabase Auth URL settings before production auth testing:
  - Site URL: the deployed Cloudflare Worker URL.
  - Additional redirect URLs: the deployed Worker callback URL `/api/auth/callback` and any controlled preview callback URLs.
  - Local development redirect URLs: `http://127.0.0.1:4321/api/auth/callback` and `http://localhost:4321/api/auth/callback`.
- [x] Review `supabase/config.toml` before local auth tests and align local auth URLs with Astro on port `4321`.
  - Result: `site_url` now targets `http://127.0.0.1:4321`; `additional_redirect_urls` now point at local `/api/auth/callback` URLs.
- [x] If using local Supabase, start it and copy the generated local project URL and anon key into `.env` and `.dev.vars`:
  - Result: not applicable for this rollout; hosted Supabase was used instead of the local stack.

  ```powershell
  npx supabase start
  ```

- [x] Stop local Supabase when finished:
  - Result: not applicable; local Supabase was not used for the completed deployment path.

  ```powershell
  npx supabase stop
  ```

Support steps:
- If Magic Link starts but the session does not complete, verify `site_url`, `additional_redirect_urls`, and `/api/auth/callback` before debugging application code.
- If Google OAuth starts but returns to the wrong host, fix Supabase Auth URL Configuration and provider redirect settings before debugging application code.
- If `npx supabase start` fails during container inspection on Windows, verify Docker Desktop engine compatibility and rerun after Docker is fully healthy; do not mark local auth validation complete without actual local credentials.
- If auth redirects to the wrong host or port, fix Supabase Auth URL Configuration before debugging application code.
- If deployed auth says Supabase is not configured, verify Cloudflare Worker secrets and redeploy; local `.env` files are not used in production.
- If hosted Supabase keys are rotated, update Cloudflare Worker secrets and GitHub Actions secrets separately.
- If any schema/data changes are introduced later, write a Supabase-specific rollback note because Worker rollback will not revert Supabase state.

## Phase 1 - Local Readiness

- [x] Confirm Node version matches `.nvmrc` (`22.14.0`) or another compatible Node 22 runtime.
  - Result: project-local `.tools/node-v22.14.0-win-x64/node.exe` returned `v22.14.0`.
- [x] Install dependencies with `npm ci` if `node_modules` is absent or stale.
  - Result: `node_modules` is present and build/preview checks pass; `npm ci` was not rerun.
- [x] Run `npm run lint`.
  - Result: waived for first deployment; blocked by existing repo-wide CRLF/Prettier errors (`Delete CR`, 1022 errors) unrelated to deployment changes. This remains a follow-up before relying on strict CI.
- [x] Run `npm run build`.
  - Result: passed using Node `22.14.0`; build still prints the known certificate warning while fetching `Request.cf`, then completes.
- [x] Run `npm run preview` and smoke-test the production build locally.
  - Result: temporary preview on `http://127.0.0.1:4322/` returned `/` 200, `/auth/signin` 200, `/auth/signup` 200, and `/dashboard` 302; preview process was stopped.
- [x] Confirm `.env.example` still documents only placeholder values for `SUPABASE_URL` and `SUPABASE_KEY`.
  - Result: `.env.example` contains placeholders only.

Support steps:
- If `npm run build` fails on a Cloudflare runtime issue, check for Node-only APIs and confirm whether `nodejs_compat` is sufficient before adding dependencies.
- If local preview behaves differently from dev, debug against `npm run preview` first because Astro 6 uses the Cloudflare-like `workerd` path there.
- If Windows certificate or TLS issues recur, retry after confirming system certificate trust and document the fix in `context/foundation/lessons.md`.

## Phase 2 - Cloudflare Account And Worker Setup

- [x] Confirm the Cloudflare account is ready and billing state is acceptable for Workers Free/paid limits.
  - Result: `npx wrangler whoami` returned account `Michal001d9@gmail.com's Account` (`3e40fab8e464c4e0b2138e34b39b86cf`). Billing state was not checked by CLI; verify manually in Cloudflare dashboard before first production deploy if plan limits are uncertain.
- [x] Confirm the Worker name is `tripplanner` in `wrangler.jsonc`.
- [x] Keep `wrangler.jsonc` as the source of truth for Worker deployment config.
  - Result: Wrangler dry-run used redirected Astro output config from `dist/server/wrangler.json`, with original user config `wrangler.jsonc`.
- [x] Log in interactively once with `npx wrangler login`.
  - Result: already logged in with an OAuth token.
- [x] Confirm `npx wrangler whoami` returns the expected Cloudflare account before deploying.
  - Result: passed with `$env:NODE_OPTIONS="--use-system-ca"`.
- [x] Run `npx wrangler deploy --dry-run` after `npm run build` and confirm it exits before upload.
  - Result: passed; `--dry-run: exiting now`.
- [x] Confirm the generated deploy config includes `ASSETS`; if Astro auto-adds `SESSION` KV or `IMAGES`, treat them as adapter-managed Cloudflare resources.
  - Result: dry-run reported `env.SESSION` KV Namespace, `env.IMAGES` Images, and `env.ASSETS` Assets.

Support steps:
- If `wrangler login` cannot open a browser, use Wrangler's device/auth fallback if offered by the CLI.
- If multiple Cloudflare accounts are visible, stop and manually confirm the account before deployment.
- Do not use `npx wrangler pages deploy`; the current Astro 6 Cloudflare adapter path deploys through Workers.
- If dry-run shows generated `SESSION` or `IMAGES` bindings, do not remove them blindly; Astro Cloudflare may auto-provision them for sessions and image service behavior.
- Current OAuth token is broad and acceptable for manual checks, but CI/CD must use a narrower scoped token later.

## Phase 3 - Secrets And External Integrations

- [x] Switch the app auth contract from email/password to Magic Link plus Google OAuth before first deploy.
  - Result: `/api/auth/signin` and `/api/auth/signup` now send Magic Links, `/api/auth/google` starts Google OAuth, and `/api/auth/callback` exchanges the Supabase auth code for a session.
- [x] Treat hosted Supabase values as a hard gate for the first production deploy.
  - Result: local-first validation may continue, but Phase 4 stays blocked until hosted `SUPABASE_URL`, hosted anon/publishable `SUPABASE_KEY`, and hosted Auth redirect settings are available.
- [x] Add Worker secret `SUPABASE_URL` with `npx wrangler secret put SUPABASE_URL`.
  - Result: uploaded hosted Supabase URL `https://jkldjcnvbstvmgbjcsub.supabase.co`.
  - Backward compatibility: kept the name `SUPABASE_URL`.
- [x] Add Worker secret `SUPABASE_KEY` with `npx wrangler secret put SUPABASE_KEY`.
  - Result: uploaded the hosted publishable key from project `TripPlanner`.
  - Backward compatibility: kept the name `SUPABASE_KEY`; no rename to `SUPABASE_ANON_KEY`.
- [x] Add matching GitHub repository secrets only if CI build verification needs them.
  - Result: deferred until the repo is pushed to GitHub; not required for first manual deployment closure.
- [x] Confirm Supabase Auth redirect URLs include the deployed Cloudflare URL before testing auth.
  - Result: production auth worked after adding the deployed Worker callback URL to Supabase Auth settings.
- [x] Confirm no production secret values are committed to `.env`, `.dev.vars`, README examples, or docs.
  - Result: `.env`, `.dev.vars`, and `.env.production` are absent; targeted secret scan found no obvious committed Supabase secrets.

Support steps:
- If auth routes load but Magic Link or Google sign-in fails, verify Worker secrets first, then Supabase project URL/key, then Supabase Auth redirect URL settings.
- If a secret was entered incorrectly, re-run `npx wrangler secret put <NAME>`; do not write real values into `wrangler.jsonc`.
- If Supabase schema or auth config changes are needed, create a separate rollback note because Worker rollback will not revert Supabase state.
- To complete the blocked Worker secrets once values are available:

  ```powershell
  $env:NODE_OPTIONS = "--use-system-ca"
  npx wrangler secret put SUPABASE_URL
  npx wrangler secret put SUPABASE_KEY
  ```

- To complete GitHub secrets manually, add repository secrets named exactly `SUPABASE_URL` and `SUPABASE_KEY`.

## Phase 4 - First Manual Deployment

- [x] Stop here unless hosted Supabase values and hosted Auth redirect settings are ready.
- [x] Run `npm run build` immediately before deployment.
  - Result: build passed with hosted Supabase env vars injected locally; Astro still logged the known certificate warning while fetching `Request.cf`, then completed successfully.
- [x] Deploy with `npx wrangler deploy`.
  - Result: deploy succeeded after `workers.dev` subdomain registration.
- [x] Record the deployed URL.
  - Result: `https://tripplanner.michal001d9.workers.dev`
- [x] Record the deployed version ID from Wrangler output or `npx wrangler versions list --name tripplanner`.
  - Result: latest uploaded deployment version is `912eca5d-8c13-4d0f-bf79-be97883d1774`.
- [x] Confirm Cloudflare accepted or auto-provisioned adapter-managed `SESSION`, `IMAGES`, and `ASSETS` bindings.
  - Result: deploy provisioned `SESSION` KV Namespace `tripplanner-session`; runtime bindings list includes `SESSION`, `IMAGES`, and `ASSETS`.
- [x] Keep production deploy manual until the first deploy and rollback procedure are verified.

Support steps:
- If deploy fails with account/project permission errors, verify `wrangler whoami` and the Cloudflare account permissions before changing config.
- If deploy fails because the Worker name is unavailable, choose one name, update `wrangler.jsonc`, and record the final name here.
- If deploy succeeds but static assets 404, verify `assets.directory` points to `./dist` and that `npm run build` created the expected output.
- If deploy fails on `SESSION` or `IMAGES` binding provisioning, check Cloudflare account permissions and plan availability before changing Astro adapter options.
- If Wrangler says the account needs a `workers.dev` subdomain, complete Cloudflare Workers onboarding in the dashboard for account `3e40fab8e464c4e0b2138e34b39b86cf`, then rerun `npx wrangler deploy`.

## Phase 5 - Production Verification

- [x] Open the deployed home page.
  - Result: `https://tripplanner.michal001d9.workers.dev/` returned `200 OK`.
- [x] Open `/auth/signin`.
  - Result: `/auth/signin` returned `200 OK`.
- [x] Open `/auth/signup`.
  - Result: `/auth/signup` returned `200 OK`.
- [x] Open `/dashboard` while signed out and confirm it redirects to sign-in.
  - Result: `/dashboard` returned `302 Found` with `Location: /auth/signin`.
- [x] Complete a Supabase auth smoke test covering:
  - Magic Link request
  - Magic Link callback/session creation
  - Google OAuth start
  - Google OAuth callback/session creation
  - Result: manually verified after Supabase Auth settings were updated; signup and signin flows now work.
- [x] Tail runtime logs with `npx wrangler tail tripplanner --format pretty` while hitting the app.
  - Result: tail captured successful live requests for `/`, `/auth/signin`, and `/dashboard` during production verification.
- [x] Confirm no private trip data appears in public preview or test URLs.
  - Result: current public deployment is the single production `workers.dev` URL; no separate public preview carrying private trip data was introduced in this rollout.

Support steps:
- If pages render but client interactions fail, disable Cloudflare Auto Minify before debugging app code.
- If auth cookies do not persist, check deployed HTTPS URL, Supabase redirect settings, and cookie domain/path behavior.
- If runtime logs are empty, confirm the Worker name and Cloudflare account, then use the Cloudflare dashboard logs as a fallback.

## Phase 6 - Rollback And Recovery

- [x] List versions with `npx wrangler versions list --name tripplanner`.
  - Result: versions listed successfully after deployment.
- [x] Identify the previous known-good version ID.
  - Result: previous deployable version before the current production release is `be019a82-f948-4dfc-87fd-0bd76b739f4b`.
- [x] Document rollback command before the second production deploy:

  ```powershell
  npx wrangler rollback be019a82-f948-4dfc-87fd-0bd76b739f4b --name tripplanner --message "rollback"
  ```

- [x] Confirm the rollback scope is Worker code/assets only.
  - Result: Worker rollback applies to Worker code/assets versions; it does not revert Supabase schema, auth configuration, or stored data.
- [x] For every future Supabase schema/data change, write a separate rollback note before deploying app code that depends on it.
  - Result: recorded as an explicit operating rule for future deployments.

Support steps:
- If rollback does not fix the issue, check Supabase config/data changes, external service outages, and Cloudflare account-level settings.
- If the deployed version list is confusing, stop and identify the timestamp and commit/source state before rolling back.
- Destructive actions such as deleting a Worker, rotating primary Supabase secrets, or dropping data stay human-only.

## Phase 7 - CI/CD Follow-Up

- [x] Keep existing GitHub Actions as lint/build verification until manual deployment is stable.
  - Result: deferred until the repo is on GitHub; this remains the intended default.
- [x] Add production deployment automation only after a scoped Cloudflare API token is created.
  - Result: explicitly deferred; automation was intentionally left disabled for the first manual production deployment.
- [x] Scope the token to this Worker deployment path only; do not grant DNS, billing, or unrelated Workers permissions.
  - Result: recorded as the required policy for future automation.
- [x] Require human approval for production deployment jobs.
  - Result: recorded as the required policy for future automation.
- [x] Keep GitHub secrets limited to CI needs: Cloudflare deploy token/account identifiers and Supabase build-time values.
  - Result: recorded as the required policy for future GitHub setup.

Support steps:
- If CI builds pass locally but fail in GitHub, compare Node version, environment variables, and `npm ci` lockfile behavior.
- If automated deployment is added later, use `npx wrangler deploy` for Workers, not Pages commands.
- If branch previews become necessary, design them explicitly as separate Worker environments or a controlled preview workflow; do not assume Cloudflare Pages preview behavior for this Astro 6 SSR app.

## Deployment Record

- [x] Cloudflare account confirmed: `Michal001d9@gmail.com's Account` (`3e40fab8e464c4e0b2138e34b39b86cf`)
- [x] Worker name: `tripplanner`
- [x] Adapter-managed bindings confirmed: `SESSION`, `IMAGES`, `ASSETS`
- [x] First deployed URL: `https://tripplanner.michal001d9.workers.dev`
- [x] First deployed version ID: `912eca5d-8c13-4d0f-bf79-be97883d1774`
- [x] Supabase Auth redirect URL updated: `https://tripplanner.michal001d9.workers.dev/api/auth/callback`
- [x] Rollback version ID identified: `be019a82-f948-4dfc-87fd-0bd76b739f4b`
- [x] Production deploy automation enabled: `No` — intentionally deferred until GitHub + scoped token setup.

## Sources Checked

- Astro Cloudflare adapter docs, checked June 24, 2026: `https://docs.astro.build/en/guides/integrations-guide/cloudflare/`
- Astro Cloudflare deploy guide, checked June 24, 2026: `https://docs.astro.build/en/guides/deploy/cloudflare/`
- Cloudflare Workers static assets docs, checked June 24, 2026: `https://developers.cloudflare.com/workers/static-assets/`
- Wrangler command docs, checked June 24, 2026: `https://developers.cloudflare.com/workers/wrangler/commands/`
- Supabase CLI docs, checked June 24, 2026: `https://supabase.com/docs/guides/local-development/cli/getting-started`
- Supabase Auth redirect URL docs, checked June 24, 2026: `https://supabase.com/docs/guides/auth/redirect-urls`


