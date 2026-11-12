# Deployment

> Status (2026-11-12): **LIVE at https://app.vethha.workers.dev**: Cloudflare Workers (static assets only), backed by the Supabase project `szjlraswmedzrqzqrhbx` (Tokyo).

## Decision: everything on free plans (owner, 2026-11-12)

| Service | Plan | Limits that matter | How we live with them |
|---|---|---|---|
| Supabase | Free | 2 projects, 500 MB database, 1 GB files, 5 GB/month download. **No backups.** Pauses after 7 days with no activity. | Our own backups (`npm run db:backup`, database **and** files) are the only backups, so run them weekly. Photos are shrunk to about 200–400 KB before upload. Daily use keeps the project awake. |
| Hosting | **Cloudflare Workers static assets**, free (Cloudflare Pages has been merged into Workers) | Free plan allows commercial use; static file requests are free and unlimited | Replaces Vercel from the original spec, because Vercel's free Hobby plan is non-commercial. Config: `wrangler.jsonc` (static files only, no Worker script) and `public/_headers`. |
| Supabase email | Built-in email service | Sends only to the project team's own addresses and a few emails per hour; not meant for real users | New people are added without email (see "Adding people" below). Free custom email (e.g. Brevo or Resend free tiers) can be connected later. |

Watch the usage page (Supabase → Organization → Usage) monthly. When the database nears 400 MB or files near 800 MB, plan an upgrade or a clean-up.

## Environments

| Env | Supabase project | Frontend | Data |
|---|---|---|---|
| production | `szjlraswmedzrqzqrhbx` (**Tokyo**: owner decision 2026-11-12, keep this project rather than create a Mumbai one) | Cloudflare Pages (`npm run deploy`) and `npm run dev` | real data; test entries made during development to be cleaned up or kept in the demo business (owner decision pending) |

There is no separate staging project. Schema changes are proven first on PGlite (`npm run test:db`, 114 authorization tests) before `npm run db:push`. Take a backup (`npm run db:backup`) before every push.
An older Mumbai project (`ulwudwmpaaweorowxeze`, inactive/paused) exists in another organization and is not used.

## Production go-live checklist

Steps marked 👤 need the owner's accounts.

1. ✅ Supabase project: the existing Tokyo project, with all migrations applied (2026-11-12).
2. ✅ **Auth settings:** sign-up is off (verified live 2026-11-12 via `/auth/v1/settings`: `disable_signup: true`). 👤 Still to set under URL Configuration: Site URL `https://app.vethha.workers.dev`; redirect URL `https://app.vethha.workers.dev/**`.
   - Authentication → Sign In / Providers: turn **off** "Allow new users to sign up".
   - URL Configuration: Site URL `https://app.vethha.workers.dev` (or the final domain); add the redirect URLs `https://app.vethha.workers.dev/set-password` and `https://app.vethha.workers.dev/login`.
3. ✅ Settings: `.env.local` already points at this project; builds use it.
4. ✅ Schema: applied (version 20261112000007); advisors report no security findings.
5. ✅ Creator account: platform admin set.
6. **Real business data:** decide what happens to the test entries (see PROGRESS), then enter real data only.
7. ✅ **Hosting:**
   - Wrangler is logged in as the owner's Cloudflare account.
   - Account subdomain `vethha`; Worker name `app`.
   - `npm run deploy` runs every check, builds, then runs `wrangler deploy`. The build **fails on purpose** if `VITE_SUPABASE_URL` is missing, because the CSP is pinned to it.
   - ⚠️ Wrangler 4.16x "autoconfig": run without `wrangler.jsonc`, it rewrites `vite.config.ts` and `package.json` (adds `@cloudflare/vite-plugin` and replaces the deploy script so it skips the checks). Keep `wrangler.jsonc` in the repo, and review `git diff` after any Wrangler command.
8. **Edge Function** (required: the Members page adds people through it):
   - ✅ Deployed 2026-11-12 with `npx supabase functions deploy invite-member --remote=szjlraswmedzrqzqrhbx --use-api` (no Docker needed).
   - Verified live: a call without login → 401; another website's origin is not allowed (CORS returns only the allowed origin).
   - ✅ `ALLOWED_ORIGINS=https://app.vethha.workers.dev,http://localhost:5173` set 2026-11-12.
9. ✅ **Smoke test (2026-11-12):**
   - Live headers verified: HSTS, X-Frame-Options DENY, CSP frame-ancestors, nosniff, Referrer-Policy, Permissions-Policy, COOP. `sw.js` is no-cache.
   - App routes fall back to the app; the manifest and service worker are served.
   - Headless Edge loaded `/projects` → login page, zero CSP violations.
   - Edge Function CORS accepts `https://app.vethha.workers.dev`.
   - 👤 Still to try on a phone: log in and install the app.
10. **First backup and restore drill** on production, recorded below.

## Adding people (no email on the free plan)

1. 👤 Supabase → Authentication → Users → **Add user → Create new user**. Enter their email and a temporary password, and tick **Auto confirm user**.
2. In the app, a CEO adds that email on **Members** and picks the role. The account already exists, so the membership is created directly, with no email needed.
3. Give the person their temporary password in person or by phone. They change it under **Profile → Change password** after the first login.

## The installable app (PWA)

- `public/manifest.webmanifest` plus the icons in `public/`. Regenerate them with `node scripts/make-icons.mjs`.
- `public/sw.js` handles **same-origin GET only**:
  - Page loads are network-first, falling back to the cached app shell when offline.
  - Hashed `/assets/*` files are cache-first.
  - It never touches Supabase requests (data, login, files) or any write. Offline, the app opens with the offline banner and saving is blocked. No financial data is cached or queued.
  - It is registered only in production builds.

## Security headers

- Content Security Policy: a `<meta>` tag injected at build time (`vite.config.ts`), pinned to the deployment's Supabase origin. `script-src 'self'` (no inline scripts); `connect-src` and `img-src` allow only `'self'` and that Supabase project.
- `public/_headers` (Cloudflare Pages) sends:
  - `frame-ancestors 'none'` and `X-Frame-Options: DENY`
  - `nosniff`
  - HSTS (2 years)
  - `Referrer-Policy: strict-origin-when-cross-origin`
  - `Permissions-Policy` (camera allowed for this site only; microphone, location and payment off)
  - COOP `same-origin`
  - Immutable caching for hashed assets; `no-cache` for `index.html` and `sw.js`.
- Cloudflare Pages serves `index.html` for app routes such as `/projects/…` automatically, because there is no `404.html`.
- Verified locally on 2026-11-12: the production build loaded in headless Edge with **zero CSP violations**, and the signed-out redirect to the login page worked.

## Backups and recovery

On the free plan, **our backups are the only backups.**

```
npm run db:backup                               # writes backups/<timestamp>/ (git-ignored)
npm run db:restore-drill -- backups/<timestamp>
```

- `db:backup` covers two things:
  - **Database:** exports every public table in one read-only statement (a consistent snapshot), with:
    - row counts
    - exact totals of every money column
    - the schema version
    - a SHA-256 checksum
    Money is never converted to floating point.
  - **Files:** copies every photo/PDF from the private bucket (needs `npx supabase login` once on the computer) and checks each file's size against the database list. If the copy fails, the backup says **FILES NOT COPIED** and exits with code 2.
- With `BACKUP_PASSPHRASE` (12 or more characters) in `.env.local`, the snapshot **and every file** are encrypted with AES-256-GCM (scrypt key). Encrypted backups are safe to copy to Google Drive or a pen drive. **Without the passphrase they cannot be opened**, so keep it in a password manager.
- `db:restore-drill` restores into a brand-new Postgres containing only our migrations, then checks:
  - the checksum
  - the schema version
  - every row count
  - every money total, to the paisa
  - every foreign key
  - CHECK and UNIQUE constraints
  - every file present with the right size
- Not in the backup: login accounts (`auth.users`). After a total loss, recreate each person's login with the **same email** and an admin re-links them. Their history is keyed by user id, so a re-link script is needed; write it before it's ever needed (follow-up).

**Routine:**
- Weekly: `npm run db:backup` with a passphrase, then copy the folder off the laptop.
- Monthly: a restore drill. Record each drill below.

### Drill log

| Date | Source | Result |
|---|---|---|
| 2026-11-12 | dev project (Tokyo) | ✅ Database passed: 16 tables, 5 money totals exact (e.g. budgets ₹75,00,000.00; payments ₹5,000.00), 41 foreign keys, checksum and schema version. Tamper test (deleted projects, payment changed by ₹0.01) → 8 failures detected. Encrypted round trip passed; wrong passphrase rejected. ⚠️ Files: not yet copied (needs `npx supabase login`); the drill correctly reports "0 of 1 files". |
| 2026-11-12 | Tokyo (production) after CLI login | ✅ **Full pass, including files:** 1 of 1 photo copied and verified by size; all row counts, money totals and 41 foreign keys match. |
