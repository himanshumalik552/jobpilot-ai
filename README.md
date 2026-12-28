# JobPilot AI

JobPilot AI is a responsive, installable (PWA) job search and ATS-friendly resume assistant built with React + TypeScript + Vite + Material UI (frontend) and NestJS + TypeScript + PostgreSQL (backend).

## Accounts & API Keys Checklist

Only PostgreSQL and JWT secrets are required for **Phase 1**. Later phases activate optional external services:

- [ ] **PostgreSQL 16+ & Redis 7+** (local Docker Compose or managed service) — *Phase 1 (Postgres) / Phase 3 (Redis)*
- [ ] **Google OAuth Client ID** (Google Cloud Console) — *Phase 1 optional, enables Google sign-in*
- [ ] **Gemini API key** (Google AI Studio) — *Phase 2+ (AI resume parsing, keyword extraction, tailoring)*
- [ ] **S3-compatible object storage** (AWS S3, Cloudflare R2, Supabase Storage, or local MinIO via `--profile storage`) — *Phase 2+*
- [ ] **Adzuna API** (`ADZUNA_APP_ID`, `ADZUNA_APP_KEY`) — *Phase 3*
- [ ] **Jooble API** (`JOOBLE_API_KEY`) — *Phase 3*
- [ ] **JSearch on RapidAPI** (`JSEARCH_RAPIDAPI_KEY`) — *Phase 3*
- [ ] **Web Search API** (Brave Search or Serper API key) — *Phase 5 (career page discovery)*
- [ ] **Email service** (Resend or SendGrid API key + verified sender) — *Phase 6 (alerts & daily digest)*
- [ ] **Hosting & legal pages** (Render/Railway/VPS + Vercel/Netlify, Privacy Policy & Terms URLs) — *Phase 7*

## Monorepo Layout

- `apps/api` — NestJS modular monolith, TypeORM migrations, Swagger OpenAPI 3 (`/api/docs`, `/api/docs-json`)
- `apps/web` — React + Vite + MUI frontend with PWA support and Orval-generated typed API client

## Quickstart (All Phases Implemented)

See [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) for local + production deployment instructions and [docs/SECURITY_REVIEW.md](docs/SECURITY_REVIEW.md) for security controls and pre-production hardening.

1. Copy `.env.example` to `apps/api/.env` (and optionally create `apps/web/.env` from `apps/web/.env.example`) and fill in `DATABASE_URL` plus strong JWT secrets.
2. Start Postgres and Redis: `pnpm docker:up` (or point `DATABASE_URL` at an existing local PostgreSQL instance).
3. Install dependencies: `pnpm install`.
4. Run migrations: `pnpm db:migrate`.
5. Start API and web in parallel: `pnpm dev`.
   - Web app: `http://localhost:5173`
   - API health: `http://localhost:3000/api/health`
   - Swagger UI: `http://localhost:3000/api/docs`
   - OpenAPI JSON: `http://localhost:3000/api/docs-json`
6. Regenerate the typed frontend API client after backend DTO/controller changes:
   - Live from running API: `pnpm generate:api`
   - Or export snapshot offline first: `pnpm openapi:export && pnpm --filter @jobpilot/web generate:api:file`
