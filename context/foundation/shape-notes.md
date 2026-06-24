---
project: "TripPlanner"
context_type: greenfield
created: 2026-06-23
updated: 2026-06-23
checkpoint:
  current_phase: 8
  phases_completed: [1, 2, 3, 4, 5, 6, 7]
  gray_areas_resolved:
    - topic: "primary persona"
      decision: "Tourist planning a trip to a new city."
    - topic: "core insight"
      decision: "TripPlanner keeps the selected trip plan and visible map locations for each day in one place instead of scattering places across separate tools."
    - topic: "pain category"
      decision: "Data and decisions are scattered across tools, creating workflow friction during travel planning."
    - topic: "auth strategy"
      decision: "Passwordless Google login and Magic Link only; no password login."
    - topic: "role model"
      decision: "Flat user model; every user can only see and edit their own trips."
    - topic: "anonymous access"
      decision: "Tourists can try the planning loop locally before login; login is required when saving a trip."
    - topic: "mvp proof"
      decision: "Prove that city and date input can become selectable POIs, timeline entries, and map markers in one reactive planning loop."
    - topic: "mvp scope cut"
      decision: "For MVP proof, global location search can be cut to a single pre-loaded city such as New York."
    - topic: "timeline budget"
      decision: "Three weeks of after-hours work is considered feasible for the scoped MVP proof."
    - topic: "manual point creation"
      decision: "Manual point creation is dropped from the MVP because custom points introduce coordinate validation overhead and dilute the suggested-pool value proposition."
    - topic: "activation model"
      decision: "Users should be able to play in a local sandbox first; login is forced only when saving a trip."
    - topic: "demo-first entry"
      decision: "A 'See Demo: NYC in 5 Days' path should deliver an instant aha moment before asking for city and date inputs."
    - topic: "planning flow"
      decision: "Users should first build a bucket-list, then assign places to days based on map locations."
    - topic: "edit scope"
      decision: "Remove-only is sufficient for the MVP; edit forms are postponed."
    - topic: "map clarity"
      decision: "Day filtering is mandatory, with a Show All Days toggle for cross-day context."
    - topic: "domain rule"
      decision: "TripPlanner converts destination and dates into a curated POI pool, then structures chosen attractions into day-specific map layers."
    - topic: "quality properties"
      decision: "Fast day toggling, mobile-first map use, strict itinerary privacy, and zero-cost operation are required outer-boundary qualities."
    - topic: "product type"
      decision: "Responsive web application optimized for mobile browsers."
    - topic: "target scale"
      decision: "Dozens to 100 users."
    - topic: "deadline and work mode"
      decision: "Three-week production MVP target, built 100% after hours."
    - topic: "mvp non-goals"
      decision: "No flights/hotels booking, no AI route optimization, no live collaboration, no file attachments, no native mobile app, and no manual custom POI creation."
  frs_drafted: 9
  quality_check_status: accepted
---

# Shape Notes

## Seed Notes

Source: `idea-notes.md`

## TripPlanner - MVP

### Główny problem

Ręczne wyszukiwanie atrakcji, sprawdzanie ich lokalizacji na mapie i układanie sensownego planu dnia dla nowego miasta jest czasochłonne i logistycznie męczące, przez co planowanie podróży staje się frustrujące.

### Najmniejszy zestaw funkcjonalności

- **Automatyczne ładowanie bazy miejsc (POI):** Po wpisaniu celu podróży i dat (np. Nowy Jork, 11-18 listopada) aplikacja automatycznie wyświetla pulę popularnych atrakcji w danej lokalizacji.
- **Wybór i oznaczanie (CRUD):** Możliwość dodawania atrakcji z puli do swojego planu, ręcznego tworzenia własnych punktów oraz ich edycji/usuwania.
- **Oś czasu (Timeline) wyjazdu:** Przejrzysty podział podróży dzień po dniu, umożliwiający przypisywanie wybranych atrakcji do konkretnych dat.
- **Interaktywna, darmowa mapa:** Wizualizacja wszystkich zaplanowanych punktów na mapie w celu łatwego planowania tras spacerowych.
- **System kont bez haseł:** Bezpieczna autoryzacja użytkowników (Google Auth + Magic Link) w celu przechowywania planów podróży przypisanych do konkretnego konta.

### Co NIE wchodzi w zakres MVP

- Wyszukiwanie i rezerwacja lotów/hoteli (aplikacja skupia się wyłącznie na planowaniu czasu na miejscu, a nie na rezerwacjach)
- Optymalizacja trasy przez AI (automatyczne układanie kolejności zwiedzania przez algorytmy - użytkownik sam decyduje, co robi danego dnia)
- Współdzielenie planu na żywo (wspólne edytowanie wyjazdu przez wielu użytkowników jednocześnie / multiplayer)
- Obsługa plików i załączników (przechowywanie biletów PDF czy rezerwacji z Booking wewnątrz aplikacji)
- Dedykowana aplikacja mobilna (na początek tylko w pełni responsywna aplikacja webowa)

### Kryteria sukcesu

- 70% punktów w planach podróży użytkowników pochodzi z automatycznie podpowiedzianej puli miejsc (potwierdzenie, że darmowe źródło POI podaje trafne atrakcje)
- Użytkownik jest w stanie zaplanować kompletny, 7-dniowy wyjazd w czasie krótszym niż 10 minut

## Vision & Problem Statement

Tourists planning a trip to a new city spend too much time manually finding attractions, checking where each place is on a map, and turning those places into a sensible day-by-day plan.

The core insight is that the trip plan and map context should live together: for a given day, the tourist should see the specific places they plan to visit and where those places are located, instead of keeping desired places scattered across maps, blogs, notes, and separate lists.

## User & Persona

Primary persona: a tourist planning time in a new city.

The tourist reaches for TripPlanner while preparing an itinerary for a specific destination and date range, when they need to choose attractions and assign them to concrete days with map visibility.

## Access Control

TripPlanner uses passwordless authentication only when the tourist chooses to save a trip: Google login and Magic Link. There is no password-based login, password reset flow, or password validation flow in the MVP.

All authenticated users have the same role. A user can only see and edit trips that belong to their own account.

Tourists can try the planning loop in a local sandbox before logging in. Login is required when saving a trip so persisted itineraries belong to a real account.

## Forward: tech-stack

- User prefers Supabase Row Level Security for enforcing per-user trip isolation.
- User described the intended reactive loop as: click list item, save to database, render timeline update, render map marker.
- User mentioned Supabase, React, and Leaflet as likely implementation pieces; stack choice remains downstream.
- User mentioned React Query caching as the preferred way to keep timeline-to-map updates fast.
- User mentioned Cloudflare Pages and Supabase free tiers as the preferred zero-cost operating target.

## Success Criteria

### Primary

- A tourist can start from a demo trip or provide a city and date range, then receive a selectable pool of attractions for that trip.
- Selecting an attraction immediately makes it visible in the trip plan for a specific day and as a marker on the map, without a page reload.

### Secondary

- At least 70% of points in user-created trip plans come from the automatically suggested pool of places.
- A tourist can plan a complete 7-day trip in less than 10 minutes.

### Guardrails

- The MVP may limit destination coverage to one pre-loaded city, such as New York, if that proves the core loop faster.
- The selected attraction state, timeline view, and map view must stay consistent after each user action.

## User Stories

### US-01: Tourist plans a day from suggested attractions

- **Given** a logged-in tourist has entered a city and date range
- **When** they select an attraction from the suggested pool and assign it to a day
- **Then** the attraction appears in the day-by-day timeline and as a marker on the map without a page reload

#### Acceptance Criteria

- Suggested attractions are available for the selected city.
- A demo path can show a preloaded NYC trip before the tourist enters their own city and dates.
- Selecting an attraction adds it to a trip bucket-list before day assignment.
- The tourist can assign selected attractions to trip days.
- The timeline and map reflect trip changes immediately.
- The map can be filtered to show only points scheduled for the currently selected day, with an option to show all days.

## Functional Requirements

- FR-001: Tourist can log in with Google or Magic Link when they choose to save a trip. Priority: must-have
  > Socrates: Counter-argument considered: upfront login kills activation. Resolution: revised; users can play in a local sandbox first, and login is required only when they save a trip.
- FR-002: Tourist can start from a demo trip or create a trip by entering city and dates. Priority: must-have
  > Socrates: Counter-argument considered: entering fields before seeing value creates friction. Resolution: revised; a "See Demo: NYC in 5 Days" entry point should deliver the first aha moment before asking for inputs.
- FR-003: Tourist can see a suggested pool of attractions for the selected city. Priority: must-have
  > Socrates: Counter-argument considered: free POI sources may be too low-quality. Resolution: stands; a curated local JSON file with NYC's top 15 attractions is enough to prove the automation concept.
- FR-004: Tourist can add an attraction from the suggested pool to a trip bucket-list, then assign selected attractions to days. Priority: must-have
  > Socrates: Counter-argument considered: forcing day assignment early is premature. Resolution: revised; users build a bucket-list first, then organize it into days based on map locations.
- FR-005: Tourist cannot manually create their own point of interest in the MVP. Priority: nice-to-have
  > Socrates: Counter-argument considered: custom points introduce coordinate validation overhead and dilute the automated suggested-pool value proposition. Resolution: dropped from MVP; manual POIs are explicitly postponed.
- FR-006: Tourist can remove planned points. Priority: must-have
  > Socrates: Counter-argument considered: full edit/remove may be more than the proof needs. Resolution: revised to remove-only; users can delete an item and re-add it from the pool instead of editing custom fields.
- FR-007: Tourist can see the trip as a day-by-day timeline. Priority: must-have
  > Socrates: Counter-argument considered: a rich timeline may be unnecessary. Resolution: stands as a basic vertical day list; Day 1, Day 2, and so on are the minimum required for an itinerary planner.
- FR-008: Tourist can see planned points as markers on a map. Priority: must-have
  > Socrates: Counter-argument considered: rendering every trip item at once creates visual clutter. Resolution: kept with FR-009; map markers must work with day filtering.
- FR-009: Tourist can filter map markers to display only points scheduled for the currently selected day, with a Show All Days option. Priority: must-have
  > Socrates: Counter-argument considered: day filtering could hide useful cross-day route context. Resolution: stands; day filtering is mandatory for map clarity, and cross-day context is preserved through a Show All Days toggle.

## Non-Functional Requirements

- Switching the active day in the itinerary updates visible map markers in under 100 ms from the tourist's perspective.
- The web application remains fully usable on mobile Safari and mobile Chrome viewports, including map interaction while the tourist is walking on-site.
- A tourist's itinerary, travel dates, and selected locations are readable only by that tourist unless they explicitly share them in a later version.
- The MVP can operate with zero paid infrastructure cost while remaining available for normal personal-use traffic.

## Business Logic

TripPlanner converts a raw destination and date range into a curated, interactive pool of local points of interest, then structures chosen attractions into day-specific map layers to reduce manual geographic plotting.

The rule consumes user-facing trip inputs: destination, travel dates, and attraction selections from a curated pool. Its output is an itinerary where selected places can be organized into days and viewed as map layers.

The tourist encounters the rule through the planning loop: start from a destination or demo trip, choose attractions from the suggested pool, assign them to days, and use the map day filter to understand what belongs to the selected day.

## Product Framing

- Product type: responsive web application optimized for mobile browsers.
- Target scale: dozens to 100 users.
- Timeline budget: 3 weeks for a functional production MVP.
- Work mode: 100% after-hours hobby/side-project work.
- Hard deadline: no calendar date provided; target delivery window is 3 weeks from project start.

## Non-Goals

- No flights or hotels booking; TripPlanner focuses only on planning time at the destination.
- No AI route optimization; the tourist decides what to do on each day.
- No live collaboration; shared real-time editing is outside the MVP.
- No file attachments; tickets, PDFs, and booking documents are not stored inside TripPlanner.
- No native mobile app; the MVP is a responsive web application.
- No manual custom POI creation; MVP points come from the suggested pool only.

## Quality cross-check

- Access Control: present - passwordless save-time authentication and flat per-user ownership are captured.
- Business Logic: present - one-sentence domain rule captured.
- Project artifacts: present - shape-notes.md exists with a valid checkpoint.
- Timeline-cost acknowledgment: present - MVP is scoped to 3 weeks of after-hours work.
- Non-Goals: present - MVP exclusions are explicit.
- Preserved behavior: n/a - greenfield session.
