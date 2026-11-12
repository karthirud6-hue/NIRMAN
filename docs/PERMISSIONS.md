# Permissions & Authorization

Authorization is enforced **in the database** (RLS policies and SECURITY DEFINER RPCs).
The frontend hides controls for usability only; hiding a button is never the security boundary.

## Identities

| Identity | Where stored | How granted |
|---|---|---|
| **Creator (platform admin)** | `platform_admins` | Only by migration / service role (SQL). No UI or RPC can grant it. |
| **Business member** | `business_members` (status `invited` → `active` → `deactivated`) | `add_business_member` RPC by a holder of `members.manage` (or the Creator, audited). |
| **Role** | `roles` (per business), `role_permissions` | System roles `ceo` and `engineer` are fixed. Customisable roles are configured with `set_role_permissions`. |

An `invited` or `deactivated` member has **no** business access. Permission checks always require `status = 'active'`.

## Permission matrix (defaults)

✅ = granted by default · ⚙️ = configurable for the customisable role · 🔒 = protected (never grantable to a customisable role) · — = not granted

| Permission | Creator | CEO | Engineer | Business Role (D) |
|---|---|---|---|---|
| `business.manage_settings` 🔒 | — | ✅ | — | — |
| `members.view` | (support view) | ✅ | — | ⚙️ |
| `members.manage` 🔒 | audited support action | ✅ | — | — |
| `roles.manage` 🔒 | audited support action | ✅ | — | — |
| `audit.view` | ✅ (all businesses) | ✅ | — | ⚙️ |
| `projects.view_all` | — | ✅ | — (assigned only) | ⚙️ |
| `projects.create` / `projects.edit` / `projects.archive` | — | ✅ | — | ⚙️ |
| `projects.manage_members` | — | ✅ | — | ⚙️ |
| `finance.view_all` | — | ✅ | — (own entries only) | ⚙️ |
| `finance.view_budget` | — | ✅ | — | ⚙️ |
| `finance.manage_budget` (set/change budgets) | — | ✅ | — | ⚙️ |
| `finance.create_expense` | — | ✅ | ✅ | ⚙️ |
| `finance.create_income` | — | ✅ | — | ⚙️ |
| `finance.approve` (others' entries) | — | ✅ | — | ⚙️ |
| `finance.approve_own` 🔒 | — | ✅ | — | — |
| `finance.void` | — | ✅ | — | ⚙️ |
| `finance.record_payment` | — | ✅ | — | ⚙️ |
| `vendors.view` | — | ✅ | ✅ | ⚙️ |
| `vendors.manage` | — | ✅ | — | ⚙️ |
| `reports.view` | — | ✅ | — | ⚙️ |
| `site_updates.view` / `site_updates.create` | — | ✅ | ✅ | ⚙️ |
| `documents.view` / `documents.upload` | — | ✅ | ✅ | ⚙️ |
| `ai.bill_reader` | — | ✅ | ✅ | ⚙️ |
| `ai.assistant` | — | ✅ | — | ⚙️ |

The Creator **does not** have access to projects, finances, site reports or documents.
If business data access is ever needed for support, the CEO must add the Creator as a normal
member with an explicit role, which is visible in the member list and audit log.

## Hard rules (enforced and tested)

1. Nobody can change their own role or membership status.
2. The last active CEO of a business cannot be demoted or deactivated, not even by the Creator.
3. System roles (`ceo`, `engineer`) cannot be renamed or have permissions changed through the app.
4. Protected permissions cannot be granted to customisable roles.
5. Roles from one business cannot be assigned in another (composite foreign key).
6. End users have no direct INSERT/UPDATE/DELETE on membership, role, permission, business or audit tables.
7. Audit logs are append-only (a trigger blocks UPDATE and DELETE for every database role).
8. Project data is visible only to active business members who are assigned to the project or hold `projects.view_all`. Budgets also require `finance.view_budget`.
9. Expenses can't be approved by their submitter unless the approver holds `finance.approve_own`. *(Milestone D)*

## Open policy questions (need the CEO's decision)

See `docs/PRODUCT_REQUIREMENTS.md`, section "Open questions".

## Business lifecycle (migration 0008)

| Action | Who | Notes |
|---|---|---|
| Archive a business | CEO of that business, or Creator | Reason required; audited. Locks out every member. Data kept. |
| Restore a business | Creator only | Reason required; audited. |
| Change the demo flag | Creator only | Reason required; audited. |
