# Smart School Administrative System — Setup, Verification & Deployment Guide

> **Notice:** This deployment uses fictional demonstration data (`Horizon Academy — Exhibition Demo`). Never enter real student, parent, staff, payment, or personal data into the exhibition environment.

## 1. Local Quick Start (Zero External Dependencies)

The backend runs full PostgreSQL SQL migrations, triggers, partial unique indexes, and transactions via embedded PGlite by default (`DATABASE_DRIVER=pglite`). You can switch to external PostgreSQL at any time with `DATABASE_DRIVER=postgres` and `DATABASE_URL=...`.

```powershell
# 1. Install dependencies
npm install

# 2. Copy environment template (do NOT commit .env)
Copy-Item .env.example .env

# 3. Build contracts and API, run migrations, seed fictional data
npm run build:api
npm run migrate:up
npm run seed
# Generated demo account passwords are written ONLY to gitignored PRESENTER_NOTES.local.md

# 4. Run Backend API + WebSocket Chat Server (http://localhost:4000/v1, ws://localhost:4000/ws)
npm run dev:api

# 5. In a second terminal, run Next.js Website (http://localhost:3000)
npm run dev:web

# 6. Optional: Run Expo React Native Mobile Consumer App
npm run dev:mobile
```

## 2. Switching to External PostgreSQL (Production / Docker)

```powershell
docker compose up -d postgres redis
# Set DATABASE_DRIVER=postgres and DATABASE_URL=postgresql://... in .env
npm run migrate:verify
npm run seed
```

## 3. Zero-Cost Public Exhibition Hosting

1. **PostgreSQL (Supabase / Neon free tier)**: Create a free PostgreSQL database and copy its pooled connection string to `DATABASE_URL`.
2. **Backend API + WebSocket (Render free web service)**: Connect the repository using [render.yaml](file:///render.yaml). Set `DATABASE_URL`, `CORS_ORIGIN` (your Vercel frontend URL), and optional `DEMO_*_PASSWORD` secrets in the Render dashboard.
3. **Administrative & Consumer Website (Vercel Hobby)**: Deploy using [vercel.json](file:///vercel.json) with:
   - `NEXT_PUBLIC_API_URL=https://<your-render-service>.onrender.com/v1`
   - `NEXT_PUBLIC_WS_URL=wss://<your-render-service>.onrender.com/ws`
4. Free-tier instances sleep after inactivity. The frontend automatically displays a wake-up notice and retries requests on `502`/`503`/network wake-up.

## 4. Backup, Checksum Verification & Exhibition Reset

```powershell
npm run backup:create --workspace=@smart-school/api
npm run backup:verify --workspace=@smart-school/api -- <backup_reference>
npm run reset:demo
```

Authorized Director/Administrator accounts can also trigger snapshots, verify checksums, and execute the protected `RESET_DEMO_DATA` action from `/admin/settings`.

## 5. Verification Gates

```powershell
npm run build
npm run typecheck
npm run lint
npm run security:check
npm run audit:ownership
npm run migrate:verify
npm run test
```
