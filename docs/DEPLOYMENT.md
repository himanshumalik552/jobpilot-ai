# JobPilot AI — Deployment Guide

## 1. Local Development

1. Copy `.env.example` to `apps/api/.env` (and `apps/web/.env.example` to `apps/web/.env`).
2. Generate strong secrets (`JWT_ACCESS_SECRET` and `JWT_REFRESH_SECRET`, >= 32 random bytes, different values).
3. Start PostgreSQL and Redis via Docker Compose:
   ```bash
   pnpm docker:up
   ```
   Optional S3-compatible local storage (MinIO):
   ```bash
   docker compose --profile storage up -d
   ```
4. Apply database migrations (never auto-synced in production):
   ```bash
   pnpm db:migrate
   ```
5. Run API and frontend together:
   ```bash
   pnpm dev
   ```
   - Web app: `http://localhost:5173`
   - API health: `http://localhost:3000/api/health`
   - Swagger UI: `http://localhost:3000/api/docs`
   - OpenAPI JSON: `http://localhost:3000/api/docs-json`

## 2. Production Deployment

### Backend (Render, Railway, or VPS + Docker)
- Build image using `apps/api/Dockerfile` from repo root:
  ```bash
  docker build -f apps/api/Dockerfile -t jobpilot-api .
  ```
- Required production environment variables:
  - `NODE_ENV=production`
  - `DATABASE_URL` (PostgreSQL 16+ with `DB_SSL=true` on managed databases)
  - `DB_RUN_MIGRATIONS_ON_START=false` (run `pnpm db:migrate` as a release step before shifting traffic)
  - `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET` (distinct, >= 32 chars)
  - `COOKIE_SECURE=true` (HTTPS required)
  - `FRONTEND_URL`, `CORS_ORIGINS` (exact HTTPS origin of the frontend)
  - `STORAGE_PROVIDER=s3` + `S3_ENDPOINT`, `S3_REGION`, `S3_BUCKET`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`
  - Optional integrations: `GEMINI_API_KEY`, `GOOGLE_CLIENT_ID`, `ADZUNA_APP_ID`/`ADZUNA_APP_KEY`, `JOOBLE_API_KEY`, `JSEARCH_RAPIDAPI_KEY`, `BRAVE_SEARCH_API_KEY`/`SERPER_API_KEY`, `RESEND_API_KEY`/`SENDGRID_API_KEY`, `PUBLIC_ATS_BOARDS`, `JSON_LD_CAREER_URLS`.
- Health check path: `GET /api/health`.

### Frontend (Vercel or Netlify)
- Root directory: `apps/web`
- Build command: `pnpm --filter @jobpilot/web build` (or `npm run build` from `apps/web`)
- Publish directory: `dist`
- SPA rewrite rule: route all non-asset requests to `/index.html`.
- Env vars:
  - `VITE_API_BASE_URL=https://api.your-domain.com`
  - `VITE_GOOGLE_CLIENT_ID=...` (optional)

### Mobile Packaging (Optional Capacitor)
- Build `apps/web/dist` and wrap with Capacitor — no UI rewrite required.
- Note: configure CORS origins for Capacitor schemes (`capacitor://localhost`, `http://localhost`).
