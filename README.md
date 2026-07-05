# TripPlanner

TripPlanner is a trip planning web app built around one fast loop: enter a city and travel dates, review suggested places, then build a day-by-day itinerary with map context.

Production: `https://tripplanner.michal001d9.workers.dev`

## Stack

- Astro 6 SSR with React 19 islands
- TypeScript
- Tailwind CSS 4
- Supabase Auth
- Cloudflare Workers via Wrangler

## Requirements

- Node.js `22.14.0` or another compatible Node 22 runtime
- npm

## Local development

1. Install dependencies:

```bash
npm install
```

2. Create local env files from the example:

```bash
cp .env.example .env
cp .env.example .dev.vars
```

3. Set:

```bash
SUPABASE_URL=https://<project-ref>.supabase.co
SUPABASE_KEY=<anon-or-publishable-key>
```

4. Run the app:

```bash
npm run dev
```

## Scripts

- `npm run dev` - local development server
- `npm run build` - production build
- `npm run preview` - local production preview
- `npm run lint` - ESLint
- `npm run lint:fix` - ESLint autofix
- `npm run format` - Prettier

## Auth setup

TripPlanner uses passwordless auth:

- Magic Link on `/auth/signin` and `/auth/signup`
- Google OAuth through `/api/auth/google`

For local Supabase auth, align redirect URLs with the app:

```toml
site_url = "http://127.0.0.1:4321"
additional_redirect_urls = [
  "http://127.0.0.1:4321/api/auth/callback",
  "http://localhost:4321/api/auth/callback"
]
```

For hosted Supabase, add the production callback URL:

```text
https://tripplanner.michal001d9.workers.dev/api/auth/callback
```

## Deployment

Build:

```bash
npm run build
```

Deploy:

```bash
npx wrangler deploy
```

Set `SUPABASE_URL` and `SUPABASE_KEY` as Cloudflare Worker secrets before deploying.

## CI

GitHub Actions runs `npm ci`, `npx astro sync`, `npm run lint`, and `npm run build` on pushes and pull requests targeting `master`.

For the build step, configure these repository secrets:

- `SUPABASE_URL`
- `SUPABASE_KEY`

## Roadmap

The public product roadmap lives in [context/foundation/roadmap.md](context/foundation/roadmap.md). It describes the MVP sequence from the first data contract through the city-input to suggested-POI flow and the later save/auth gate.
