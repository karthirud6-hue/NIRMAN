-- =============================================================================
-- Migration 0001 — Foundation: identity, businesses, roles, permissions,
-- membership and audit logging.
--
-- Security model (see docs/PERMISSIONS.md):
--   * Every business-owned table has RLS enabled.
--   * Reads go through RLS policies built on private.* helper functions.
--   * Sensitive writes (membership, roles, permissions, business settings)
--     are NOT granted on the tables. They go through SECURITY DEFINER RPCs
--     that check permissions explicitly and write an audit log row.
--   * The Creator (platform admin) is a separate, non-business identity stored
--     in platform_admins. It can only be granted by a migration / service role.
-- =============================================================================

create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to authenticated, service_role;

-- -----------------------------------------------------------------------------
-- Generic helpers
-- -----------------------------------------------------------------------------
create function private.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- -----------------------------------------------------------------------------
-- Tables
-- -----------------------------------------------------------------------------
create table public.profiles (
  id          uuid primary key references auth.users (id) on delete cascade,
  email       text not null,
  full_name   text not null default '' check (char_length(full_name) <= 120),
  phone       text check (phone is null or phone ~ '^\+?[0-9 -]{7,20}$'),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

-- Creator / platform administrator. Rows can only be inserted by the service
-- role or a migration; no policy grants writes to end users.
create table public.platform_admins (
  user_id     uuid primary key references public.profiles (id) on delete cascade,
  created_at  timestamptz not null default now()
);

create table public.businesses (
  id          uuid primary key default gen_random_uuid(),
  name        text not null check (char_length(btrim(name)) between 2 and 160),
  address     text check (char_length(address) <= 500),
  phone       text check (phone is null or phone ~ '^\+?[0-9 -]{7,20}$'),
  email       text check (email is null or email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  gstin       text check (gstin is null or gstin ~ '^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$'),
  -- Demo/sample workspaces are flagged so their data can never be mistaken
  -- for live financial information.
  is_demo     boolean not null default false,
  created_by  uuid references public.profiles (id) on delete set null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

-- Global permission catalogue. Protected permissions can only be held by
-- system roles (CEO) and can never be granted to a customisable role.
create table public.permissions (
  key           text primary key check (key ~ '^[a-z_]+\.[a-z_]+$'),
  description   text not null,
  is_protected  boolean not null default false
);

create table public.roles (
  id           uuid primary key default gen_random_uuid(),
  business_id  uuid not null references public.businesses (id) on delete cascade,
  key          text not null check (key ~ '^[a-z][a-z0-9_]{1,40}$'),
  name         text not null check (char_length(btrim(name)) between 2 and 60),
  description  text check (char_length(description) <= 300),
  is_system    boolean not null default false,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  unique (business_id, key),
  unique (id, business_id)
);

create table public.role_permissions (
  role_id         uuid not null references public.roles (id) on delete cascade,
  permission_key  text not null references public.permissions (key),
  created_at      timestamptz not null default now(),
  primary key (role_id, permission_key)
);

create table public.business_members (
  id           uuid primary key default gen_random_uuid(),
  business_id  uuid not null references public.businesses (id) on delete cascade,
  user_id      uuid not null references public.profiles (id) on delete cascade,
  role_id      uuid not null,
  status       text not null default 'invited'
                 check (status in ('invited', 'active', 'deactivated')),
  invited_by   uuid references public.profiles (id) on delete set null,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  unique (business_id, user_id),
  -- Composite FK guarantees the role belongs to the same business.
  foreign key (role_id, business_id) references public.roles (id, business_id)
);
create index business_members_user_idx on public.business_members (user_id);
create index business_members_business_status_idx on public.business_members (business_id, status);

create table public.audit_logs (
  id           uuid primary key default gen_random_uuid(),
  business_id  uuid references public.businesses (id) on delete restrict,
  actor_id     uuid references public.profiles (id) on delete set null,
  action       text not null check (char_length(action) between 3 and 80),
  entity_type  text not null check (char_length(entity_type) between 2 and 60),
  entity_id    uuid,
  -- Non-sensitive metadata only (ids, changed field names, statuses, amounts).
  metadata     jsonb not null default '{}'::jsonb,
  created_at   timestamptz not null default now()
);
create index audit_logs_business_created_idx on public.audit_logs (business_id, created_at desc);
create index audit_logs_entity_idx on public.audit_logs (entity_type, entity_id);

create trigger profiles_updated_at before update on public.profiles
  for each row execute function private.set_updated_at();
create trigger businesses_updated_at before update on public.businesses
  for each row execute function private.set_updated_at();
create trigger roles_updated_at before update on public.roles
  for each row execute function private.set_updated_at();
create trigger business_members_updated_at before update on public.business_members
  for each row execute function private.set_updated_at();

-- Audit logs are append-only.
create function private.block_audit_mutation()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  raise exception 'audit_logs are append-only' using errcode = '42501';
end;
$$;
create trigger audit_logs_immutable before update or delete on public.audit_logs
  for each row execute function private.block_audit_mutation();

-- -----------------------------------------------------------------------------
-- Permission catalogue
-- -----------------------------------------------------------------------------
insert into public.permissions (key, description, is_protected) values
  ('business.manage_settings', 'Edit business profile and settings', true),
  ('members.view',             'View business members and their roles', false),
  ('members.manage',           'Invite, deactivate and change roles of members', true),
  ('roles.manage',             'Create custom roles and configure their permissions', true),
  ('audit.view',               'View the business audit log', false),
  ('projects.view_all',        'View every project in the business (not only assigned ones)', false),
  ('projects.create',          'Create projects', false),
  ('projects.edit',            'Edit project details', false),
  ('projects.archive',         'Archive or reactivate projects', false),
  ('projects.manage_members',  'Assign members to projects', false),
  ('finance.view_all',         'View all financial entries in accessible projects', false),
  ('finance.view_budget',      'View project budgets and budget utilisation', false),
  ('finance.create_expense',   'Submit expense entries', false),
  ('finance.create_income',    'Record income entries', false),
  ('finance.approve',          'Approve or reject expenses submitted by others', false),
  ('finance.approve_own',      'Approve expenses one submitted oneself', true),
  ('finance.void',             'Void financial entries (with reason)', false),
  ('finance.record_payment',   'Record payments against approved expenses', false),
  ('vendors.view',             'View vendors', false),
  ('vendors.manage',           'Create and edit vendors', false),
  ('reports.view',             'View financial reports', false),
  ('site_updates.view',        'View daily site reports', false),
  ('site_updates.create',      'Submit daily site reports', false),
  ('documents.view',           'View documents and photos', false),
  ('documents.upload',         'Upload documents and photos', false),
  ('ai.bill_reader',           'Use the AI bill reader', false),
  ('ai.assistant',             'Use the AI project assistant', false);

-- -----------------------------------------------------------------------------
-- Authorization helpers (used by RLS policies and RPCs)
-- SECURITY DEFINER so policies don't recurse through RLS of these tables.
-- -----------------------------------------------------------------------------
create function private.is_platform_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.platform_admins where user_id = auth.uid());
$$;

create function private.is_active_member(p_business_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.business_members
    where business_id = p_business_id and user_id = auth.uid() and status = 'active'
  );
$$;

create function private.has_permission(p_business_id uuid, p_permission text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.business_members m
    join public.role_permissions rp on rp.role_id = m.role_id
    where m.business_id = p_business_id
      and m.user_id = auth.uid()
      and m.status = 'active'
      and rp.permission_key = p_permission
  );
$$;

create function private.shares_business_with(p_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.business_members mine
    join public.business_members theirs on theirs.business_id = mine.business_id
    where mine.user_id = auth.uid() and mine.status = 'active'
      and theirs.user_id = p_user_id
  );
$$;

-- Writes an audit row attributed to the calling user.
create function private.log_audit(
  p_business_id uuid, p_action text, p_entity_type text, p_entity_id uuid,
  p_metadata jsonb default '{}'::jsonb
)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.audit_logs (business_id, actor_id, action, entity_type, entity_id, metadata)
  values (p_business_id, auth.uid(), p_action, p_entity_type, p_entity_id, coalesce(p_metadata, '{}'::jsonb));
$$;

-- Raises unless caller holds the permission in the business, or is the
-- platform admin performing an administrative (non-financial) action.
create function private.require_permission(
  p_business_id uuid, p_permission text, p_allow_platform_admin boolean default false
)
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'not authenticated' using errcode = '28000';
  end if;
  if private.has_permission(p_business_id, p_permission) then
    return;
  end if;
  if p_allow_platform_admin and private.is_platform_admin() then
    return;
  end if;
  raise exception 'permission denied: %', p_permission using errcode = '42501';
end;
$$;

-- Number of active CEOs in a business, optionally excluding one membership.
create function private.active_ceo_count(p_business_id uuid, p_exclude_member uuid default null)
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select count(*)::integer
  from public.business_members m
  join public.roles r on r.id = m.role_id
  where m.business_id = p_business_id and m.status = 'active' and r.key = 'ceo'
    and (p_exclude_member is null or m.id <> p_exclude_member);
$$;

-- -----------------------------------------------------------------------------
-- New auth user -> profile
-- -----------------------------------------------------------------------------
create function private.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, email, full_name)
  values (
    new.id,
    coalesce(new.email, ''),
    left(coalesce(new.raw_user_meta_data ->> 'full_name', ''), 120)
  );
  return new;
end;
$$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function private.handle_new_user();

create function private.handle_user_email_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.profiles set email = coalesce(new.email, '') where id = new.id;
  return new;
end;
$$;
create trigger on_auth_user_email_changed after update of email on auth.users
  for each row when (old.email is distinct from new.email)
  execute function private.handle_user_email_change();

-- -----------------------------------------------------------------------------
-- System role seeding
-- -----------------------------------------------------------------------------
create function private.seed_business_roles(p_business_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_ceo uuid;
  v_engineer uuid;
begin
  insert into public.roles (business_id, key, name, description, is_system)
  values (p_business_id, 'ceo', 'CEO / Business Owner', 'Full business access and approvals', true)
  returning id into v_ceo;

  insert into public.roles (business_id, key, name, description, is_system)
  values (p_business_id, 'engineer', 'Engineer', 'Site reporting and expense submission on assigned projects', true)
  returning id into v_engineer;

  -- Customisable fourth role: starts with no permissions; the CEO decides.
  insert into public.roles (business_id, key, name, description, is_system)
  values (p_business_id, 'business_role', 'Business Role (not configured)',
          'Customisable role — configure its permissions in Settings', false);

  insert into public.role_permissions (role_id, permission_key)
  select v_ceo, key from public.permissions;

  insert into public.role_permissions (role_id, permission_key)
  select v_engineer, key from public.permissions
  where key in ('vendors.view', 'finance.create_expense', 'site_updates.view',
                'site_updates.create', 'documents.view', 'documents.upload', 'ai.bill_reader');
end;
$$;

-- -----------------------------------------------------------------------------
-- RPCs (public API). All check authorization explicitly and audit.
-- -----------------------------------------------------------------------------

-- Creator-only: create a business workspace and attach its first CEO.
create function public.create_business(
  p_name text, p_ceo_user_id uuid, p_address text default null,
  p_phone text default null, p_email text default null, p_is_demo boolean default false
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_business uuid;
  v_ceo_role uuid;
  v_member uuid;
begin
  if not private.is_platform_admin() then
    raise exception 'permission denied: platform admin only' using errcode = '42501';
  end if;
  if not exists (select 1 from public.profiles where id = p_ceo_user_id) then
    raise exception 'CEO user does not exist' using errcode = '23503';
  end if;

  insert into public.businesses (name, address, phone, email, is_demo, created_by)
  values (btrim(p_name), p_address, p_phone, p_email, coalesce(p_is_demo, false), auth.uid())
  returning id into v_business;

  perform private.seed_business_roles(v_business);
  select id into v_ceo_role from public.roles where business_id = v_business and key = 'ceo';

  insert into public.business_members (business_id, user_id, role_id, status, invited_by)
  values (v_business, p_ceo_user_id, v_ceo_role, 'invited', auth.uid())
  returning id into v_member;

  perform private.log_audit(v_business, 'business.created', 'business', v_business,
    jsonb_build_object('is_demo', coalesce(p_is_demo, false)));
  perform private.log_audit(v_business, 'member.invited', 'business_member', v_member,
    jsonb_build_object('user_id', p_ceo_user_id, 'role', 'ceo', 'via_platform_admin', true));
  return v_business;
end;
$$;

create function public.update_business(
  p_business_id uuid, p_name text, p_address text, p_phone text, p_email text, p_gstin text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.require_permission(p_business_id, 'business.manage_settings');
  update public.businesses
     set name = btrim(p_name), address = p_address, phone = p_phone,
         email = p_email, gstin = nullif(upper(btrim(p_gstin)), '')
   where id = p_business_id;
  perform private.log_audit(p_business_id, 'business.updated', 'business', p_business_id);
end;
$$;

-- Adds an existing auth user to a business (called by the invite Edge
-- Function using the *caller's* JWT, so authorization happens here).
create function public.add_business_member(p_business_id uuid, p_user_id uuid, p_role_id uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_member uuid;
  v_role_key text;
begin
  perform private.require_permission(p_business_id, 'members.manage', true);
  if p_user_id = auth.uid() then
    raise exception 'cannot add yourself' using errcode = '42501';
  end if;
  select key into v_role_key from public.roles where id = p_role_id and business_id = p_business_id;
  if v_role_key is null then
    raise exception 'role does not belong to this business' using errcode = '23503';
  end if;

  insert into public.business_members (business_id, user_id, role_id, status, invited_by)
  values (p_business_id, p_user_id, p_role_id, 'invited', auth.uid())
  returning id into v_member;

  perform private.log_audit(p_business_id, 'member.invited', 'business_member', v_member,
    jsonb_build_object('user_id', p_user_id, 'role', v_role_key,
                       'via_platform_admin', not private.has_permission(p_business_id, 'members.manage')));
  return v_member;
end;
$$;

-- Called by a signed-in user to activate their pending invitations.
create function public.accept_invitations()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_row record;
  v_count integer := 0;
begin
  if auth.uid() is null then
    raise exception 'not authenticated' using errcode = '28000';
  end if;
  for v_row in
    update public.business_members set status = 'active'
     where user_id = auth.uid() and status = 'invited'
    returning id, business_id
  loop
    perform private.log_audit(v_row.business_id, 'member.activated', 'business_member', v_row.id);
    v_count := v_count + 1;
  end loop;
  return v_count;
end;
$$;

create function public.change_member_role(p_member_id uuid, p_role_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_member public.business_members%rowtype;
  v_old_key text;
  v_new_key text;
begin
  select * into v_member from public.business_members where id = p_member_id;
  if not found then
    raise exception 'member not found' using errcode = 'P0002';
  end if;
  perform private.require_permission(v_member.business_id, 'members.manage', true);
  if v_member.user_id = auth.uid() then
    raise exception 'cannot change your own role' using errcode = '42501';
  end if;

  select key into v_new_key from public.roles where id = p_role_id and business_id = v_member.business_id;
  if v_new_key is null then
    raise exception 'role does not belong to this business' using errcode = '23503';
  end if;
  select key into v_old_key from public.roles where id = v_member.role_id;

  if v_old_key = 'ceo' and v_new_key <> 'ceo' and v_member.status = 'active'
     and private.active_ceo_count(v_member.business_id, p_member_id) = 0 then
    raise exception 'cannot remove the last active CEO' using errcode = '42501';
  end if;

  update public.business_members set role_id = p_role_id where id = p_member_id;
  perform private.log_audit(v_member.business_id, 'member.role_changed', 'business_member', p_member_id,
    jsonb_build_object('from', v_old_key, 'to', v_new_key));
end;
$$;

create function public.set_member_status(p_member_id uuid, p_status text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_member public.business_members%rowtype;
  v_role_key text;
begin
  if p_status not in ('active', 'deactivated') then
    raise exception 'invalid status' using errcode = '22023';
  end if;
  select * into v_member from public.business_members where id = p_member_id;
  if not found then
    raise exception 'member not found' using errcode = 'P0002';
  end if;
  perform private.require_permission(v_member.business_id, 'members.manage', true);
  if v_member.user_id = auth.uid() then
    raise exception 'cannot change your own membership status' using errcode = '42501';
  end if;
  if v_member.status = 'invited' and p_status = 'active' then
    raise exception 'invited members activate themselves by signing in' using errcode = '42501';
  end if;

  select key into v_role_key from public.roles where id = v_member.role_id;
  if p_status = 'deactivated' and v_role_key = 'ceo'
     and private.active_ceo_count(v_member.business_id, p_member_id) = 0 then
    raise exception 'cannot deactivate the last active CEO' using errcode = '42501';
  end if;

  update public.business_members set status = p_status where id = p_member_id;
  perform private.log_audit(v_member.business_id, 'member.status_changed', 'business_member', p_member_id,
    jsonb_build_object('from', v_member.status, 'to', p_status));
end;
$$;

create function public.create_custom_role(p_business_id uuid, p_name text, p_description text default null)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_role uuid;
begin
  perform private.require_permission(p_business_id, 'roles.manage', true);
  insert into public.roles (business_id, key, name, description, is_system)
  values (p_business_id, 'custom_' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 12),
          btrim(p_name), p_description, false)
  returning id into v_role;
  perform private.log_audit(p_business_id, 'role.created', 'role', v_role, jsonb_build_object('name', btrim(p_name)));
  return v_role;
end;
$$;

create function public.update_custom_role(p_role_id uuid, p_name text, p_description text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_role public.roles%rowtype;
begin
  select * into v_role from public.roles where id = p_role_id;
  if not found then
    raise exception 'role not found' using errcode = 'P0002';
  end if;
  perform private.require_permission(v_role.business_id, 'roles.manage', true);
  if v_role.is_system then
    raise exception 'system roles cannot be modified' using errcode = '42501';
  end if;
  update public.roles set name = btrim(p_name), description = p_description where id = p_role_id;
  perform private.log_audit(v_role.business_id, 'role.updated', 'role', p_role_id,
    jsonb_build_object('name', btrim(p_name)));
end;
$$;

-- Replaces the permission set of a customisable role.
create function public.set_role_permissions(p_role_id uuid, p_permission_keys text[])
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_role public.roles%rowtype;
  v_bad text;
  v_old text[];
  v_new text[];
begin
  select * into v_role from public.roles where id = p_role_id;
  if not found then
    raise exception 'role not found' using errcode = 'P0002';
  end if;
  perform private.require_permission(v_role.business_id, 'roles.manage', true);
  if v_role.is_system then
    raise exception 'system role permissions are fixed' using errcode = '42501';
  end if;

  v_new := array(select distinct unnest(coalesce(p_permission_keys, '{}')) order by 1);

  select k into v_bad from unnest(v_new) k
   where not exists (select 1 from public.permissions p where p.key = k) limit 1;
  if v_bad is not null then
    raise exception 'unknown permission: %', v_bad using errcode = '22023';
  end if;
  select k into v_bad from unnest(v_new) k
   join public.permissions p on p.key = k where p.is_protected limit 1;
  if v_bad is not null then
    raise exception 'protected permission cannot be granted to a custom role: %', v_bad using errcode = '42501';
  end if;

  v_old := array(select permission_key from public.role_permissions where role_id = p_role_id order by 1);
  delete from public.role_permissions where role_id = p_role_id;
  insert into public.role_permissions (role_id, permission_key) select p_role_id, unnest(v_new);

  perform private.log_audit(v_role.business_id, 'role.permissions_changed', 'role', p_role_id,
    jsonb_build_object('from', to_jsonb(v_old), 'to', to_jsonb(v_new)));
end;
$$;

-- Returns the caller's effective permissions in a business (for the UI only;
-- the database re-checks every operation).
create function public.my_permissions(p_business_id uuid)
returns setof text
language sql
stable
security definer
set search_path = ''
as $$
  select rp.permission_key
  from public.business_members m
  join public.role_permissions rp on rp.role_id = m.role_id
  where m.business_id = p_business_id and m.user_id = auth.uid() and m.status = 'active';
$$;

create function public.am_i_platform_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select private.is_platform_admin();
$$;

-- -----------------------------------------------------------------------------
-- Row Level Security
-- -----------------------------------------------------------------------------
alter table public.profiles          enable row level security;
alter table public.platform_admins   enable row level security;
alter table public.businesses        enable row level security;
alter table public.permissions       enable row level security;
alter table public.roles             enable row level security;
alter table public.role_permissions  enable row level security;
alter table public.business_members  enable row level security;
alter table public.audit_logs        enable row level security;

create policy profiles_select on public.profiles for select to authenticated
  using (id = auth.uid() or private.shares_business_with(id) or private.is_platform_admin());
create policy profiles_update_self on public.profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());

create policy platform_admins_select_self on public.platform_admins for select to authenticated
  using (user_id = auth.uid());

create policy businesses_select on public.businesses for select to authenticated
  using (private.is_active_member(id) or private.is_platform_admin());

create policy permissions_select on public.permissions for select to authenticated
  using (true);

create policy roles_select on public.roles for select to authenticated
  using (private.is_active_member(business_id) or private.is_platform_admin());

create policy role_permissions_select on public.role_permissions for select to authenticated
  using (exists (
    select 1 from public.roles r
    where r.id = role_id and (private.is_active_member(r.business_id) or private.is_platform_admin())
  ));

create policy business_members_select on public.business_members for select to authenticated
  using (
    user_id = auth.uid()
    or private.has_permission(business_id, 'members.view')
    or private.is_platform_admin()
  );

create policy audit_logs_select on public.audit_logs for select to authenticated
  using (private.has_permission(business_id, 'audit.view') or private.is_platform_admin());

-- -----------------------------------------------------------------------------
-- Grants (defence in depth on top of RLS). anon gets nothing.
-- -----------------------------------------------------------------------------
revoke all on public.profiles, public.platform_admins, public.businesses, public.permissions,
  public.roles, public.role_permissions, public.business_members, public.audit_logs
  from anon, authenticated;

grant select on public.profiles, public.platform_admins, public.businesses, public.permissions,
  public.roles, public.role_permissions, public.business_members, public.audit_logs
  to authenticated;
grant update (full_name, phone) on public.profiles to authenticated;

revoke execute on all functions in schema private from public, anon;
grant execute on function
  private.is_platform_admin(), private.is_active_member(uuid), private.has_permission(uuid, text),
  private.shares_business_with(uuid)
  to authenticated;

revoke execute on function
  public.create_business(text, uuid, text, text, text, boolean),
  public.update_business(uuid, text, text, text, text, text),
  public.add_business_member(uuid, uuid, uuid),
  public.accept_invitations(),
  public.change_member_role(uuid, uuid),
  public.set_member_status(uuid, text),
  public.create_custom_role(uuid, text, text),
  public.update_custom_role(uuid, text, text),
  public.set_role_permissions(uuid, text[]),
  public.my_permissions(uuid),
  public.am_i_platform_admin()
  from public, anon;
grant execute on function
  public.create_business(text, uuid, text, text, text, boolean),
  public.update_business(uuid, text, text, text, text, text),
  public.add_business_member(uuid, uuid, uuid),
  public.accept_invitations(),
  public.change_member_role(uuid, uuid),
  public.set_member_status(uuid, text),
  public.create_custom_role(uuid, text, text),
  public.update_custom_role(uuid, text, text),
  public.set_role_permissions(uuid, text[]),
  public.my_permissions(uuid),
  public.am_i_platform_admin()
  to authenticated;
