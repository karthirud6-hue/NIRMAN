-- Migration 0008: business lifecycle (archive/restore) and correcting the demo flag.
--
-- * Archiving a business hides it from everyone and blocks every action inside it, because the two
--   gatekeeping helpers (is_active_member for RLS, has_permission for every RPC and storage policy)
--   now require the business to be not archived. Nothing is deleted: the audit log and records stay,
--   and the business can be restored.
-- * Who: the business's CEO (business.manage_settings) or the Creator (platform admin), as with
--   other administrative, non-financial actions. A reason is always required; both are audited.
-- * The demo flag can be changed only by the Creator (it is set by the Creator at creation), audited.

alter table public.businesses
  add column archived_at timestamptz,
  add column archived_by uuid references public.profiles (id) on delete set null,
  add constraint businesses_archive_consistent check (archived_by is null or archived_at is not null);

create index businesses_archived_by_idx on public.businesses (archived_by);

create or replace function private.is_active_member(p_business_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.business_members m
    join public.businesses b on b.id = m.business_id
    where m.business_id = p_business_id and m.user_id = auth.uid() and m.status = 'active'
      and b.archived_at is null
  );
$$;

create or replace function private.has_permission(p_business_id uuid, p_permission text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.business_members m
    join public.businesses b on b.id = m.business_id
    join public.role_permissions rp on rp.role_id = m.role_id
    where m.business_id = p_business_id
      and m.user_id = auth.uid()
      and m.status = 'active'
      and b.archived_at is null
      and rp.permission_key = p_permission
  );
$$;

create or replace function public.my_permissions(p_business_id uuid)
returns setof text
language sql
stable
security definer
set search_path = ''
as $$
  select rp.permission_key
  from public.business_members m
  join public.businesses b on b.id = m.business_id
  join public.role_permissions rp on rp.role_id = m.role_id
  where m.business_id = p_business_id and m.user_id = auth.uid() and m.status = 'active'
    and b.archived_at is null;
$$;

create function public.set_business_archived(p_business_id uuid, p_archived boolean, p_reason text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_archived_at timestamptz;
begin
  if auth.uid() is null then
    raise exception 'not authenticated' using errcode = '28000';
  end if;
  perform private.check_reason(p_reason);
  select archived_at into v_archived_at from public.businesses where id = p_business_id for update;
  if not found then
    raise exception 'business not found' using errcode = 'P0002';
  end if;

  if p_archived then
    -- CEO of the (still active) business, or the Creator.
    perform private.require_permission(p_business_id, 'business.manage_settings', true);
    if v_archived_at is not null then
      raise exception 'business is already archived' using errcode = '22023';
    end if;
    update public.businesses set archived_at = now(), archived_by = auth.uid() where id = p_business_id;
  else
    -- Once archived nobody holds permissions inside it, so only the Creator can restore.
    if not private.is_platform_admin() then
      raise exception 'permission denied: platform admin only' using errcode = '42501';
    end if;
    if v_archived_at is null then
      raise exception 'business is not archived' using errcode = '22023';
    end if;
    update public.businesses set archived_at = null, archived_by = null where id = p_business_id;
  end if;

  perform private.log_audit(p_business_id, case when p_archived then 'business.archived' else 'business.restored' end,
    'business', p_business_id, jsonb_build_object('reason', btrim(p_reason)));
end;
$$;

create function public.set_business_demo(p_business_id uuid, p_is_demo boolean, p_reason text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_old boolean;
begin
  if not private.is_platform_admin() then
    raise exception 'permission denied: platform admin only' using errcode = '42501';
  end if;
  perform private.check_reason(p_reason);
  select is_demo into v_old from public.businesses where id = p_business_id for update;
  if not found then
    raise exception 'business not found' using errcode = 'P0002';
  end if;
  if v_old = p_is_demo then
    return;
  end if;
  update public.businesses set is_demo = p_is_demo where id = p_business_id;
  perform private.log_audit(p_business_id, 'business.demo_flag_changed', 'business', p_business_id,
    jsonb_build_object('from', v_old, 'to', p_is_demo, 'reason', btrim(p_reason)));
end;
$$;

revoke execute on function
  public.set_business_archived(uuid, boolean, text),
  public.set_business_demo(uuid, boolean, text)
from public, anon;
grant execute on function
  public.set_business_archived(uuid, boolean, text),
  public.set_business_demo(uuid, boolean, text)
to authenticated;
