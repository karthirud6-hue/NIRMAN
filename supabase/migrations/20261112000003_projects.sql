-- =============================================================================
-- Migration 0004: projects, project members and project budgets (Milestone C).
--
-- Visibility: a project is visible to active business members who either hold
-- projects.view_all or are assigned to the project.
-- Budgets live in a separate table so they can be hidden from roles without
-- finance.view_budget (RLS is row-level; it cannot hide one column).
-- Projects are never deleted; they are archived.
-- =============================================================================

insert into public.permissions (key, description, is_protected) values
  ('finance.manage_budget', 'Set or change project budgets', false);

-- CEO roles hold every permission, including ones added after the business was created.
insert into public.role_permissions (role_id, permission_key)
select r.id, 'finance.manage_budget' from public.roles r where r.key = 'ceo'
on conflict do nothing;

create table public.projects (
  id            uuid primary key default gen_random_uuid(),
  business_id   uuid not null references public.businesses (id) on delete restrict,
  name          text not null check (char_length(btrim(name)) between 2 and 160),
  code          text check (code is null or code ~ '^[A-Za-z0-9][A-Za-z0-9_/-]{0,29}$'),
  site_address  text check (char_length(site_address) <= 500),
  description   text check (char_length(description) <= 2000),
  start_date    date,
  end_date      date,
  status        text not null default 'planning'
                  check (status in ('planning', 'active', 'on_hold', 'completed', 'archived')),
  created_by    uuid references public.profiles (id) on delete set null,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  check (end_date is null or start_date is null or end_date >= start_date),
  unique (id, business_id)
);
create unique index projects_business_code_uniq on public.projects (business_id, lower(code)) where code is not null;
create index projects_business_status_idx on public.projects (business_id, status);
create index projects_created_by_idx on public.projects (created_by);
create trigger projects_updated_at before update on public.projects
  for each row execute function private.set_updated_at();

create table public.project_members (
  project_id   uuid not null,
  business_id  uuid not null,
  user_id      uuid not null,
  added_by     uuid references public.profiles (id) on delete set null,
  created_at   timestamptz not null default now(),
  primary key (project_id, user_id),
  foreign key (project_id, business_id) references public.projects (id, business_id) on delete cascade,
  -- Only people who are members of the same business can be assigned.
  foreign key (business_id, user_id) references public.business_members (business_id, user_id) on delete cascade
);
create index project_members_user_idx on public.project_members (user_id);
create index project_members_business_user_idx on public.project_members (business_id, user_id);
create index project_members_added_by_idx on public.project_members (added_by);

create table public.project_budgets (
  project_id   uuid primary key,
  business_id  uuid not null,
  amount       numeric(14, 2) not null check (amount >= 0),
  updated_by   uuid references public.profiles (id) on delete set null,
  updated_at   timestamptz not null default now(),
  foreign key (project_id, business_id) references public.projects (id, business_id) on delete cascade
);
create index project_budgets_business_idx on public.project_budgets (business_id);
create index project_budgets_updated_by_idx on public.project_budgets (updated_by);

-- -----------------------------------------------------------------------------
-- Helpers
-- -----------------------------------------------------------------------------
create function private.can_view_project(p_project_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.projects p
    where p.id = p_project_id
      and private.is_active_member(p.business_id)
      and (
        private.has_permission(p.business_id, 'projects.view_all')
        or exists (
          select 1 from public.project_members pm
          where pm.project_id = p.id and pm.user_id = auth.uid()
        )
      )
  );
$$;

create function private.project_business(p_project_id uuid)
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select business_id from public.projects where id = p_project_id;
$$;

-- Validates a money amount: non-negative, at most 2 decimals, below 10^12.
create function private.check_amount(p_amount numeric)
returns void
language plpgsql
immutable
set search_path = ''
as $$
begin
  if p_amount is null or p_amount < 0 or p_amount >= 1000000000000 or p_amount <> round(p_amount, 2) then
    raise exception 'invalid amount' using errcode = '22023';
  end if;
end;
$$;

-- -----------------------------------------------------------------------------
-- RPCs
-- -----------------------------------------------------------------------------
create function public.create_project(
  p_business_id uuid, p_name text, p_code text default null, p_site_address text default null,
  p_description text default null, p_start_date date default null, p_end_date date default null,
  p_status text default 'planning', p_budget numeric default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_project uuid;
begin
  perform private.require_permission(p_business_id, 'projects.create');
  if p_status = 'archived' then
    raise exception 'a new project cannot be archived' using errcode = '22023';
  end if;
  if p_budget is not null then
    perform private.require_permission(p_business_id, 'finance.manage_budget');
    perform private.check_amount(p_budget);
  end if;

  insert into public.projects (business_id, name, code, site_address, description, start_date, end_date, status, created_by)
  values (p_business_id, btrim(p_name), nullif(btrim(p_code), ''), nullif(btrim(p_site_address), ''),
          nullif(btrim(p_description), ''), p_start_date, p_end_date, coalesce(p_status, 'planning'), auth.uid())
  returning id into v_project;

  if p_budget is not null then
    insert into public.project_budgets (project_id, business_id, amount, updated_by)
    values (v_project, p_business_id, p_budget, auth.uid());
  end if;

  perform private.log_audit(p_business_id, 'project.created', 'project', v_project,
    jsonb_build_object('name', btrim(p_name), 'budget', p_budget));
  return v_project;
end;
$$;

create function public.update_project(
  p_project_id uuid, p_name text, p_code text, p_site_address text, p_description text,
  p_start_date date, p_end_date date, p_status text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_old public.projects%rowtype;
  v_changed text[];
begin
  select * into v_old from public.projects where id = p_project_id;
  if not found then
    raise exception 'project not found' using errcode = 'P0002';
  end if;
  perform private.require_permission(v_old.business_id, 'projects.edit');
  if v_old.status = 'archived' then
    raise exception 'archived projects cannot be edited; restore it first' using errcode = '42501';
  end if;
  if p_status = 'archived' then
    raise exception 'use archive_project to archive' using errcode = '22023';
  end if;

  update public.projects
     set name = btrim(p_name), code = nullif(btrim(p_code), ''), site_address = nullif(btrim(p_site_address), ''),
         description = nullif(btrim(p_description), ''), start_date = p_start_date, end_date = p_end_date,
         status = p_status
   where id = p_project_id;

  v_changed := array_remove(array[
    case when v_old.name is distinct from btrim(p_name) then 'name' end,
    case when v_old.code is distinct from nullif(btrim(p_code), '') then 'code' end,
    case when v_old.site_address is distinct from nullif(btrim(p_site_address), '') then 'site_address' end,
    case when v_old.description is distinct from nullif(btrim(p_description), '') then 'description' end,
    case when v_old.start_date is distinct from p_start_date then 'start_date' end,
    case when v_old.end_date is distinct from p_end_date then 'end_date' end,
    case when v_old.status is distinct from p_status then 'status' end
  ], null);

  perform private.log_audit(v_old.business_id, 'project.updated', 'project', p_project_id,
    jsonb_build_object('changed', to_jsonb(v_changed), 'status_from', v_old.status, 'status_to', p_status));
end;
$$;

create function public.set_project_archived(p_project_id uuid, p_archived boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_business uuid;
  v_status text;
begin
  select business_id, status into v_business, v_status from public.projects where id = p_project_id;
  if v_business is null then
    raise exception 'project not found' using errcode = 'P0002';
  end if;
  perform private.require_permission(v_business, 'projects.archive');
  if p_archived and v_status = 'archived' or not p_archived and v_status <> 'archived' then
    return;
  end if;
  -- Restored projects go back to "on hold" so someone consciously reactivates them.
  update public.projects set status = case when p_archived then 'archived' else 'on_hold' end where id = p_project_id;
  perform private.log_audit(v_business, case when p_archived then 'project.archived' else 'project.restored' end,
    'project', p_project_id);
end;
$$;

create function public.set_project_budget(p_project_id uuid, p_amount numeric)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_business uuid;
  v_old numeric;
begin
  v_business := private.project_business(p_project_id);
  if v_business is null then
    raise exception 'project not found' using errcode = 'P0002';
  end if;
  perform private.require_permission(v_business, 'finance.manage_budget');
  perform private.check_amount(p_amount);

  select amount into v_old from public.project_budgets where project_id = p_project_id;
  insert into public.project_budgets (project_id, business_id, amount, updated_by)
  values (p_project_id, v_business, p_amount, auth.uid())
  on conflict (project_id) do update
    set amount = excluded.amount, updated_by = excluded.updated_by, updated_at = now();

  perform private.log_audit(v_business, 'project.budget_changed', 'project', p_project_id,
    jsonb_build_object('from', v_old, 'to', p_amount));
end;
$$;

create function public.add_project_member(p_project_id uuid, p_user_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_business uuid;
begin
  v_business := private.project_business(p_project_id);
  if v_business is null then
    raise exception 'project not found' using errcode = 'P0002';
  end if;
  perform private.require_permission(v_business, 'projects.manage_members');
  if not exists (
    select 1 from public.business_members
    where business_id = v_business and user_id = p_user_id and status = 'active'
  ) then
    raise exception 'user is not an active member of this business' using errcode = '23503';
  end if;

  insert into public.project_members (project_id, business_id, user_id, added_by)
  values (p_project_id, v_business, p_user_id, auth.uid());
  perform private.log_audit(v_business, 'project.member_added', 'project', p_project_id,
    jsonb_build_object('user_id', p_user_id));
end;
$$;

create function public.remove_project_member(p_project_id uuid, p_user_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_business uuid;
begin
  v_business := private.project_business(p_project_id);
  if v_business is null then
    raise exception 'project not found' using errcode = 'P0002';
  end if;
  perform private.require_permission(v_business, 'projects.manage_members');
  delete from public.project_members where project_id = p_project_id and user_id = p_user_id;
  if found then
    perform private.log_audit(v_business, 'project.member_removed', 'project', p_project_id,
      jsonb_build_object('user_id', p_user_id));
  end if;
end;
$$;

-- -----------------------------------------------------------------------------
-- RLS and grants
-- -----------------------------------------------------------------------------
alter table public.projects        enable row level security;
alter table public.project_members enable row level security;
alter table public.project_budgets enable row level security;

create policy projects_select on public.projects for select to authenticated
  using (private.can_view_project(id));

create policy project_members_select on public.project_members for select to authenticated
  using (private.can_view_project(project_id));

create policy project_budgets_select on public.project_budgets for select to authenticated
  using (private.has_permission(business_id, 'finance.view_budget') and private.can_view_project(project_id));

revoke all on public.projects, public.project_members, public.project_budgets from anon, authenticated;
grant select on public.projects, public.project_members, public.project_budgets to authenticated;

revoke execute on function private.can_view_project(uuid), private.project_business(uuid), private.check_amount(numeric)
  from public, anon;
grant execute on function private.can_view_project(uuid) to authenticated;

revoke execute on function
  public.create_project(uuid, text, text, text, text, date, date, text, numeric),
  public.update_project(uuid, text, text, text, text, date, date, text),
  public.set_project_archived(uuid, boolean),
  public.set_project_budget(uuid, numeric),
  public.add_project_member(uuid, uuid),
  public.remove_project_member(uuid, uuid)
  from public, anon;
grant execute on function
  public.create_project(uuid, text, text, text, text, date, date, text, numeric),
  public.update_project(uuid, text, text, text, text, date, date, text),
  public.set_project_archived(uuid, boolean),
  public.set_project_budget(uuid, numeric),
  public.add_project_member(uuid, uuid),
  public.remove_project_member(uuid, uuid)
  to authenticated;
