# Connector

**Connector** is a complete AI-powered sales automation SaaS. It combines a secure multi-user CRM with Apollo lead sourcing, contact enrichment, OpenAI-generated email sequences, automated Gmail campaigns, reply classification, automatic Google Calendar scheduling, and an always-on AI sales agent named **Dottie**.

The codebase includes:

- Next.js 15 App Router, React 19, TypeScript and Tailwind CSS
- Supabase Auth, Postgres with strict row-level security, and private user-file storage
- A clearly labeled local SQLite development mode for running the whole product without external credentials
- Real Apollo, OpenAI, Gmail API and Google Calendar API integrations when keys are configured
- A database-driven automation worker for campaign sends, reply polling, meeting scheduling and Dottie analysis
- Per-user encrypted Google OAuth token storage with AES-256-GCM
- Modern, responsive premium SaaS UI with dashboards, analytics, reports, notifications and onboarding

---

## 1. Quick start (local development mode)

Node 20+ is required (Node 22+ recommended for built-in `node:sqlite`).

```bash
npm install
cp .env.example .env.local
npm run dev
```

A ready-to-use `.env.local` is already included with safe local defaults. Open <http://localhost:3000> and sign in with:

```text
demo@connector.local
demo1234
```

Local mode stores everything in `.data/connector.db` and uploads in `.data/uploads/`. It seeds a realistic demo workspace on first run. When Apollo, OpenAI or Google credentials are absent, Connector uses **labeled local simulators** so the full workflow can be tested end to end. No simulator is used in production mode; missing production credentials produce explicit configuration errors.

To reset/seed local data:

```bash
npm run db:seed
```

---

## 2. Production setup with Supabase

### 2.1 Create the project

1. Create a Supabase project.
2. Run [`supabase/migrations/0001_init.sql`](supabase/migrations/0001_init.sql) in the Supabase SQL editor. It creates all tables, indexes, RLS policies, a `user-files` private storage bucket, auth profile triggers and timestamps.
3. Enable Email auth in **Authentication → Providers**. Add `http://localhost:3000/auth/callback` (and your production equivalent) to allowed redirect URLs.
4. Create a service-role key and keep it server-side only.

### 2.2 Environment

Copy `.env.example` to `.env.local` and set:

```env
DATA_MODE=supabase
NEXT_PUBLIC_APP_URL=https://your-domain.com
NEXT_PUBLIC_SUPABASE_URL=https://YOUR_PROJECT.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=...
SUPABASE_SERVICE_ROLE_KEY=...
TOKEN_ENCRYPTION_KEY=<base64 32-byte key>
CRON_SECRET=<long random string>
```

Generate encryption keys with:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"
```

### 2.3 External APIs

```env
OPENAI_API_KEY=...
OPENAI_MODEL=gpt-4.1-mini
APOLLO_API_KEY=...
GOOGLE_CLIENT_ID=...
GOOGLE_CLIENT_SECRET=...
GOOGLE_REDIRECT_URI=https://your-domain.com/api/integrations/google/callback
```

Google OAuth scopes requested per user: Gmail read/send/modify, Calendar read/events, user email and OpenID. Refresh tokens are encrypted before storage. Users connect independently from **Integrations**; each user's campaigns send from their own Gmail account and meetings are created on their own Calendar.

### 2.4 Scheduled automation

The worker endpoint is `POST|GET /api/cron/automation`. Configure Vercel Cron (see `vercel.json`) or any external scheduler to call it every 5–10 minutes with:

```text
Authorization: Bearer <CRON_SECRET>
```

Each run:

1. Sends all due campaign steps through the connected user's Gmail account.
2. Polls unread Gmail messages, classifies replies with OpenAI, pauses enrollments and creates notifications.
3. Detects meeting intent, finds a free calendar slot and creates a Google Calendar event with Google Meet.
4. Runs Dottie to detect cold leads, stalled campaigns, delivery errors and warm replies, then creates actionable recommendations.

---

## 3. Product map

| Area | What it does |
|---|---|
| Dashboard | Live KPIs, engagement trend, pipeline health, activity feed and quick actions |
| Leads | Apollo search, CSV import, manual creation, enrichment, AI scoring, bulk actions, files, activity history |
| Campaigns | AI sequence generation, step editor, enrollment, activation/pause, delivery logs, performance |
| AI Replies | Gmail reply polling, intent/sentiment classification, suggested replies, send/schedule/dismiss |
| Meetings | Manual and automatic scheduling, calendar events, Meet links, cancellation |
| Dottie | Pipeline analysis, cold-lead detection, meeting recommendations, one-click actions |
| Analytics | Reply rates, funnel, campaign performance, lead sources, activity trends |
| Reports | Generate saved reports and download real CSV exports |
| Integrations | Gmail/Calendar OAuth, Apollo/OpenAI status, configuration guidance |
| Settings | Profile, ICP, tone and product context used by all AI features |
| Notifications | Real-time-style in-app notification center backed by database records |

---

## 4. Security and architecture notes

- All Postgres tables have RLS policies scoped to `auth.uid()`; service-role access is used only by the authenticated cron worker.
- Google access and refresh tokens are encrypted with AES-256-GCM using `TOKEN_ENCRYPTION_KEY` before being stored.
- OAuth state is signed, short-lived and bound to the current user.
- Mutations verify the request origin; auth and expensive endpoints have in-memory rate limits.
- All API input is validated with Zod; API routes use a shared error handler that avoids leaking internals.
- File uploads are restricted to 10 MB, sanitized and stored under per-user paths. Supabase Storage policies enforce the same path ownership.
- The data layer uses a common adapter interface with two drivers: Supabase/Postgres for production and SQLite for local development. The UI and automation code are identical in both modes.
- Campaign enrollment and send state are stored in the database, so automation is retry-safe and horizontally scalable.

---

## 5. Commands

```bash
npm run dev        # start development server
npm run build      # production build
npm run start      # run production build
npm run typecheck  # TypeScript validation
npm run lint       # Next.js lint
npm run test       # Vitest
npm run db:seed    # seed local development data
```

---

Connector is a product scaffold intended to be deployed with your own credentials. Keep `.env.local`, service-role keys and OAuth secrets out of source control.
