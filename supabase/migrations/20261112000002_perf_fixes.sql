-- =============================================================================
-- Migration 0003: performance fixes reported by `supabase db advisors`.
-- No behaviour change: same policies, with auth.uid() evaluated once per query.
-- =============================================================================

create index audit_logs_actor_idx on public.audit_logs (actor_id);
create index business_members_invited_by_idx on public.business_members (invited_by);
create index business_members_role_business_idx on public.business_members (role_id, business_id);
create index businesses_created_by_idx on public.businesses (created_by);
create index role_permissions_permission_idx on public.role_permissions (permission_key);

alter policy profiles_select on public.profiles
  using (id = (select auth.uid()) or private.shares_business_with(id) or private.is_platform_admin());

alter policy profiles_update_self on public.profiles
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

alter policy platform_admins_select_self on public.platform_admins
  using (user_id = (select auth.uid()));

alter policy business_members_select on public.business_members
  using (
    user_id = (select auth.uid())
    or private.has_permission(business_id, 'members.view')
    or private.is_platform_admin()
  );
