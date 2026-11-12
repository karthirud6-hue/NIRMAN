# Architecture

```
Browser (React PWA)  ──supabase-js (publishable key + user JWT)──▶  Supabase
   │                                                         ├─ Auth (email + password / invite links)
   │                                                         ├─ PostgREST → Postgres (RLS on every table)
   │                                                         ├─ Storage (private bucket, RLS on storage.objects)
   └──fetch (user JWT)──▶ Edge Functions (Deno) ─────────────┤
                            ├─ invite-member  (service role, only after an RPC permission check)
                            ├─ extract-bill   (AI provider key; server-side only)
                            └─ assistant      (deterministic SQL first, then the LLM explains)
```

## Component boundaries

- **Browser**: holds only the public publishable key and the user's session. All data access goes
  through RLS. There is no secret (service-role) key, AI key or private bucket URL in client code.
- **Postgres** is the authorization authority. Sensitive writes go through `public.*` RPCs that call
  `private.require_permission()` and `private.log_audit()`.
- **Edge Functions** are used only when a privileged secret is required (creating auth users,
  calling the AI provider). Each function verifies the caller's JWT and calls a permission RPC
  *as the caller* before using any privileged credential.
- **AI never writes financial records**. Extraction produces a draft (`ai_extractions`). A human
  confirms the draft through the normal expense RPC, which applies the usual validation and approval.

## Frontend structure (planned)

```
src/
  app/            router, providers, layout (sidebar on desktop, bottom nav on mobile)
  lib/            supabase client, env (Zod-validated), money (paise-integer helpers), dates
  features/
    auth/         login, session, protected routes, accept invitations
    business/     workspace switcher, settings, members, roles
    projects/     list, detail, members
    finance/      entries, approvals, payments, reports
    vendors/
    site-updates/
    documents/
    ai/
  components/ui/  buttons, inputs, dialogs, tables, empty/error/loading states
```

## Decisions

| Decision | Reason |
|---|---|
| Rebuilt instead of extending `legacy/` | The legacy FastAPI/SQLite app conflicts with the required stack. It also had critical flaws: hardcoded credentials with automatic owner login, no tenant/project isolation on reads, float money, and a default JWT secret. It is kept in `legacy/` for reference only. |
| PGlite for database tests | Docker and the Supabase CLI aren't available. PGlite runs real Postgres 17 in Node, so migrations and RLS policies run unchanged. A small stub provides `auth.uid()` and the Supabase roles. A real Supabase run is still required before production (see TEST_PLAN). |
| Money as `numeric(14,2)` in the DB; strings and integer paise in the client | Never use float arithmetic for authoritative totals. Totals are computed in SQL. |
| Fixed system roles + configurable custom roles | Meets the "fourth role not decided yet" requirement without hard-coding a title. |
