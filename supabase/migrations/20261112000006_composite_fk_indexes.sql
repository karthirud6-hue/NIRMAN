-- Migration 0007: covering indexes for composite tenant FKs (supabase db advisors).
create index project_budgets_project_business_idx on public.project_budgets (project_id, business_id);
create index project_members_project_business_idx on public.project_members (project_id, business_id);
