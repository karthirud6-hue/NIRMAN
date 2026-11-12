# Security

## Controls in place (Milestone B, part 1)

- RLS is enabled on every table. Explicit `GRANT`s replace Supabase's default broad grants, and `anon` has no table access.
- Membership, role, permission and business-setting changes are only possible through RPCs that
  check permissions and write audit rows (`SECURITY DEFINER` with `search_path = ''`).
- Privilege escalation guards: no self role or status changes; protected permissions can't be
  granted to custom roles; system roles are immutable; the last CEO can't be removed; cross-business
  role assignment is blocked by a composite foreign key.
- Platform admin (Creator) rights can only be granted via SQL with the service role, and those
  rights don't include business data.
- Append-only audit log.
- Automated tests cover each of the above, including negative cases (`supabase/tests`).

## File storage (Milestone E)

- Private bucket; public object URLs return 400 (verified live). Files are opened only through signed URLs valid for 5 minutes.
- No file can be written without a database reservation tied to the uploader. The stored object's real MIME type and size are re-checked before the document becomes visible.
- File names are sanitised (path separators and control characters replaced). NUL bytes are rejected by Postgres.
- Files can't be overwritten or deleted by users (no UPDATE/DELETE storage policies).
- The audit log records document metadata only (type, size, links), never file contents.
- Known limitation: there is no malware scanning. Only images and PDFs are accepted, and they are served as downloads or images, never executed.

## Web app hardening (Milestone G)

- Content Security Policy pinned to the deployment's Supabase origin (build-time `<meta>`): no inline scripts, no third-party scripts, fonts or images, and `object-src 'none'`.
- Headers via `public/_headers` (Cloudflare Workers static assets; verified live): `frame-ancestors 'none'`, X-Frame-Options DENY, nosniff, HSTS, a strict referrer policy, a Permissions-Policy (camera self-only) and COOP.
- No source maps in production builds.
- The service worker caches only same-origin static files. It never caches Supabase responses, signed file links or writes, so there is no offline financial data on the device.
- A top-level error screen never shows technical details.
- Backups can be encrypted (AES-256-GCM, scrypt key) before leaving the laptop. Backup folders are git-ignored.

## Planned controls

- Disable public sign-ups in Supabase Auth; invite-only via the `invite-member` Edge Function.
- Private storage bucket, path-based storage RLS, signed URLs with a short expiry, and MIME/size validation both client-side and in a storage policy.
- Edge Functions: verify the JWT, validate input with Zod, rate-limit per user, return safe error messages, and never log invoice contents.
- `npm audit` and a production build check before each release.

## Known limitations

- Database tests run on PGlite with a stubbed `auth` schema. The live dev project is additionally checked: migrations applied, advisors, anonymous probes, and the owner's own click-through.
- Public sign-up must be switched off in each Supabase project's Auth settings (a dashboard setting, not in migrations). It is on the go-live checklist.
- No malware scanning of uploads (see File storage).
- The legacy app in `legacy/` is insecure and must never be deployed.

## Secrets

- `.env` files are git-ignored. `.env.example` contains placeholders only.
- Only `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` are exposed to the browser.
- The Supabase secret key (`sb_secret_...`) and AI keys are stored only as Supabase Edge Function secrets.
