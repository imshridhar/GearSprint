# GearSprint

An open-source, full-stack platform for hosting **hackathons, coding sprints, technical challenges, team registrations, jury evaluations, live leaderboards, and co-host partnerships** — built as a `pnpm` monorepo with **Next.js 16**, **React 19**, **TypeScript**, **MongoDB**, **NextAuth.js**, **Cloudflare R2**, and **VAPID Web Push**.

---

## Key Features

### Public Portal (`apps/web`)
- **Events & Challenges Directory (`/`, `/events`)**: Browse upcoming, live, and completed hackathons, coding sprints, workshops, and partner challenges with search and category/status filtering.
- **Dynamic Registration Forms (`/events/[slug]`)**: Configurable solo and team registration workflows, custom questions, track/problem-statement selection, capacity limits, duplicate prevention, and automatic reference IDs.
- **Live Results & Podium Showcase (`/events/[slug]`)**: Published round scores, filterable track leaderboards, and verified winner showcases.
- **Co-Host & Partnership Portal (`/co-host`)**: Dedicated inquiry form for colleges, tech communities, and sponsors (`POST /api/co-host`) with rate limiting, reference ID generation, and instant admin notifications.
- **SEO & PWA Ready**: Dynamic OpenGraph/Twitter images, `sitemap.xml`, `robots.txt`, JSON-LD structured data, and offline fallback (`/offline`).

### Admin & Evaluator Portal (`apps/admin`)
- **Two-Factor Admin Authentication (`/login`)**: Bcrypt-hashed passwords, 6-digit email OTP verification, and database-backed account lockout protection.
- **Events & Registration Management (`/events`)**: Full event CRUD, dynamic registration form builder, schedule/prizes/rules/FAQs/winners management, visibility toggles (`Show`/`Hide`), and CSV registration export.
- **Evaluation Control Center (`/events`)**: Configure weighted judging rubrics, generate time-bounded temporary judge passcodes, monitor real-time scoring, and publish results or declare top winners.
- **Evaluator Portal (`/evaluate`)**: Dedicated judge workspace authenticated via temporary event-scoped access codes with track filtering and real-time scorecard submission.
- **Co-Host Inquiries Dashboard (`/co-host`)**: Track, filter, search, assign owners, add internal notes, and update statuses (`new`, `reviewing`, `contacted`, `approved`, `archived`) for incoming partnership leads.
- **Activity Audit & Admin Team (`/activity`, `/admins`)**: Security and mutation audit logs, plus superadmin role/permission (`read`/`write`) management.
- **Media & Notifications**: Cloudflare R2 image uploads (with local `/public/uploads` fallback and magic-byte validation) and VAPID Web Push notifications.

### Shared Core (`packages/shared`)
- **`@gearsprint/shared`**: Centralized Mongoose models (`Event`, `EventRegistration`, `Evaluator`, `EvaluationSubmission`, `CoHostInquiry`, `Admin`, `ActivityLog`, `PushSubscription`), Zod validation schemas, and shared constants.

---

## Tech Stack

| Layer | Technology |
| --- | --- |
| Framework | Next.js 16 (App Router), React 19, TypeScript |
| Monorepo | `pnpm` Workspaces |
| Database | MongoDB with Mongoose |
| Validation | Zod |
| Authentication | NextAuth.js + 6-digit Email OTP + HttpOnly Evaluator Sessions |
| Storage | Cloudflare R2 (`@aws-sdk/client-s3`) with local fallback |
| Notifications | Web Push (`web-push` / VAPID) & Nodemailer (SMTP) |
| CI | GitHub Actions (`pnpm typecheck`, `pnpm lint`, `pnpm build`) |

---

## Project Structure

```text
events/
├── .github/workflows/
│   └── ci.yml                       # Lint, typecheck & production build CI
├── apps/
│   ├── web/                         # Public Portal (@gearsprint/web, port 3000)
│   │   ├── app/                     # Pages, API routes, OG images, sitemap, offline
│   │   ├── components/              # Registration form, results explorer, co-host form
│   │   └── public/                  # Icons, PWA manifest, service worker
│   └── admin/                       # Admin & Evaluator Portal (@gearsprint/admin, port 3001)
│       ├── scripts/                 # seed-admin.ts, seed-events.ts
│       └── src/
│           ├── app/                 # Events, Co-Host, Evaluate, Activity, Admins, APIs
│           ├── components/          # Dashboards, EvaluationManagerModal, EvaluatorPortal
│           └── lib/                 # Auth, DB, mail, permissions, R2, rate-limit
├── packages/
│   └── shared/                      # @gearsprint/shared (models, schemas, constants)
├── .env.example                     # Environment variable template
├── LICENSE                          # MIT License
├── SECURITY.md                      # Security policy & hardening overview
└── package.json                     # Workspace scripts
```

---

## Prerequisites

- **Node.js** `>= 20.0.0`
- **pnpm** `10.x` (`corepack enable` or `npm i -g pnpm@10.33.0`)
- **MongoDB** (local instance or MongoDB Atlas connection string)
- *Optional*: SMTP credentials (for 2FA OTP emails; falls back to console logs in development) and Cloudflare R2 credentials (for object storage; falls back to local disk in development)

---

## Quick Start

### 1. Clone & Install Dependencies

```bash
git clone <your-repo-url>
cd events
pnpm install
```

### 2. Configure Environment Variables

Copy `.env.example` to `.env` (and optionally into `apps/web/.env` and `apps/admin/.env` if running apps independently):

```bash
cp .env.example .env
```

Generate a `NEXTAUTH_SECRET` and VAPID keys:

```bash
openssl rand -base64 32
pnpm generate-vapid
```

### 3. Seed Initial Admin & Sample Events (Optional)

```bash
pnpm seed:admin
pnpm seed:events
```

### 4. Start Development Servers

Run each app in its own terminal:

```bash
# Public Portal -> http://localhost:3000
pnpm dev:web

# Admin & Evaluator Portal -> http://localhost:3001
pnpm dev:admin
```

---

## Environment Variables

See [`.env.example`](./.env.example) for the full template. Key variables include:

| Variable | Description |
| --- | --- |
| `MONGODB_URI` | MongoDB connection string |
| `MONGODB_DB_NAME` | Database name (defaults to `events`) |
| `NEXTAUTH_SECRET` | Secret for NextAuth sessions and default revalidation token |
| `NEXTAUTH_URL` | Admin app URL (e.g. `http://localhost:3001`) |
| `REVALIDATE_SECRET` | Optional dedicated secret for `/api/revalidate` between admin and web |
| `ADMIN_EMAIL` / `ADMIN_PASSWORD` | Initial superadmin credentials used by `pnpm seed:admin` |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM` | Optional SMTP config for admin 2FA OTP emails |
| `NEXT_PUBLIC_VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT` | Web Push notification keys |
| `NEXT_PUBLIC_SITE_URL`, `NEXT_PUBLIC_ADMIN_URL`, `NEXT_PUBLIC_MAIN_SITE_URL` | Public, admin, and main site URLs |
| `NEXT_PUBLIC_BRAND_NAME`, `NEXT_PUBLIC_SITE_NAME` | Configurable brand and portal names (default: `GearSprint`) |
| `NEXT_PUBLIC_CONTACT_EMAIL`, `NEXT_PUBLIC_CONTACT_PHONE`, `NEXT_PUBLIC_WHATSAPP_CONTACT`, `NEXT_PUBLIC_CONTACT_ADDRESS`, `NEXT_PUBLIC_X_HANDLE`, `NEXT_PUBLIC_INSTAGRAM_HANDLE` | Public contact details and social handles |
| `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET_NAME`, `R2_PUBLIC_URL` | Optional Cloudflare R2 storage credentials |

---

## Available Scripts

| Command | Description |
| --- | --- |
| `pnpm dev:web` | Start the public portal on port `3000` |
| `pnpm dev:admin` | Start the admin & evaluator portal on port `3001` |
| `pnpm build:shared` | Compile `@gearsprint/shared` |
| `pnpm build` | Build `@gearsprint/shared`, `@gearsprint/web`, and `@gearsprint/admin` |
| `pnpm typecheck` | Run TypeScript checks across all workspace packages |
| `pnpm lint` | Run ESLint (`web`) and TypeScript checks (`admin`) |
| `pnpm seed:admin` | Create/update the initial superadmin account |
| `pnpm seed:events` | Seed sample hackathon and workshop events |
| `pnpm generate-vapid` | Generate VAPID public/private key pair for Web Push |

---

## Security

See [SECURITY.md](./SECURITY.md) for details on authentication, rate limiting, upload validation, HTTP security headers, and responsible vulnerability disclosure.

---

## License

This project is open source and licensed under the [MIT License](./LICENSE).
