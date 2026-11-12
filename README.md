# Nirman: Construction Management Platform

A construction management platform for an Indian construction business, covering projects, finances, vendors, site reports, documents and AI-assisted bill reading.
It's an installable, mobile-friendly PWA backed by Supabase (Postgres with Row Level Security).

> The `legacy/` folder holds an earlier FastAPI prototype. It is **insecure and not used**. Do not deploy it.

## Stack

React 19 · TypeScript (strict) · Vite · Tailwind CSS 4 · React Router · Zod · Recharts ·
Supabase (Auth, Postgres + RLS, Storage, Edge Functions) · Vitest · PGlite · oxlint

## Getting started

```bash
npm install
cp .env.example .env.local   # then fill in your Supabase URL and publishable key
npm run dev
```

## Scripts

| Script | What it does |
|---|---|
| `npm run dev` | Dev server |
| `npm test` | All tests (database RLS tests + frontend unit tests) |
| `npm run test:db` | Database authorization tests only (runs Postgres in-process via PGlite; Docker not required) |
| `npm run typecheck` / `npm run lint` / `npm run build` | Quality gates |
| `npm run check` | All of the above |
| `npm run db:push` / `db:types` / `db:query` | Apply migrations, regenerate types, run a read-only query (needs `SUPABASE_DB_URL` in `.env.local`) |
| `npm run db:backup` | Consistent, optionally encrypted backup of all business data to `backups/` |
| `npm run db:restore-drill -- backups/<stamp>` | Restore a backup into a fresh database and reconcile counts, money totals and foreign keys |

Deployment, PWA, security headers and backups: see [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md).

## Layout

```
supabase/migrations/   SQL migrations (schema source of truth)
supabase/tests/        Database/RLS tests (PGlite)
src/                   React app
docs/                  Requirements, architecture, schema, permissions, security, tests, deployment, progress
legacy/                Old prototype (reference only)
```

## Developer workflow

1. Change the schema only through a new file in `supabase/migrations/`.
2. Add allowed **and** denied test cases in `supabase/tests/` for every new table or RPC.
3. Run `npm run check` before committing.
4. Update `docs/PROGRESS.md`.

See `docs/` for details.
