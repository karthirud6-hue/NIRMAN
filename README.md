# Vethha Constructions: Construction Management Platform

Designed and developed by **RUDHRA KARTHIKEYAN** as a college project.

A construction management platform for an Indian construction business, covering projects, finances, vendors, site reports, documents and analytics, with an assistant and machine-learning models that run in the browser.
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

## AI and data science

All models are written from scratch in TypeScript and run in the browser: no paid service, and no business data leaves the app for an AI provider.

| Feature | Method | Code |
|---|---|---|
| Assistant (plain-English questions) | Naive Bayes intent classifier, plus name, category and date matching | `src/features/assistant/engine.ts` |
| Expense category suggestion | Naive Bayes on the description, scored by 5-fold cross-validation | `src/lib/ml/categoryModel.ts` |
| Spending forecast | 3-month average, linear regression and Holt smoothing, chosen by error on past months | `src/lib/ml/stats.ts` |
| Entries to double-check | Modified z-score (median absolute deviation) and duplicate detection | `src/lib/ml/stats.ts`, `src/features/analytics/data.ts` |
| Vendor dependence | Pareto (ABC) analysis | `src/lib/ml/stats.ts` |
| Project cost projection | Spending so far ÷ share of schedule elapsed | `src/features/analytics/data.ts` |

The assistant looks up and calculates; it is not a generative chatbot. Models only suggest: they never create, change or approve a record.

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
