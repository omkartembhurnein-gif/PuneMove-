# PuneMove · Pune Urban Mobility OS

Hackathon build for the **Urban Mobility** problem statement — smarter transport, commute planning, last mile and crowd insights for Pune & Pimpri‑Chinchwad, in sync with Pune Metro (Maha‑Metro).

## Features

| Page | What it does |
| --- | --- |
| `/` → `/login` → `/welcome` | Cinematic intro (Maha‑Metro badge → 3D metro crossing), account creation / sign‑in, futuristic official‑logo reveal and feature grid (arrow keys + cursor) |
| `/dashboard` | **Live city dashboard** – modelled traffic index, live weather / AQI / river discharge (Open‑Meteo), NASA EONET hazards, crowded stations, best routes for the next hours, community issues, NASA GIBS satellite layers |
| `/routes` | **Real‑time multi‑modal planner** – walk · cycle · bike‑taxi · auto · cab · PMPML bus · Pune Metro · suburban rail compared by time, cost, distance, CO₂, crowd, accessibility, safety (OSRM road routing, official metro fare slab, Pune RTA auto tariff) |
| `/live` | Delays, corridor congestion & delay minutes, line status, disruptions by mode, NASA Earth imagery of any station |
| `/last-mile` | Station → door planning: walk, cycle, shared e‑rickshaw/feeder, auto, bike‑taxi, bus with real distances |
| `/crowd` | Low / Medium / High for 29 stations, popular routes, buses & roads + hourly forecast charts |
| `/safety` | Well‑lit/tracked routing, unsafe‑area reports map, SOS (112), emergency numbers, WhatsApp/SMS location share |
| `/accessibility` | Wheelchair / elderly / low‑vision / stroller routing, station accessibility directory, low‑floor bus info |
| `/report` | Community reporting (potholes, missing buses, overcrowding, blocked footpaths, dark streets, unsafe spots, wrong info, waterlogging) with upvotes and hotspot analytics |
| `/trip` + `/trip/[code]` | Live trip sharing link for trusted contacts, GPS updates, SOS escalation |
| `/ai` | Gemini copilot with **Google Search grounding** + live city context, answers spoken aloud (EN / HI / MR), voice input |
| `/tickets` | Official Pune Metro ticket channels (app, WhatsApp +91 94201 01990, One Pune Card, counters), fare calculator, network maps, official site embed |

Multi‑lingual UI: English · हिन्दी · मराठी (switch in the header).

## Run locally

Requires **Node.js 22 LTS**, npm, and PostgreSQL (or Docker Desktop / Docker Engine with Compose).

Extract `PuneMove-Option-B.zip`, open a terminal inside the extracted `PuneMove-Option-B` folder, then:

```bash
npm install
cp .env.example .env
# Windows PowerShell: Copy-Item .env.example .env

# Optional: start a local PostgreSQL database with the included Docker config.
# Skip this command if PostgreSQL is already running on port 5432.
docker compose up -d --wait postgres

npm run db:push
npm run dev
```

Open **http://localhost:3000**, then **Create account** on your first visit. The ZIP contains no hosted accounts, passwords, sessions, reports or database dump; your local database starts separately.

Before running, edit `.env` as needed:

- `DATABASE_URL` — defaults to the included Docker database (`postgresql://postgres:postgres@127.0.0.1:5432/app_db`). Drizzle and the app both read this same setting.
- `GEMINI_API_KEY` — your Google AI Studio key, required only for AI answers; `GEMINI_MODEL=gemini-3.5-flash` is configurable.
- `NASA_API_KEY` — your NASA key; the supplied `DEMO_KEY` has limited requests.

No API keys are needed to create an account or sign in. Weather and air quality use Open-Meteo without a key. Transit and traffic estimates are labelled in the UI; this is an independent hackathon app, not an official ticket issuer.

Production: `npm run build && npm start`.

## Authentication / embedded preview

Sign up once with a username and password, then sign in with those credentials. No API keys are required for authentication.

- HTTPS deployments automatically use an **httpOnly, Secure, SameSite=None, Partitioned** database-session cookie, so sign-in works inside an embedded preview even with third-party-cookie restrictions. Reverse-proxy HTTPS headers are respected.
- Local HTTP uses **SameSite=Lax** without Secure, so `http://localhost:3000` works without extra configuration. Set `COOKIE_SECURE=true` only when intentionally requiring HTTPS.
- The sign-in screen verifies the saved session before opening the welcome page, which checks authentication on the server. It no longer silently bounces back to login if storage is blocked; an explanation and an “Open sign-in in a new tab” recovery link are shown instead.
- The welcome animation has a dashboard shortcut. Session responses are never cached; API writes validate their Origin to protect against CSRF.
- Language preferences work even when a private/embedded browser denies localStorage. No auth tokens are stored in localStorage or URLs.
- Existing users from an older build may need to sign in once again after the cookie upgrade; usernames and passwords are unchanged.

### Authentication regression tests

With the app running and the database schema applied:

```bash
npx playwright install --with-deps chromium
npx playwright test tests/auth.spec.ts
```

Tests cover local HTTP, HTTPS, cross-site preview iframes with third-party-cookie restrictions, signup, password login, refresh, logout, duplicate usernames, invalid credentials, denied storage and cross-origin request protection. A real local HTTPS gateway uses a fresh test-only certificate generated by `openssl` (which must be available). Test certificates, gateway and accounts are removed afterwards. Set `PLAYWRIGHT_BASE_URL` if your local app uses a different address (defaults to `http://localhost:3000`).

## Data sources & honesty notes

* **Pune Metro facts** – Maha‑Metro public information: 2 operational lines (Purple PCMC–Swargate 14 stations, Aqua Vanaz–Ramwadi 16 stations, interchange Civil Court), 06:00–23:00, ~7 min peak / 10–15 min off‑peak headway, fares ₹10–₹35, customer care 1800 270 5501, WhatsApp ticketing +91 94201 01990. Line 3 (Pink, Hinjawadi–District Court, PMRDA PPP) is shown as phased with separate ₹12–₹62 fares — verify live status officially.
* **Auto fares** – Pune RTA tariff effective 1 Sep 2026: ₹30 for first 1.5 km, ₹20/km after, +25 % midnight–05:00. Cab, bike‑taxi and PMPML fares are indicative models.
* **Road routing** – OSRM public servers over OpenStreetMap (falls back to calibrated straight‑line estimates if offline).
* **Weather / AQI / river discharge** – Open‑Meteo (live, no key). **Hazards & imagery** – NASA EONET, NASA Earth Imagery API, NASA GIBS tiles.
* **Traffic & crowd levels** – modelled indicators (time‑of‑day profile × live rain + community reports), *not* sensor feeds; every card states its methodology. PMPML has no public real‑time feed.
* Station coordinates are approximate for map display.

PuneMove is an independent hackathon project, not an official Maha‑Metro / PMPML product. “Pune Metro” names and marks belong to Maharashtra Metro Rail Corporation Ltd.
# PuneMove-
