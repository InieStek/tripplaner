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

## Why this stack

TripPlanner is a medium-scale responsive web app with a short 3-week after-hours MVP timeline, auth only when saving a trip, and a tight interactive planning loop where itinerary state and map markers must stay in sync. The recommended JavaScript/TypeScript starter, Astro + React + Supabase + Cloudflare, gives the project typed UI and API boundaries, built-in Supabase auth and PostgreSQL persistence, and a low-cost Cloudflare deployment path without adding booking, realtime collaboration, AI, payments, or background job complexity. GitHub Actions with auto-deploy-on-merge matches the solo shipping profile and keeps the bootstrap path straightforward.
