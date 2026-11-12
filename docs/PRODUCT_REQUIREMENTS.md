# Product Requirements

The full original brief is the project prompt (roles, modules 1–7, security, testing, delivery plan).
This file records **confirmed** requirements, **assumptions** made to keep moving, and **open questions**.

## Confirmed

- Real Indian construction business; multiple projects/sites; INR currency; Indian date format.
- Four roles: Creator (platform admin; the developer), CEO (business owner), Engineer, and one
  customisable role whose title isn't decided yet.
- Stack: React + TS strict + Vite + Tailwind + React Router + Zod + Recharts; Supabase
  (Auth, Postgres + RLS, Storage, Edge Functions); Cloudflare Workers static assets (changed from Vercel 2026-11-12: the free plan must allow commercial use); installable PWA.
- No public sign-up. Users join by invitation only.
- Money uses exact decimals. Financial history is never silently overwritten or deleted.
- Recorded ≠ approved ≠ paid.
- AI output is always a reviewable draft. It never creates records, approves expenses or initiates payments on its own.
- No offline financial writes in the MVP.

## Assumptions (please confirm or correct)

| # | Assumption | Where it matters |
|---|---|---|
| A1 | A single business for now, but the schema is multi-tenant | Schema |
| A2 | **Default in use (2026-11-12):** the CEO may approve their own expenses (`finance.approve_own`, flagged in audit); nobody else can | Approvals |
| A3 | **Default in use:** Engineers see only their **own** financial entries and **not** project budgets | Finance visibility |
| A4 | **Default in use:** every expense needs approval (no auto-approve threshold) | Approvals |
| A10 | Every financial entry belongs to a project; office overheads go in an "Office / General" project | Finance |
| A5 | Amounts are entered GST-inclusive, with an optional separate GST field for reference only (no GST return computation in the MVP) | Finance |
| A6 | The financial year runs April–March (Indian FY) for reports | Reports |
| A7 | The Creator has no access to business financial data unless the CEO adds them as a member | Access |
| A8 | Site photos: JPEG/PNG/WebP up to 10 MB; documents: PDF up to 20 MB | Uploads |
| A9 | Login uses email + password, with an emailed invitation link to set the password | Auth |

## Open questions

1. What will the fourth role be used for first (accountant, supervisor, office admin)? This only changes the default permissions we suggest.
2. Is there an expense amount above which only the CEO may approve, while smaller ones can be approved by another role?
3. Should Engineers see the budget of the projects they're assigned to?
4. Which AI provider is acceptable for bill extraction, given the cost and the fact that bills are sent to a third party? (This needs approval before Milestone F.)
5. Does the business want client invoicing (GST tax invoices) in the MVP, or just recording income received?
6. Should existing vendor balances be imported from Tally or Excel at go-live?
