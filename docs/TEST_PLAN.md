# Test Plan

## How to run

```bash
npm test            # all tests
npm run test:db     # database / RLS tests only (PGlite, no Docker needed)
npm run typecheck
npm run lint
npm run build
```

## Database authorization tests: `supabase/tests/foundation.test.ts`

**Status (2026-11-12): 121/121 DB tests passing** (29 foundation + 3 invite + 20 projects + 41 finance + 21 documents + 7 business lifecycle); 58 frontend tests

A sanity check confirmed the tests can fail: deliberately breaking `private.has_permission` made 5 tests fail.

| Area | Cases |
|---|---|
| Profiles | auto-created; co-member visibility only; self-update of name/phone only; email column not updatable |
| Business isolation | members see only their business; outsiders/anon see nothing; cannot act on another business by id; cross-business role rejected; no direct table writes |
| Creator | only Creator creates businesses; Creator has no business permissions; Creator actions flagged in audit |
| Membership | engineer cannot invite/change roles; no self role/status change; last CEO protected; deactivation revokes access immediately; invited users have no access; duplicates rejected |
| Custom role | empty by default; granted permissions take effect; protected permissions rejected; system roles immutable; no self-grant; unknown keys rejected; changes audited |
| Audit | append-only even for the DB owner; visibility limited to `audit.view` within the business |
| Settings | CEO can update, engineer can't; GSTIN validated |

## Live Supabase checks (dev project, 2026-11-12)

- Anonymous REST reads of all 7 tables: 401 / 42501 ✅
- Anonymous `create_business` RPC and direct INSERT: 401 / 42501 ✅
- Authenticated-user checks: pending (needs real accounts, Milestone B part 2)

## Projects tests: `supabase/tests/projects.test.ts` (20 cases)

These cover CEO vs. assigned engineer vs. unassigned engineer visibility; cross-business isolation; deactivation revoking access; custom role `projects.view_all` on/off; exact budget storage; budgets hidden from engineers; invalid amounts (negative, 3 decimals, ≥ 10^12); budget audit from/to; budget-on-create needing `finance.manage_budget`; no direct writes; date and status validation; archive, edit block and restore; changed-field audit; unique codes per business; same-business-only assignment; no self-assignment; removal revoking access.
A sanity check confirmed the tests can fail: making `can_view_project` always true made 4 tests fail.

## Finance tests: `supabase/tests/finance.test.ts` (41 cases)

- **Vendors:** engineer can view but not manage; isolated per business; duplicate names rejected; no access without permission.
- **Submission:**
  - Status starts as submitted, never auto-approved.
  - Blocked on unassigned or other-business projects, and with other-business vendors.
  - Amounts (0, negative, 3 decimals, >= 10^12), dates (future, before 2000) and categories (wrong type, unknown) are validated.
  - Idempotent replay; request-id hijack rejected; duplicate vendor invoice rejected; no direct writes; archived project blocked.
- **Visibility:** engineer sees only own entries, CEO all; other businesses nothing; removal from a project hides entries and blocks edits.
- **Approvals:**
  - Engineer can't approve; CEO approves, with approver and audit recorded.
  - CEO self-approval is allowed and flagged; a custom approver can't approve their own entries.
  - No double approval; rejected entries can't be approved; rejection needs a reason; other business can't approve.
- **Edit/void:** creator edits only while submitted (before/after audit); approved entries are immutable; void needs permission and a reason; correction must reference a void entry.
- **Payments:**
  - No payment on unapproved expenses; partial then full payment; overpayment blocked.
  - Idempotent replay; voiding a payment restores the balance; paid expenses can't be voided.
  - Engineer can neither record nor see payments; on-account payments are business-scoped.
  - `paid_amount` reconciles with the payment rows.
- **Income:** CEO only; category must be an income category.
- **Reports:** project summary, vendor balance, category and monthly totals reconcile with raw sums; engineer and other businesses are denied; budget is hidden without `finance.view_budget`.

Sanity checks confirmed the tests can fail: removing the self-approval check, and removing the own-entries visibility rule, each made a test fail.
**A real bug was caught:** an ambiguous `vendor_id` in `vendor_balances` (a PL/pgSQL output column clash), fixed before deployment.

## Live API query-shape check (2026-11-12)

Every embedded select used by the UI was sent to the live PostgREST without auth. All were rejected only for auth (42501), and none for relationships. Negative control: a bad embed returned PGRST200.

## Site updates and documents: `supabase/tests/documents.test.ts` (21 cases)

- **Site reports:**
  - Assigned engineer files a report; colleagues and the CEO can read it.
  - One report per author/project/day.
  - Rejected: unassigned or other-business projects, future dates, and dates more than 7 days late.
  - Unassigned engineers and other businesses can't read reports.
  - Only the author edits, within the window; no direct writes.
- **Upload handshake:**
  - End-to-end upload.
  - Storage rejects objects without a reservation or at someone else's reservation.
  - Pending files are invisible and can't complete without the object.
  - The real stored MIME and size are verified.
  - Declared type and size are validated (HTML, oversized image, oversized PDF).
  - File names are sanitised and NUL is rejected; no upload to unassigned or other-business projects; no upload without the permission.
- **Visibility:** project members can read objects; other businesses, unassigned engineers and anon can't. A bill on an engineer's expense is hidden from another engineer but visible to the CEO. You can't attach to an expense you can't see. Site photos inherit the report's project. Files can't be updated or deleted through storage.
- **Archiving:** uploader within 24 hours or `documents.manage`. Audit metadata contains no file names or contents.

Sanity check confirmed the tests can fail: making the storage read rule ignore document visibility made 2 tests fail.
**Bugs caught:** a PL/pgSQL parse error (`CASE ... THEN` inside `IF`), fixed with parentheses before deployment.

## Business lifecycle: `supabase/tests/business_lifecycle.test.ts` (7 cases)

- Demo flag: Creator only, reason required, audited from/to; direct table writes have no effect.
- Archive:
  - A reason is required; engineers, other businesses and anon can't archive.
  - Once archived, members can't see the business, projects, entries or permissions, and can't create projects, expenses or reports.
  - The CEO can't restore it.
  - Data is kept, other businesses are unaffected, and the archive is audited with the Creator as actor.
  - Restore brings access back; a CEO can archive their own business.
- Sanity check: removing the archive condition from the helpers made 2 tests fail.

## Frontend tests (`src/**/*.test.ts(x)`, jsdom)

- Protected routes redirect signed-out users to /login (5 routes)
- Login validates before calling the server; normalises email; shows a safe error; no sign-up link
- Error messages never leak internal details; money and date formatting (Indian grouping, DD/MM/YYYY IST)
- Password strength and confirmation rules

## Milestone G checks

- `src/pwa.test.ts`: the manifest is installable (name, start_url, standalone, 192/512/maskable icons that exist); the service worker ignores non-GET and cross-origin (Supabase) requests and never registers background sync.
- `src/app/ErrorBoundary.test.tsx`: crashes show a friendly screen without leaking the error text.
- Production build in headless Edge (2026-11-12): zero CSP violations; signed-out redirect to the login page works; the manifest and `sw.js` are served.
- Backup and restore drill against the live dev project (2026-11-12): passed. Tamper sanity check: a backup with projects deleted and a payment altered by ₹0.01 produced 8 failures (row count, money total, 6 orphaned foreign keys). Encrypted round trip passed; a wrong passphrase was rejected. See DEPLOYMENT.md, "Drill log".

## Not yet run / pending

- Against real Supabase (local Docker stack or a staging project). This is required before the pilot.
- Frontend auth/route tests (Milestone B, part 2).
- Projects, finance, documents, AI and responsive UI tests (Milestones C–F).
