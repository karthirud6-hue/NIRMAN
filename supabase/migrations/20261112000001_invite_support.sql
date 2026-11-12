-- =============================================================================
-- Migration 0002: support for the invite-member Edge Function.
-- The function calls authorize_member_invite() with the CALLER's JWT before it
-- uses the service-role key, so the authorization decision stays in Postgres.
-- =============================================================================

create index profiles_email_lower_idx on public.profiles (lower(email));

create function public.authorize_member_invite(p_business_id uuid)
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform private.require_permission(p_business_id, 'members.manage', true);
  -- Abuse guard: at most 20 invitations per user per hour.
  if (
    select count(*) from public.audit_logs
    where actor_id = auth.uid() and action = 'member.invited'
      and created_at > now() - interval '1 hour'
  ) >= 20 then
    raise exception 'rate limit: too many invitations, try again later' using errcode = '54000';
  end if;
end;
$$;

revoke execute on function public.authorize_member_invite(uuid) from public, anon;
grant execute on function public.authorize_member_invite(uuid) to authenticated;
