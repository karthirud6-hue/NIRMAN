# Database Schema

Source of truth: `supabase/migrations/*.sql` (applied in filename order).
No manual changes are made to the production database outside migrations.

Conventions: UUID primary keys (`gen_random_uuid()`), `timestamptz` timestamps, `updated_at`
triggers, money stored as `numeric(14,2)`, RLS enabled on every table, and helpers in the
non-exposed `private` schema.

## Implemented: migration 0001 (foundation)

| Table | Purpose | Key constraints |
|---|---|---|
| `profiles` | One row per auth user (`id = auth.users.id`); email, name, phone | Auto-created by trigger; users may update only `full_name` and `phone` |
| `platform_admins` | Creator / platform administrator | No write path for end users |
| `businesses` | Tenant / business workspace | GSTIN format check; `is_demo` flag for sample data |
| `permissions` | Global permission catalogue | `is_protected` marks CEO-only permissions |
| `roles` | Per-business roles | `unique(business_id, key)`; `unique(id, business_id)` so composite FKs can be used |
| `role_permissions` | Role → permission grants | PK `(role_id, permission_key)` |
| `business_members` | User ↔ business with role and status | `unique(business_id, user_id)`; FK `(role_id, business_id)` → roles; status check |
| `audit_logs` | Append-only audit trail | UPDATE and DELETE blocked by trigger |

### RPCs
`create_business` (Creator only), `update_business`, `add_business_member`, `accept_invitations`,
`change_member_role`, `set_member_status`, `create_custom_role`, `update_custom_role`,
`set_role_permissions`, `my_permissions`, `am_i_platform_admin`.

## Implemented: migrations 0002–0005

- **0002 invite_support**: `authorize_member_invite` (permission + 20 invites/hour per user), email index.
- **0003 perf_fixes**: indexes on FK columns; RLS policies use `(select auth.uid())` (advisor recommendations).
- **0004 projects**:
  - `projects` (status check, date-order check, unique code per business, never deleted; archived instead)
  - `project_members` (composite FK to `business_members` = same-business guard)
  - `project_budgets` (separate table so budgets can be hidden by RLS; `numeric(14,2) >= 0`)
  - New permission `finance.manage_budget`
  - RPCs: `create_project`, `update_project` (audits changed field names), `set_project_archived`, `set_project_budget`
    (audits from/to), `add_project_member`, `remove_project_member`
  - Helper `private.can_view_project` = active member AND (`projects.view_all` OR assigned)
- **0005**: direct FK `project_members.user_id → profiles` (lets the API embed member names).

**Deviation from the original plan:** the budget is not a column on `projects`. It lives in `project_budgets`, because Postgres RLS can't hide a single column from engineers.

## Implemented: migration 0006 finance (Milestone D) and 0007 indexes

**vendors**: name unique per business (case-insensitive); manually entered `opening_balance` + date (>= 0); `is_active` instead of delete.

**financial_entries**

| Rule | How it is enforced |
|---|---|
| Every entry belongs to a project in the same business | composite FK `(project_id, business_id)` |
| Vendor from the same business | composite FK `(vendor_id, business_id)` |
| Amount > 0, < 10^12, numeric(14,2) | CHECK + `private.check_positive_amount` (rejects > 2 decimals) |
| Category matches type | CHECK (expense vs income lists) |
| Status matches type | CHECK: expense `submitted/approved/rejected/void`, income `recorded/void` |
| Date not in the future (IST, +1 day tolerance), not before 2000 | RPC check |
| No overpayment | CHECK `0 <= paid_amount <= amount`, plus a row lock in `record_payment` |
| Only approved expenses carry payments | CHECK |
| Approved/rejected/void record who and why | CHECKs |
| Duplicate submissions | `unique(business_id, client_request_id)`; replays by the same user return the same id |
| Duplicate vendor invoice | partial unique index on (vendor, lower(reference_no)) for non-void, non-rejected expenses |
| Nothing deleted; approved entries immutable | no write grants; edits only via `update_submitted_expense` (creator, while submitted) |
| Corrections | `void_entry` (reason) + new entry with `corrects_entry_id` (must point to a void entry) |

**Status definitions.** *Submitted* = recorded, not counted in spending. *Approved* = counted in spending and budget utilisation. *Rejected* = never counted. *Void* = cancelled, kept for history, never counted. *Paid* is separate: `paid_amount` is the sum of recorded (non-void) payments.

**payments**: against an approved expense (`financial_entry_id`) or on account to a vendor (e.g. the opening balance). Voiding a payment restores the outstanding amount. An expense with payments can't be voided until its payments are voided.

**Calculations** (SQL functions; amounts returned as text):
- `project_financial_summaries`: budget (only with `finance.view_budget`), approved, pending, paid, income, remaining = budget - approved.
- `vendor_balances`: opening + approved expenses - recorded payments.
- `expense_totals_by_category`, `monthly_totals`: approved expenses and recorded income only.
- Reconciliation tests assert that these equal sums over the underlying rows.

**Visibility**: entries are visible on accessible projects to their creator, or to holders of `finance.view_all` / `finance.approve`. Payments need `finance.view_all` or `finance.record_payment`. Reports need `reports.view` or `finance.view_all`.

**Self-approval**: approving one's own expense needs `finance.approve_own` (CEO only, protected); it's flagged `self_approved` in the audit log.

## Planned (designed, not yet migrated)

### Implemented: migration 0008 site updates, documents and storage (Milestone E)

- `site_updates`: one per author, project and day (`unique(project_id, author_id, report_date)`); work completed (required), planned, blockers, observations, weather, workers count; idempotent `client_request_id`. Filed up to 7 days late; the author can edit until the end of the next day (IST).
- `documents`: metadata for files in the private bucket. Linked to a project, a site update or a financial entry (composite FKs keep links inside the business). Type: photo, bill, invoice, drawing, approval, report, other. MIME: JPEG/PNG/WebP (<= 10 MB) or PDF (<= 20 MB). Status `pending` -> `ready`. Archived, never deleted.
- Storage bucket `business-files`: private, 20 MB limit, the same MIME allow-list. Path: `{business}/{project|_}/{document_id}.{ext}`.
- Upload handshake: `begin_document_upload` (permission, project access, link visibility, type, size, 100/hour rate limit; returns the reserved path) -> client uploads -> `complete_document_upload` (verifies the stored object's real size and MIME from `storage.objects.metadata`).
- Storage policies: INSERT only at a path reserved by the caller within the last hour; SELECT only if `private.can_view_document`. No UPDATE/DELETE policies, so files are immutable.
- Document visibility = `documents.view` + project access + (site update: `site_updates.view`) + (financial entry: the same visibility as the entry). Example: a bill on an engineer's expense is hidden from other engineers.
- New permission `documents.manage` (CEO): archive any document. Uploaders can archive their own file within 24 hours.

### Migration 0005: AI (Milestone F)
- `ai_extractions`: business_id, document_id, project_id, status
  (`pending|processing|needs_review|confirmed|rejected|failed`), model, raw_output jsonb (validated),
  validation_issues jsonb, error_code, reviewed_by/at, created_financial_entry_id.

### Implemented: migration 0008, business lifecycle

- `businesses.archived_at` and `archived_by`. An archived business is hidden and locked for every member: `private.is_active_member`, `private.has_permission` and `my_permissions` all require `archived_at is null`, so every RLS policy, RPC and storage rule denies. Nothing is deleted.
- `set_business_archived(business, archived, reason)`:
  - Archive: the CEO (`business.manage_settings`) or the Creator.
  - Restore: the Creator only, because nobody holds permissions inside an archived business.
  - A reason is required, and the action is audited (`business.archived` / `business.restored`).
- `set_business_demo(business, is_demo, reason)`: Creator only; a reason is required; audited (`business.demo_flag_changed`, recording from/to).
