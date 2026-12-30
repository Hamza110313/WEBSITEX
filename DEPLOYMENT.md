# KOVA Atelier — Vercel Deployment & Admin Auth Guide

## Architecture
- **Frontend:** Vite + React 19 SPA built to `dist/`.
- **Backend API:** Express app (`server/app.ts`) served identically by:
  - `server.ts` in local/Node environments.
  - `api/index.ts` as a **Vercel Node.js Serverless Function** (NOT Edge middleware). All password hashing/verification (`scrypt` / `bcrypt`) and `crypto.timingSafeEqual` run exclusively in Node runtime.
- **Routing:** `vercel.json` rewrites `/api/(.*)` and `/assets/uploads/(.*)` to `/api/index`, and all SPA routes (including `/admin/login` and `/admin/dashboard`) to `/index.html`.

## Required Vercel Environment Variables
Open **Vercel → Project Settings → Environment Variables** and add these two variables for **Production** (and Preview if needed). Never add a `VITE_` or `NEXT_PUBLIC_` prefix.

| Variable | Value |
| --- | --- |
| `ADMIN_EMAIL` | Your administrator email address |
| `ADMIN_PASSWORD` | Your administrator password (verified server-side in constant time; never sent to the browser or stored in `localStorage`) |

No `ADMIN_PASSWORD_HASH` or `AUTH_SECRET` is required. The server automatically derives a deterministic HMAC signing key for HTTP-only session cookies so sessions stay valid across serverless cold starts. (Optional: if you prefer hashed credentials or a custom signing secret, `ADMIN_PASSWORD_HASH` and `AUTH_SECRET` remain supported.)

### Mandatory Redeploy Step
Vercel does **not** apply newly added or edited Environment Variables to already-built deployments. After saving `ADMIN_EMAIL` and `ADMIN_PASSWORD`, trigger a fresh **Redeploy** in Vercel before testing `/admin/login`.

## Client Storage & JSON Backups
- All browser `localStorage` access flows through `src/lib/storage.ts` using SSR-safe guards (`typeof window !== 'undefined'`), `try/catch`, versioned JSON envelopes (`v: 1`), schema validation, and cross-tab/in-tab sync events.
- No passwords, `ADMIN_PASSWORD_HASH`, `AUTH_SECRET`, or session tokens are ever written to `localStorage`.
- Use **Admin Panel → Settings → Backup & Restore (JSON)** to export/import store settings, homepage, website content, categories, banners, outfits, coupons, and product overrides across browsers or devices.
- Note: Server-side JSON files written to local/temp disk on Vercel serverless functions are ephemeral across cold starts. For durable production edits, export JSON backups or use Firestore / an external persistent store.

## Verification Commands
```bash
npm run test:auth   # Auth hash, diagnostic, SSR storage, and backup tests
npm run lint        # TypeScript check (tsc --noEmit)
npm run build       # Production Vite build
```
