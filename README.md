# RoleRaccoon 🦝

Toronto-focused job board for SWE, Data, and Research roles — with an anti-ghost filter that verifies every listing before showing it.

## Features

- **Anti-Ghost System** — confidence scores, closed-phrase detection, apply-URL liveness checks
- **3 Job Categories** — Software Engineering, Data/ML, Research
- **Multiple Sources** — Greenhouse, Lever, Workday (best-effort), LinkedIn/Indeed placeholders
- **Dashboard UI** — stats bar, filter sidebar, job cards with source + confidence badges
- **Admin Panel** — trigger scrapes/verification, view source health and run logs
- **BullMQ + Redis** — background job processing with graceful cron fallback

---

## Local Setup

### Prerequisites

- Node.js 18+
- PostgreSQL 14+
- Redis (optional — app falls back to direct script invocation if unavailable)

### 1. Clone and install

```bash
git clone <repo>
cd role-raccoon
npm install
```

### 2. Configure environment

```bash
cp .env.example .env
```

Edit `.env`:

| Variable | Required | Description |
|---|---|---|
| `DATABASE_URL` | Yes | PostgreSQL connection string |
| `REDIS_URL` | No | Redis URL — omit to use cron/script mode |
| `ADMIN_TOKEN` | Yes | Secret token for `/api/admin/*` routes |
| `SCRAPE_USER_AGENT` | No | Custom UA string for HTTP requests |
| `NEXT_PUBLIC_APP_NAME` | No | App name shown in header |

### 3. Run database migrations

```bash
npm run prisma:migrate
```

Or to apply without generating migration files (production reset):

```bash
npx prisma db push
```

### 4. Generate Prisma client

```bash
npm run prisma:generate
```

### 5. Seed demo data

```bash
npm run db:seed
```

Seeds 12 sample Toronto jobs with mixed statuses (active, likely_closed, closed) to demonstrate the anti-ghost filter.

### 6. Start development server

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

---

## Running Scraping

### Via script (no Redis needed)

```bash
# Run all enabled sources
npm run scrape:run

# Run a single source
npm run scrape:run -- --source greenhouse
npm run scrape:run -- --source lever
npm run scrape:run -- --source workday
```

### Via admin UI

1. Visit [http://localhost:3000/admin](http://localhost:3000/admin)
2. Enter your `ADMIN_TOKEN`
3. Click **Run All Scrapes**

### Via API

```bash
curl -X POST http://localhost:3000/api/admin/scrape \
  -H "x-admin-token: your-token" \
  -H "Content-Type: application/json" \
  -d '{"source": "greenhouse"}'
```

---

## Running Verification

Verification checks each active/likely-closed job for URL liveness, closed phrases, apply-button presence, and deadline expiry.

```bash
# Verify up to 50 jobs not checked in 6h
npm run verify:run

# Custom batch
npm run verify:run -- --limit 100 --older-than-hours 12
```

Or via admin UI → **Run Verification**.

---

## Confidence Score Logic

| Check | Delta |
|---|---|
| Recently seen (<3 days) | +30 |
| Apply URL alive | +25 |
| Apply button/signal present | +20 |
| Closed phrase detected | −40 |
| Stale >21 days without refresh | −30 |
| Deadline passed (hard fail) | −50 |

**Status mapping:**

| Score | Status |
|---|---|
| ≥65 (no hard fail) | `active` |
| 35–64 | `likely_closed` |
| <35 or hard fail | `closed` |

---

## API Reference

All endpoints return JSON.

### Public

| Method | Path | Description |
|---|---|---|
| `GET` | `/api/jobs` | List jobs with filters + pagination |
| `GET` | `/api/jobs/[id]` | Job detail + verification logs |

**Query params for `GET /api/jobs`:**

| Param | Type | Example |
|---|---|---|
| `category` | `swe\|data\|research` | `?category=swe` |
| `keywords` | string | `?keywords=golang` |
| `location` | string | `?location=Toronto` |
| `employmentType` | `remote\|hybrid\|on-site` | `?employmentType=hybrid` |
| `postedWindow` | `24h\|7d\|14d\|30d` | `?postedWindow=7d` |
| `includelikelyclosed` | `true\|false` | `?includelikelyclosed=true` |
| `includeclosed` | `true\|false` | `?includeclosed=true` |
| `page` | number | `?page=2` |
| `limit` | 1–100 | `?limit=50` |

### Admin (requires `x-admin-token` header)

| Method | Path | Description |
|---|---|---|
| `POST` | `/api/admin/scrape` | Trigger scrape (`{"source":"greenhouse"}` or empty body for all) |
| `POST` | `/api/admin/verify` | Trigger verification batch (`{"limit":50,"olderThanHours":6}`) |
| `GET` | `/api/admin/runs` | Recent scrape runs + source health |

---

## Source Adapters

### Greenhouse

Uses the public Greenhouse Boards JSON API (`boards-api.greenhouse.io`). No auth required. Company board tokens are listed in `lib/scrapers/greenhouse.ts`.

**Known limitations:** Board token list is curated manually. Add tokens for new companies.

### Lever

Uses the public Lever postings API (`api.lever.co/v0/postings/{slug}`). No auth required.

**Known limitations:** Company slug list is curated manually.

### Workday

Attempts the undocumented Workday CXS JSON endpoint, with a Cheerio HTML fallback.

**Known limitations:**
- Workday frequently renders listings client-side (JavaScript). The HTML fallback may return 0 results for heavily JS-rendered pages.
- For full Workday support, replace the adapter with a Playwright-based scraper (see code comments).
- Tenant URLs and board names require manual verification per-company.

### LinkedIn / Indeed

Placeholders only. Disabled by default in `SourceConfig`. Enable them after implementing the adapter:

- **LinkedIn**: Requires the LinkedIn Jobs API (paid) or OAuth user credentials. Web scraping LinkedIn violates their ToS.
- **Indeed**: Requires the Indeed Publisher API.

---

## Legal & Ethics Notice

RoleRaccoon is intended for personal job-search use. When operating this tool:

1. **Respect `robots.txt`** — each adapter checks the source's public-facing API endpoints, not crawling protected paths.
2. **Use reasonable rate limits** — default delays are built into each adapter (1–3s between requests). Do not reduce these.
3. **Comply with site terms** — LinkedIn and Indeed adapters are placeholders precisely because their ToS prohibit scraping.
4. **Do not store personal data** — the schema stores only job listing metadata, not applicant data.

---

## Project Structure

```
app/
  page.tsx               # Dashboard (server component)
  jobs/[id]/page.tsx     # Job detail
  admin/page.tsx         # Admin panel
  api/
    jobs/route.ts        # GET /api/jobs
    jobs/[id]/route.ts   # GET /api/jobs/:id
    admin/scrape/        # POST /api/admin/scrape
    admin/verify/        # POST /api/admin/verify
    admin/runs/          # GET /api/admin/runs

components/
  JobCard.tsx            # Job listing card
  FilterSidebar.tsx      # Client-side filter controls
  StatsBar.tsx           # Active/closed stats row
  ConfidenceBadge.tsx    # Confidence score + status pill
  SourceBadge.tsx        # ATS source pill
  CategoryBadge.tsx      # Job category pill
  AdminControls.tsx      # Admin action buttons (client)
  Pagination.tsx         # Page controls (client)

lib/
  prisma.ts              # Prisma client singleton
  redis.ts               # Redis client (optional)
  queue.ts               # BullMQ / cron fallback
  scrapeRunner.ts        # Core scrape orchestration
  scrapers/
    types.ts             # Adapter interface + helpers
    greenhouse.ts        # Greenhouse adapter
    lever.ts             # Lever adapter
    workday.ts           # Workday adapter (best-effort)
    index.ts             # Adapter registry
  verification/
    verifyJob.ts         # Confidence scoring engine
  validators/
    jobs.ts              # Zod schemas for API query params

prisma/
  schema.prisma          # Data model
  seed.ts                # Demo data

scripts/
  scrape.ts              # CLI scrape runner
  verify.ts              # CLI verify runner
```
