<p><img src="frontend/public/brand/newsora-logo.svg" alt="Newsora" width="280"></p>

**A smarter way to stay informed.**

Newsora (formerly WhatsNewPeeps) is a global news platform. It collects headlines from real publishers around the clock, groups reports of the same event into stories, ranks them, and presents them on a clean dashboard with an interactive world map and live incident alerts near your offices. It has no accounts, logins or subscriptions. Saved stories and preferences stay in the reader's browser.

```
Publishers' RSS feeds ─┐
GDELT DOC API ─────────┤                   ┌──────────────── Spring Boot backend ────────────────┐
NewsAPI (optional) ────┼──► HttpFetcher ──► │ store → enrich (geo, categories, entities, excerpt) │
USGS earthquakes ──────┤   (retries,        │ → cluster (dedupe + same-event) → AI summaries      │
GDACS disaster alerts ─┘    backoff,        │ → rank (breaking/developing) → map markers → trend  │
                            ETag)           └──────────┬───────────────────────────┬──────────────┘
                                                       │ PostgreSQL (full-text)    │ SSE "update"
                                               REST /api/*                  /api/stream
                                                       └────────► Next.js frontend ◄┘
```

## Features

- **Your countries first.** After the first sign-in, `/welcome` asks which countries to follow (up to 12; stored in `user_profile`). News, Breaking, Top Stories, Latest & Trending, the breaking strip and the live map are then limited to stories about those countries or from their own publishers (`?countries=CA,IN` on the APIs), with a **My countries / Everywhere** switch. National sources for Canada, the US, UK, Ireland, India, Australia, Singapore, South Africa, Nigeria, Kenya and the Philippines carry audience reach and trust from the Reuters Institute Digital News Report 2025 (`news_source.reach`, `trust`); `standing` compares each with the best in its own country and sets `credibility_weight`, which feeds story ranking and lead-article choice. The About page shows the figures. The live map's police, road, weather, power and fire feeds cover Canada only; elsewhere it shows earthquakes and disaster alerts.
- **Daily briefing (`/briefing`).** Drafts the morning email for your locations (signed in only): current weather and today's forecast from Environment Canada, local headlines that name each location's town, nearby disruptions (weather warnings, road and police incidents, closure headlines), and top national stories. Every line is editable, there are one-click suggestions, and **Copy email** puts a formatted table on the clipboard that pastes straight into Outlook or Gmail (**Copy as text** for plain text). Today's draft and your greeting/links are remembered in the browser.
- **Address search on the map.** Type an address or place and press Enter: the map flies there, drops a pin, counts active incidents within 2 km and measures distances (and driving times) from it. Lookups go through the server's cached `/api/geocode` (OpenStreetMap Nominatim, Canada and the US, one request a second).
- **Weather warning areas.** Environment Canada alerts are drawn as their official areas in Environment Canada's colours (warnings red, watches yellow, advisories grey, statements pale grey), with a legend on the map.
- **Wildfires.** Active fires from the BC Wildfire Service (open data, Open Government Licence – British Columbia) and, for the rest of Canada, agency reports collected by Natural Resources Canada's CWFIS (Open Government Licence – Canada). Severity follows the stage of control and size; fires reach saved locations from up to 100 km away. Fire season runs roughly April to October, so the layer is often empty in winter.
- **Background alerts.** When signed in, "Notify me" also subscribes the browser to Web Push: each ingest run sends a notification for new incidents near your saved locations, even with Newsora closed (on iPhone, add Newsora to the Home Screen first). Keys come from `VAPID_PUBLIC_KEY`/`VAPID_PRIVATE_KEY` if set, otherwise they are derived one-way from `CRON_SECRET`.
- **Distances on the live map.** Selecting an incident draws a dotted line to it from the open saved location (or the nearest one), with the distance on the line and in the popup. Anyone can also measure from their own position with the locate button. With `ORS_API_KEY` set, the popup also shows driving time and distance from openrouteservice (no live traffic) and the dotted line becomes the road route; your position is rounded to about 100 m before it is sent for this. Without the key, or when the free daily quota runs out, distances stay straight-line. The light themes use a street-map palette (green parks, blue water, yellow highways) over OpenFreeMap's Liberty style.
- **X (Twitter) links.** Police and road incidents on the map, and each location in the daily briefing, link to the official X account for that area (Toronto Police Operations, Peel Regional Police, Waterloo Regional Police, Police de Laval, SPVM, OPP Highway Safety Division). For an incident, the link opens an X search of that account's posts mentioning the incident's streets or highway (for example `from:TPSOperations Jane Wilson`), newest first, so the matching post is usually at the top; X asks visitors to sign in to see search results. Locations link to the account itself. The app never reads posts: the X API's read access is paid and scraping X breaks its terms.
- **Accounts.** Anyone can create a free account (email and password, or Google once it is turned on in Supabase). Accounts use Supabase Auth, called only from the server: the session sits in HttpOnly cookies, writes must come from this site's own pages, and sign-in, sign-up and reset attempts are throttled per IP. Each account's saved locations (table `office`, column `user_id`), location alerts, background alert subscriptions and daily briefing are its own. Everything except `/signin` and `/about` needs an account: `src/middleware.ts` checks the session before every page and API request (pages redirect to `/signin?next=…`, APIs answer 401). Settings has change-password and delete-account (which removes the locations and subscriptions too). Pages: `/signin` (sign in, create account, forgot password), `/auth/callback` (email links and Google), `/account/password`.
- **Admin.** The accounts listed in `ADMIN_EMAILS` get `/admin`: an activity log (sign-ins and failures, sign-ups, pages opened, settings changed; kept 90 days, table `activity`), everyone's accounts with their countries and recent activity, and switches for each feature (news, live map, saved locations, phone alerts, daily briefing, address search, driving distance) for everyone (`feature_setting`) or for one person (`user_feature`), plus pausing an account and closing new sign-ups. `src/middleware.ts` runs on Node and enforces the switches before every page and API request (cached 20 s per server).
  - **Finer switches.** Besides the main features there are switches for each news page (Breaking, Top, Latest & Trending, Explore, Search, Saved), each category, each region and each map layer (police, weather, roads, power, wildfires, quakes). A page or layer is off whenever its parent (News, or the live map) is off. Switched-off map layers are dropped from `/api/incidents` and from phone alerts.
  - **Groups.** People can be put in one group each (`user_group`, `group_member`); a group has its own switches (`group_feature`). A person's own setting beats their group's, which beats the site-wide switch.
  - **Look & banner** (`site_config`). The default theme (optionally the only theme), a highlight colour that replaces the coral in every theme, the names and order of the main menu, and an announcement banner (colour, link, audience, end time) that readers can close until its text changes.
- **Location view and category filters.** Signed in, click a location (in the Locations tab, the location list in Alerts, an alert's location badge, or its pin on the map) to see every active incident within 5 to 100 km of it, nearest first, with the distance to each and a mark on the ones inside its alert radius; the map zooms to that area and shows only that list. Category chips (Police, Weather, Roads, Power, Quakes & disasters) filter the Alerts, Incidents and office lists together with the map.
- **Location view in the daily briefing.** Each location card in the briefing has a "Near this location" panel: the same nearby-incident list as the map's location view, with distances, the category filters and a distance setting. "Add" puts a ready-made line (for example "Lane closure on Dunbar Rd … (1.4 km away).") into that location's Disruptions, and "Open on map" opens the location view on the live map.
- **Power outage map links.** Only Hydro-Québec publishes outage data under an open licence, so it is the only utility shown on the map. Toronto Hydro's website terms forbid copying, storing or re-posting its content (its outage map included) without written consent, and Alectra, Enova, Energy+ and Hydro One publish no open feed, so each location view and briefing links to the official outage map of the utility serving that area instead.
- **Live map & location alerts (home page).** A map-first dashboard of live incidents in Canada, built from official open feeds: Toronto Police calls for service, Environment Canada weather alerts, DriveBC road events, road closures from the City of Toronto, Region of Waterloo, City of Cambridge and City of Brampton, Hydro-Québec power outages, plus USGS/GDACS disasters. Everyone sees the map and the incident list. Signed in, you can add locations (address search or a click on the map) with an alert radius: the panel lists incidents near each one, the map draws the radius, and optional browser notifications fire for new alerts while a tab is open. The news front page is at `/news`.
- **Editorial news front page (`/news`).** A lead story with a right-hand column of briefing cards and live developments, a region and topic filter (a drawer on phones) that narrows the stories, trending topics and map markers together, trending topics with momentum bars and report counts (select one to focus the page on it), and a slim breaking-news strip you can pause, jump from or dismiss. Filters are kept in the URL (`/news?region=europe&topic=business`).

- **Background collection.** A server-side scheduler keeps collecting news whether or not anyone has the site open. High-priority feeds run every 3 min, general feeds every 12 min, trending every 30 min, and archival daily. Every interval is configurable.
- **Live updates without reloading.** The backend pushes an `update` event over Server-Sent Events after each successful ingestion, and React Query refetches the affected views. If SSE is unavailable, the page polls `/api/status` every 60 s.
- **Honest timestamps.** "Last updated" is the finish time of the last ingestion run in which at least one source responded. If every source fails, the header says *Updates delayed*. It never shows a fake refresh time.
- **Story clustering.** Duplicates are detected by canonical URL, source ID, and same-publisher title. Reports of the same event are grouped using PostgreSQL full-text candidates and a token/cosine similarity score. Borderline pairs can optionally go to the LLM for a same-event check. "Covered by N sources" counts distinct publishers.
- **Breaking and developing.** A story is **breaking** only when at least 3 independent publishers report it within 3 h, it is under 6 h old, and it is either severe or covered by at least 5 publishers. **Developing** means new reports keep arriving. The ticker shows only genuinely breaking stories; otherwise it says *No major breaking developments right now*.
- **AI summaries** (optional, Claude). The model returns 2–4 sentence structured JSON, along with categories, countries, organizations, people, keywords and a developing flag. It sees only headlines and descriptions, all treated as untrusted data. Output is validated: only known categories and ISO codes, length limits, and **any number not present in the sources rejects the summary**. Without a key, or when validation fails, the UI shows the publisher's own excerpt, labelled *Publisher excerpt*. AI text is always labelled *AI summary*.
- **Map.** MapLibre GL with Natural Earth boundaries served locally (no tile server). Countries are shaded by news activity. There are six toggleable layers: major, breaking, natural disasters, weather, economic, cyber. USGS and GDACS markers use official coordinates (shown with a white ring). Everything else is a **country-level** marker; locations are never guessed. Clicking a country opens its news panel.
- **Pages.** Home, Top Stories, Breaking, Explore World, Latest & Trending (one page; `/trending` redirects there), 14 categories, 8 regions, every country (`/country/jp`), story detail with a coverage timeline (new reports since the summary are flagged), article detail, search with filters, Saved, Settings, About.
- **Search.** PostgreSQL weighted full-text search over titles, keywords, organizations, people and descriptions. Country names in the query are matched to country tags. Filters: category, country, publisher, date range; ordering by relevance or latest.
- **Four themes.** Editorial (default), Midnight, Broadsheet and Slate, switched from the palette button in the header.
- **Local-only personalization.** Theme, density, preferred categories and countries, hidden publishers, auto-update, and breaking-news browser notifications.

## Repository layout

```
frontend/   Next.js 15 (App Router, React 19, TypeScript, Tailwind, React Query, MapLibre)
  src/app/api/   API route handlers (the serverless backend used on Vercel)
  src/server/    ingestion pipeline, queries, providers, AI, Postgres access (server-only)
  db/migrations/ SQL schema + seed data for the serverless backend (schema "wnp")
backend/    Spring Boot 3.5 (Java 21) – the same pipeline as a long-running service (Docker / self-hosting)
tools/      build_geo.py (country gazetteer + GeoJSON from Natural Earth), e2e/ fixture harness
docker-compose.yml, .env.example
```

## Quick start (Docker)

```bash
cp .env.example .env    # set POSTGRES_PASSWORD; optionally ANTHROPIC_API_KEY, NEWSAPI_KEY, ADMIN_TOKEN
docker compose up --build
```

Open http://localhost:3000. The first ingestion run starts a few seconds after the backend boots, and the page fills in automatically.

Only the frontend port is published. The browser talks to the backend through the frontend's `/api` proxy, so API keys never reach the client.

## Deploying to Vercel + Supabase

The production deployment runs entirely on Vercel and Supabase: the Next.js app serves both pages and
the API (`frontend/src/app/api`), and Postgres lives in Supabase.

1. **Database.** In a Supabase project, apply `frontend/db/migrations/*.sql` in order. Tables go in a
   private schema `wnp` that the Supabase Data API does not expose. Create a login role for the app
   with access to that schema only:
   ```sql
   create role wnp_app login password '<long random password>';
   grant usage on schema wnp to wnp_app;
   grant select, insert, update, delete on all tables in schema wnp to wnp_app;
   grant usage, select, update on all sequences in schema wnp to wnp_app;
   alter role wnp_app set search_path = wnp;
   ```
2. **Vercel project.** Import the repository with root directory `frontend`, then set environment
   variables (Production):
   | Variable | Value |
   | --- | --- |
   | `DATABASE_URL` | Transaction pooler URL: `postgresql://wnp_app.<project-ref>:<password>@<pooler-host>:6543/postgres`. Copy the host from Supabase's **Connect → Transaction pooler**; it differs between projects (`aws-0-…`, `aws-1-…`, `aws-2-…`). |
   | `CRON_SECRET` | Random string of at least 16 characters. Required by `/api/cron/ingest`. |
   | `ADMIN_EMAILS` | Comma-separated emails of the admins. An admin signs in with their own normal account (there is no separate admin password) and gets the Admin page at `/admin`. |
   | `ADMIN_TOKEN` | Optional. Enables the operator API `/api/admin/sources` and `/api/admin/ingest`. |
   | `ORS_API_KEY` | Optional (mark it Sensitive). A free openrouteservice key (openrouteservice.org, Standard plan: about 2,000 routes a day) turns on driving times on the live map. Used only on the server. |
   | `SUPABASE_URL` | Your Supabase project URL, e.g. `https://<ref>.supabase.co`. Turns on accounts together with the next one. |
   | `SUPABASE_PUBLISHABLE_KEY` | The project's publishable key (`sb_publishable_...`). It is meant to be public, but the app only uses it on the server. |
   | `SITE_URL` | Optional. The site's public address for email links and the Google redirect (defaults to the request's own address). |
   | `ANTHROPIC_API_KEY` | Optional. Enables AI summaries (`ANTHROPIC_MODEL` defaults to `claude-opus-5-5`). |
   | `NEWSAPI_KEY` | Optional. Registers NewsAPI sources. |
   | `NEXT_PUBLIC_SITE_URL` | Optional. Public URL used for canonical, Open Graph and Twitter metadata. Defaults to `https://newsora-app.vercel.app`. |
3. **Schedule.** Vercel Hobby crons run at most once a day (`vercel.json` keeps one as a backstop), so
   Supabase `pg_cron` + `pg_net` calls the ingestion endpoint every 5 minutes. Keep the secret in Vault:
   ```sql
   create extension if not exists pg_cron;
   create extension if not exists pg_net;
   select vault.create_secret('<CRON_SECRET>', 'wnp_cron_secret');
   select cron.schedule('wnp-ingest', '*/5 * * * *', $$
     select net.http_post(
       url := 'https://<your-app>.vercel.app/api/cron/ingest',
       headers := jsonb_build_object('Content-Type', 'application/json',
         'Authorization', 'Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name = 'wnp_cron_secret')),
       body := '{}'::jsonb, timeout_milliseconds := 300000);
   $$);
   ```

Each call fetches only the sources whose interval has elapsed (high-priority every 3 minutes, others
every 12), processes new articles within a time budget, and re-ranks stories. Trending is recalculated
every 30 minutes and archival runs daily. A row lock in `wnp.job_lock` prevents overlapping runs. The
browser polls `/api/status` every 30 seconds and refetches when a new collection has finished.

Free Supabase projects can be paused after a period of low activity; the 5-minute ingestion should keep the database in use, but check the project if updates stop.

## Local development

Requirements: Java 21, Maven, Node 20+, PostgreSQL 16.

```bash
createdb whatsnewpeeps && psql -c "create user whatsnewpeeps with password 'whatsnewpeeps'" && psql -c "grant all on database whatsnewpeeps to whatsnewpeeps"
cd backend && mvn spring-boot:run          # http://localhost:8080 (Flyway creates the schema)
cd frontend && npm install && npm run dev  # http://localhost:3000, proxies /api to BACKEND_URL (default http://localhost:8080)
```

Tests:

```bash
cd backend && mvn test           # parsing (incl. XXE/malicious feeds), sanitization, URL safety, geo, categorization, clustering, AI validator
cd frontend && npm run typecheck && npm test && npm run build
```

## Configuration

All backend settings come from environment variables. Defaults are in `backend/src/main/resources/application.yml`.

| Variable | Default | Purpose |
|---|---|---|
| `DATABASE_URL` / `DATABASE_USER` / `DATABASE_PASSWORD` | local `whatsnewpeeps` | PostgreSQL connection |
| `DATABASE_POOL_SIZE` | 15 | Hikari pool size |
| `PORT` | 8080 | Backend HTTP port |
| `SCHEDULER_ENABLED` | true | Turn background collection on or off |
| `HIGH_PRIORITY_INTERVAL_MS` | 180000 | Breaking-news feeds, GDELT, USGS, GDACS |
| `GENERAL_INTERVAL_MS` | 720000 | All other feeds |
| `TRENDING_INTERVAL_MS` | 7200000 | Trending recalculation |
| `MAINTENANCE_INTERVAL_MS` | 900000 | Re-rank, catch up on summaries, rebuild map |
| `ARCHIVAL_CRON` | `0 30 3 * * *` | Daily archival job |
| `ARCHIVE_AFTER_DAYS` / `DELETE_AFTER_DAYS` | 7 / 60 | Hide from feeds / delete |
| `ANTHROPIC_API_KEY` | *(empty)* | Enables AI summaries and categorization |
| `ANTHROPIC_MODEL` | `claude-opus-5-5` | Claude model ID |
| `AI_MAX_SUMMARIES_PER_RUN` | 40 | Cost cap per run |
| `AI_MAX_SAME_EVENT_CHECKS_PER_RUN` | 40 | Cost cap for borderline clustering checks |
| `NEWSAPI_KEY` / `NEWSAPI_COUNTRIES` | *(empty)* / `us,gb,ca,in,au` | Enables NewsAPI top headlines |
| `BREAKING_MIN_PUBLISHERS` | 3 | Independent publishers required for "breaking" |
| `ADMIN_TOKEN` | *(empty = admin API off)* | `X-Admin-Token` header for `/api/admin/*` |
| `ALLOWED_ORIGINS` | `http://localhost:3000` | CORS origins (only needed if the browser calls the backend directly) |
| `RATE_LIMIT_PER_MINUTE` | 240 | Per-IP API rate limit |

Frontend: `BACKEND_URL` is the target of the `/api` rewrite and is fixed **at build time** (Docker build arg). Optionally set `NEXT_PUBLIC_STREAM_URL` to connect the SSE stream directly to the backend instead of through the proxy.

## News sources and licensing

Sources are rows in the `news_source` table, seeded by `V3__seed_sources.sql` with 58 feeds. They can be managed at runtime through the admin API.

| Provider | What we use | Notes |
|---|---|---|
| Publisher RSS (BBC, Guardian, Al Jazeera, NYT, NPR, CBC, Global News, The Hindu, Indian Express, Hindustan Times, ABC Australia, CNBC, TechCrunch, Ars Technica, BleepingComputer, NASA) | Headline, short description, link, image URL, date | Publishers provide RSS for this kind of headline-and-link use. Check each publisher's feed terms before commercial deployment, and remove any feed whose terms don't fit your use. |
| GDELT DOC 2.0 API | Article list (title, URL, domain, date) | Open data with attribution to the GDELT Project |
| NewsAPI.org | Top headlines | The free plan is for development only; production needs a paid plan |
| USGS Earthquake feed (M4.5+, past day) | Coordinates, magnitude | U.S. public domain |
| GDACS RSS | Disaster alerts with coordinates | Joint UN/EC system; attribute GDACS |
| Toronto Police Service – Calls for Service (ArcGIS open data) | Call type, time, nearest cross streets, division, coordinates | Published as open data on the Toronto Police Public Safety Data Portal; confirm its terms before commercial use. These are initial calls, not confirmed by police; the UI says so. |
| Environment Canada weather alerts (`api.weather.gc.ca`) | Alert name, area polygon, colour level, expiry | Open Government Licence – Canada; attribute Environment and Climate Change Canada |
| Hydro-Québec outages (`pannes-interruptions`) | Real-time power outages in Québec: customers affected, cause, crew status, estimated restoration | CC BY-NC 4.0 (non-commercial use only) |
| Region of Waterloo, City of Cambridge, City of Brampton (ArcGIS open data) | Current road closures and lane restrictions (low-impact work skipped; contact details never requested) | Region of Waterloo Open Data Licence; City of Cambridge Open Data Licence; City of Brampton CC BY |
| DriveBC Open511 | Active road events (incidents, closures, construction) | Open Government Licence – British Columbia |
| City of Toronto road restrictions | Unplanned and high-impact closures | Open Government Licence – Toronto |
| OpenFreeMap (basemap tiles for the live map) | Vector tiles | Free, no key; OpenStreetMap data © OpenStreetMap contributors |
| Nominatim (location address search) | Geocoding, ≤1 request/s, cached 24 h, server-side only | OpenStreetMap Foundation usage policy |

| Environment Canada city pages (`api.weather.gc.ca`, citypageweather-realtime) | Current conditions and today's forecast for the briefing | Open Government Licence – Canada |
| Local publisher RSS (insauga, CityNews Toronto/Montreal/Kitchener, Global News Toronto/Montreal/Kitchener, CambridgeToday, Courrier Laval, Le Journal de Montréal) | Headline, link, date for local news in the briefing | Same headline-and-link use as the other publisher feeds; check each publisher's feed terms before commercial use |

Not used: X/Twitter (API access is paid and scraping breaks its terms); Ontario and other provinces' 511 feeds (they need a free developer key, a possible next step); TTC service alerts (no documented public licence).

Incident endpoints: `GET /api/incidents?hours=0..48` returns active incidents (plus those seen in the last N hours) and feed health; `GET /api/geocode?q=…` proxies address search. Incidents are snapshot feeds: each run upserts the latest items and marks missing ones inactive (table `incident`, migration `005_incidents.sql`).

Newsora never scrapes article pages and never stores or displays full article text. It shows headlines, short descriptions or AI summaries, and always links to the original publisher. Images are hot-linked over https with `referrerpolicy="no-referrer"` and are not re-hosted.

### Admin API

Enabled only when `ADMIN_TOKEN` is set.

```bash
curl -H "X-Admin-Token: $ADMIN_TOKEN" localhost:8080/api/admin/sources                    # list + health
curl -X POST -H "X-Admin-Token: $ADMIN_TOKEN" -H 'Content-Type: application/json' \
     -d '{"name":"Example","website":"https://example.com","feedUrl":"https://example.com/rss","sourceType":"RSS","priority":"NORMAL","credibilityWeight":0.8}' \
     localhost:8080/api/admin/sources                                                      # add
curl -X PATCH -H "X-Admin-Token: $ADMIN_TOKEN" -H 'Content-Type: application/json' -d '{"active":false}' \
     localhost:8080/api/admin/sources/12                                                   # disable
curl -X POST -H "X-Admin-Token: $ADMIN_TOKEN" localhost:8080/api/admin/ingest             # run all sources now
```

Public status: `GET /api/status` returns the last successful update, staleness, provider health and AI state.

## Security

- External API calls happen only in the backend. Keys come from the environment and never appear in frontend code or responses.
- Feed XML is parsed with DOCTYPE and external entities disabled (XXE-safe). Responses are capped at 5 MB.
- All feed text is converted to plain text with Jsoup. React renders it as text only, with no `dangerouslySetInnerHTML`. Map popups are built with `textContent`.
- Only `http(s)` URLs without credentials are stored and rendered. Image URLs must be https. External links use `rel="noopener noreferrer nofollow"`.
- Feed and article content is treated as untrusted data. In AI prompts it is wrapped in a delimited block, with an explicit instruction never to follow instructions found inside it.
- Request parameters are validated with bean-validation patterns. SQL uses bound parameters only.
- Per-IP rate limiting. The `/api/admin` endpoints use a constant-time token comparison. Error responses are generic.
- The frontend sends a strict CSP (`script-src 'self'`, `connect-src 'self' https://tiles.openfreemap.org`, `frame-ancestors 'none'`) and the usual hardening headers.

## Reliability

Each source tracks its last attempt, last success, last error, consecutive failures and an exponential backoff window. Failures in one provider never block the others. The HTTP layer retries transient errors, honours `Retry-After` on 429/503, and uses ETag/Last-Modified conditional requests. When the AI provider rate-limits or rejects the key, AI calls pause and summaries fall back to excerpts. They are never invented.

## End-to-end test harness

`tools/e2e` runs the full pipeline offline against clearly labelled synthetic feeds. Every fixture title starts with `[TEST]`. Use it only in a separate database.

```bash
python3 tools/e2e/make_feeds.py /tmp/feeds && (cd /tmp/feeds && python3 -m http.server 8099 --bind 127.0.0.1) &
createdb whatsnewpeeps_e2e
DATABASE_URL=jdbc:postgresql://localhost:5432/whatsnewpeeps_e2e SCHEDULER_ENABLED=false java -jar backend/target/*.jar  # migrate, then stop
psql whatsnewpeeps_e2e -f tools/e2e/setup_db.sql        # disables real sources, adds the 3 fixture feeds
DATABASE_URL=... PORT=8081 HIGH_PRIORITY_INTERVAL_MS=20000 java -jar backend/target/*.jar
python3 tools/e2e/make_feeds.py /tmp/feeds --extra       # adds a new item: watch it appear in the open page without reloading
```

## Brand

Newsora's identity, colours, typography and asset list are documented in [`docs/brand.md`](docs/brand.md). Logo and icon files live in `frontend/public/brand/`; regenerate them with the scripts in `frontend/tools/brand/`.

Some technical names keep the old **WhatsNewPeeps** spelling on purpose, because renaming them would break existing data or deployments: the database schema `wnp` and role `wnp_app`, the local `whatsnewpeeps` database/user defaults, browser storage keys (`wnp.*`) and the `wnp_admin` cookie (renaming them would wipe saved offices and sign everyone out), the Java package `com.whatsnewpeeps` and its Maven coordinates, and the old `whatsnewpeeps.vercel.app` address, which stays attached to the Vercel project (now named `newsora`, live at `newsora-app.vercel.app`) so existing links and the `pg_cron` ingestion job keep working.

## Regenerating map data

`tools/build_geo.py` builds `backend/src/main/resources/geo/countries.json` (237 countries with aliases, demonyms, capitals and major cities, used for country tagging) and `frontend/public/geo/countries.geojson` from Natural Earth 1:50m Admin 0 boundaries (public domain).

### Account setup in Supabase (one time)

1. **Authentication → URL Configuration.** Site URL: the site's address (for example `https://whatsnewpeeps.vercel.app`). Redirect URLs: add `https://whatsnewpeeps.vercel.app/**` (and any other address the site is served from).
2. **Authentication → Emails → SMTP Settings.** Supabase's built-in sender only delivers to members of the Supabase team and only a couple of emails an hour, so turn on a custom SMTP server for confirmation and reset emails. A free option that needs no domain: Gmail with an app password (host `smtp.gmail.com`, port 465, the Gmail address as user and sender, the 16-character app password). Brevo's free plan also works with a verified single sender.
3. **Google sign-in (optional).** In Google Cloud Console create an OAuth client (type Web application) with the authorized redirect URI `https://<ref>.supabase.co/auth/v1/callback`, then paste its client ID and secret into **Authentication → Sign In / Providers → Google** and enable it. The "Continue with Google" button appears on its own within ten minutes.
