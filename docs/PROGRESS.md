# Progress

_Last updated: 2026-12-28_

## Milestone checklist

| Milestone | Days (est.) | Status |
|---|---|---|
| **A**: Inspection, requirements, architecture, schema, access model | 1 | ✅ Done |
| **B**: Auth, business workspace, roles, DB security | 2 | 🟡 Built and tested; live sign-in walkthrough with real accounts pending; invite function not yet deployed |
| **C**: Projects, project members, dashboards | 2 | 🟡 Built and tested; live click-through by the user pending |
| **D**: Financial entries, approvals, payments, vendors, budgets, reports | 3 | 🟡 Built and tested; live click-through by the user pending |
| **E**: Site updates, private documents and photos | 2 | 🟡 Built and tested; live click-through by the user pending |
| **F**: AI bill reader (feature-flagged) + limited AI assistant | 2 | ⬜ Needs provider/cost approval |
| **G**: Testing on real Supabase, deployment, backup/restore drill, pilot | 2 | 🟡 Built and verified locally (free-plan setup); production project and Cloudflare account need the owner |

## Done

- Inspected the existing workspace. It contained a FastAPI/SQLite prototype that was insecure and off-spec,
  so it was moved unchanged to `legacy/` (reasons in ARCHITECTURE.md).
- New root project: Vite + React 19 + TS strict + Tailwind 4 + Zod + Supabase JS + Vitest + oxlint.
- Migration `0001_foundation`: profiles, platform admins, businesses, permission catalogue, roles,
  role permissions, memberships, append-only audit log, RLS on all tables, audited RPCs.
- PGlite-based database test harness: 29 authorization tests (including negative cases) pass, and a sanity check confirmed they fail when the permission check is broken.
- Documentation set in `docs/`.
- 2026-11-12: Dev Supabase project connected (region ap-northeast-1 / Tokyo). Migration 0001 applied with
  `npm run db:push` (Supabase CLI). A live check confirmed that anonymous requests are denied on every table and privileged RPC.

## Milestone B, part 2 (2026-11-12)

- Router with protected routes; login, forgot password and set password (invite and recovery links); no public sign-up.
- Workspace loader: accepts pending invitations, loads memberships, permissions and the platform-admin flag;
  shows no-access, error, loading, offline and demo-workspace states.
- Screens: Home (no fake data), Members (invite, change role, deactivate/reactivate with confirmation),
  Roles & permissions (built-in roles read-only, custom roles editable, CEO-only permissions locked),
  Business details (validated GSTIN), Profile, and the Platform admin console (create business, list accounts).
- Migration 0002 (`authorize_member_invite`: permission check plus a limit of 20 invites per hour) is applied live.
- `invite-member` Edge Function written (`supabase/functions/invite-member`). **Not deployed yet**: deploying needs
  `npx supabase login` (interactive, the user runs it). Until then, accounts are invited from the Supabase dashboard.
- Live checks: wrong-password login is rejected by real Supabase auth; public sign-ups are disabled.
- Tests: 32 DB + 19 web = 51 passing; typecheck, lint and build clean.

## Needs your action

1. Supabase → Authentication → URL Configuration: Site URL `http://localhost:5173`, and add redirect URL
   `http://localhost:5173/set-password`.
2. Create the Creator account and make it platform admin (one-time SQL; see DEPLOYMENT.md step 4).
3. Policy answers: see PRODUCT_REQUIREMENTS.md.

## Milestone C (2026-11-12)

- Migrations 0003–0005 applied live: projects, project members, separate budgets table, perf fixes from the Supabase advisor.
- Screens: Projects list (search, status filters, budget column only if permitted), New project, Project detail
  (edit, budget card, team assignment, archive/restore with confirmation), Home with real project counts.
- Money input accepts Indian formatting (65,00,000) and is sent to the DB as exact decimal strings, never floats.
- Supabase security advisor: no security findings (2026-11-12).
- Tests: 52 DB + 37 web = 89 passing; typecheck, lint and build clean.
- Known UI gap: the mobile bottom nav shows the first 5 items only; Profile is hidden for CEOs on phones. A "More" menu is planned.

## Milestone D (2026-11-12)

- Migrations 0006 (finance) and 0007 (indexes) applied live. Supabase advisor: no security findings.
- Screens:
  - Finance: approvals queue, all entries with filters (project, type, status, category, dates) and paging.
  - New expense / income, with double-submit-safe request ids and an offline block.
  - Entry detail: approve/reject, edit while submitted, void with reason, payments with partial/full tracking and void, "correct this entry".
  - Vendors list and detail: balance breakdown, on-account payments, deactivate.
  - Reports: FY selector, project budget vs spent/pending/paid/income/remaining, category chart + table, monthly chart + table, vendor balances.
  - Project budget card: utilisation bar and figures.
- Mobile navigation: 4 main items + a "More" sheet.
- Defaults in use (pending CEO confirmation): CEO self-approval allowed; every expense needs approval; engineers see only their own entries.
- Tests: 93 DB + 42 web = 135 passing; typecheck, lint and build clean.
- Not yet: bill photo attachments (Milestone E, documents), CSV/PDF export of reports.

## Milestone E (2026-11-12)

- Migration 0008 applied live: site_updates, documents, private bucket `business-files` and storage policies (verified live: private bucket, 20 MB limit, MIME allow-list, RLS on, INSERT/SELECT policies only). Advisor: no findings.
- Screens:
  - Site reports: list with project and blocker filters; "Today's report" form for phones; detail with photos (camera button) and an edit window.
  - Attachments on expenses and income: bill photo/PDF; optional bill in the New Expense form.
  - Project documents with a type picker (drawing, approval, report, photo, other).
- Photos over 600 KB are shrunk in the browser (max 2000 px, JPEG) before upload.
- Tests: 114 DB + 46 web = 160 passing; typecheck, lint and build clean.
- Not yet tested live with a real file upload by a signed-in user (needs the user's login).

## Milestone G (2026-11-12)

- Installable app: manifest, icons (`scripts/make-icons.mjs`) and a safe service worker (app shell only; never Supabase data or writes).
- Security: a CSP pinned to the Supabase origin; `public/_headers` (Cloudflare Pages) with HSTS, frame blocking, nosniff, a referrer policy, a permissions policy and caching rules. Verified in headless Edge: zero CSP violations.
- Reports (charts) are loaded on demand. The main bundle went from 307 KB to 195 KB gzipped.
- A top-level error screen.
- Backups: `npm run db:backup` (one consistent snapshot, optional AES-256-GCM encryption) and `npm run db:restore-drill` (counts, exact money totals, FKs, checksum). The first drill on the dev project passed; the tamper test caught all injected faults.
- **Owner decision: free plans only.**
  - Hosting moved from Vercel (its free plan is non-commercial) to Cloudflare Pages (`npm run deploy`).
  - The free Supabase plan has no backups, so `npm run db:backup` now also copies and verifies every photo/PDF (needs `npx supabase login`).
  - Photos are shrunk to about 1600 px / 200–400 KB to fit the 1 GB file limit.
  - New people are added via the Supabase dashboard, because the built-in email only reaches the project team.
- Tests: 114 DB + 58 web = 172 passing; typecheck, lint and build clean.

## Going live on the Tokyo project (2026-11-12)

- Owner decision: the Tokyo project is production; VETHHA CONSTRUCTION is the only real business; ABC CONSTRUCTION is test data.
- The `invite-member` Edge Function is deployed (verified: 401 without login; foreign origins rejected).
- Full backup including files, and restore drill, passed.
- Migration 0008 (archive a business, change the demo flag; Creator buttons on the Platform page) is built and tested (121 DB + 58 web tests). **Not yet applied live**: the owner runs `npm run db:push`.
- Then, on the Platform page: mark VETHHA as a real business, and archive ABC CONSTRUCTION.

## Live (2026-11-12)

- **https://app.vethha.workers.dev** is published via `npm run deploy` (checks first). Live security headers, routing, PWA files and Edge Function CORS were verified; zero CSP violations in headless Edge.
- Fix found while checking live: the host answers missing `/assets/*` files with `index.html`. The service worker now refuses to cache HTML as an asset (cache version v2).
- VETHHA CONSTRUCTION is marked real. Still to do in the app: archive ABC CONSTRUCTION (Platform page), and archive the test project "house" (the CEO does this).

## Spending insights (2026-12-17)

- Reports now highlights large monthly spending spikes, concentrated expense categories, and active projects nearing or exceeding budget.
- Signals use existing permission-checked report aggregates and exact paise arithmetic; they are explainable thresholds, not AI-generated advice or forecasts.
- External AI remains gated on provider, cost and data-sharing approval (see PRODUCT_REQUIREMENTS.md).

## Redesign, assistant and analytics (2026-12-28)

- App renamed from Nirman to Vethha Constructions (screens, icons, install name). Backup file markers and the saved-business key keep the old name so existing backups and sessions still work.
- New blueprint theme with a dark mode, a self-hosted typeface, a redesigned sign-in page and a Home dashboard with money figures, alerts, budgets and site reports.
- Assistant and Analytics pages (both need `finance.view_all`), and category suggestions on the New expense form. Methods are listed in the README.
- Everything runs in the browser, so the free-only decision holds and no data goes to an AI provider. The bill reader (Milestone F) still needs provider approval.
- Public Credits page at `/credits`; it contains no business data.
- No database changes. Published to https://app.vethha.workers.dev on 2026-12-29.

## Next

- Owner:
  - Run `npx supabase login` (enables file backups and the invite function).
  - Create the Mumbai project.
  - Create a Cloudflare account and run `npx wrangler login`.
  - Then follow the DEPLOYMENT.md checklist.
- Write the re-link script for restoring logins after a total loss.
- Milestone F (needs approval: AI provider; must fit the free-only decision).
