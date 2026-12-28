# JobPilot AI — Security & Compliance Review

## Controls Implemented

1. **Authentication & Sessions**
   - Passwords hashed with `bcryptjs` (12 salt rounds); `password_hash` and `google_sub` use `select: false`.
   - Short-lived JWT access token (`15m`, held in memory in the browser — never `localStorage`).
   - Rotating JWT refresh tokens (`7d`) stored as SHA-256 hashes in PostgreSQL (`refresh_tokens`), sent via `HttpOnly; SameSite=Lax` cookie, with reuse detection that revokes all sessions for a user on replay.
   - Google OAuth ID tokens are strictly verified server-side via `google-auth-library` with audience check and `email_verified === true`.

2. **Authorization & User Scoping**
   - Global `JwtAuthGuard` protects every route by default; public routes require explicit `@Public()`.
   - Every user-owned query (`profiles`, `resumes`, `resume_versions`, `applications`, `followed_companies`, `notifications`, `exports`) filters strictly by `userId: currentUser.id`.
   - Account deletion (`DELETE /api/users/me`) requires `confirmEmail` matching the authenticated email, deletes stored files, cascades DB rows, and clears the auth cookie.

3. **Input Validation & Transport Security**
   - Global `ValidationPipe` with `whitelist: true`, `forbidNonWhitelisted: true`, and `transform: true`.
   - `helmet()` security headers, strict allowlisted CORS with `credentials: true`, global `@nestjs/throttler` rate limiting, and Zod environment validation at boot (refusing weak/identical JWT secrets in production).
   - File uploads enforce 10 MB size cap, PDF/DOCX MIME & extension allowlist, and randomized storage keys with path-traversal protection on local fallback.

4. **SSRF & Legal Job Platform Rules**
   - Outbound URL fetches (`safeFetch` in `common/utils/url-safety.ts`) enforce `http:`/`https:`, block loopback/private/link-local IP ranges and internal hostnames, and apply strict request timeouts.
   - LinkedIn and Naukri hosts are explicitly excluded from automated fetching; `json_ld` source parses `robots.txt` via `robots-parser` before fetching any career page.
   - Assisted apply strictly enforces `confirmed === true` before recording submission; zero automatic job applications occur.

5. **AI Guardrails**
   - All Gemini calls execute exclusively on the backend behind the `AiProvider` interface.
   - Every prompt prepends `ANTI_HALLUCINATION_RULE` forbidding invented employers, job titles, dates, degrees, certifications, metrics, or skills.
   - All AI outputs are strictly parsed with Zod schemas before persistence.

## Pre-Production Hardening Checklist
- Rotate `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, and all third-party API keys.
- Enable `COOKIE_SECURE=true`, `DB_SSL=true`, and terminate TLS at your reverse proxy/load balancer.
- Switch `STORAGE_PROVIDER=s3` with private bucket permissions (no public read ACLs).
- Add centralized error monitoring (e.g., Sentry) and automated PostgreSQL backups.
