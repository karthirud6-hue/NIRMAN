-- =============================================================================
-- Migration 0008: daily site updates, documents and private file storage (Milestone E).
--
-- Upload handshake (no file reaches storage without a matching, authorised row):
--   1. begin_document_upload()  -> checks permission/type/size/links, inserts a
--      'pending' documents row and returns the exact storage path.
--   2. Client uploads to that path. The storage INSERT policy only allows a path
--      that has a pending row owned by the caller.
--   3. complete_document_upload() -> verifies the stored object's real size and
--      MIME type, then marks the row 'ready'.
-- Reading a file requires the same access as the document row (signed URLs).
-- Files are never updated or deleted by users; documents are archived.
-- =============================================================================

insert into public.permissions (key, description, is_protected) values
  ('documents.manage', 'Archive any document', false);
insert into public.role_permissions (role_id, permission_key)
select r.id, 'documents.manage' from public.roles r where r.key = 'ceo'
on conflict do nothing;

-- -----------------------------------------------------------------------------
-- Site updates (daily progress reports)
-- -----------------------------------------------------------------------------
create table public.site_updates (
  id                 uuid primary key default gen_random_uuid(),
  business_id        uuid not null,
  project_id         uuid not null,
  report_date        date not null,
  work_completed     text not null check (char_length(btrim(work_completed)) between 3 and 4000),
  work_planned       text check (char_length(work_planned) <= 4000),
  blockers           text check (char_length(blockers) <= 4000),
  observations       text check (char_length(observations) <= 4000),
  weather            text check (weather in ('clear', 'cloudy', 'rain', 'heavy_rain', 'hot')),
  workers_count      integer check (workers_count between 0 and 10000),
  author_id          uuid not null references public.profiles (id),
  client_request_id  uuid not null,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now(),
  foreign key (project_id, business_id) references public.projects (id, business_id),
  unique (project_id, author_id, report_date),
  unique (business_id, client_request_id),
  unique (id, business_id)
);
create index site_updates_project_date_idx on public.site_updates (project_id, report_date desc);
create index site_updates_project_business_idx on public.site_updates (project_id, business_id);
create index site_updates_author_idx on public.site_updates (author_id);
create trigger site_updates_updated_at before update on public.site_updates
  for each row execute function private.set_updated_at();

-- -----------------------------------------------------------------------------
-- Documents (metadata for files in the private bucket)
-- -----------------------------------------------------------------------------
create table public.documents (
  id                  uuid primary key default gen_random_uuid(),
  business_id         uuid not null references public.businesses (id) on delete restrict,
  project_id          uuid,
  site_update_id      uuid,
  financial_entry_id  uuid references public.financial_entries (id),
  document_type       text not null check (document_type in ('photo', 'bill', 'invoice', 'drawing', 'approval', 'report', 'other')),
  storage_path        text not null unique,
  original_name       text not null check (char_length(original_name) between 1 and 200),
  mime_type           text not null check (mime_type in ('image/jpeg', 'image/png', 'image/webp', 'application/pdf')),
  size_bytes          bigint not null check (size_bytes > 0 and size_bytes <= 20971520),
  status              text not null default 'pending' check (status in ('pending', 'ready')),
  uploaded_by         uuid not null references public.profiles (id),
  archived_at         timestamptz,
  archived_by         uuid references public.profiles (id),
  created_at          timestamptz not null default now(),
  foreign key (project_id, business_id) references public.projects (id, business_id),
  foreign key (site_update_id, business_id) references public.site_updates (id, business_id),
  check (mime_type = 'application/pdf' or size_bytes <= 10485760),
  check (site_update_id is null or project_id is not null),
  check ((archived_at is null) = (archived_by is null))
);
create index documents_project_idx on public.documents (project_id, created_at desc);
create index documents_project_business_idx on public.documents (project_id, business_id);
create index documents_site_update_idx on public.documents (site_update_id, business_id);
create index documents_entry_idx on public.documents (financial_entry_id);
create index documents_business_idx on public.documents (business_id, created_at desc);
create index documents_uploaded_by_idx on public.documents (uploaded_by);
create index documents_archived_by_idx on public.documents (archived_by);

-- -----------------------------------------------------------------------------
-- Visibility helpers
-- -----------------------------------------------------------------------------
create function private.can_view_entry(p_entry_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.financial_entries e
    where e.id = p_entry_id
      and private.can_view_project(e.project_id)
      and (e.created_by = auth.uid() or private.can_view_finance(e.business_id))
  );
$$;

create function private.can_view_document(p_document_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.documents d
    where d.id = p_document_id
      and d.status = 'ready'
      and private.has_permission(d.business_id, 'documents.view')
      and (d.project_id is null or private.can_view_project(d.project_id))
      and (d.site_update_id is null or private.has_permission(d.business_id, 'site_updates.view'))
      and (d.financial_entry_id is null or private.can_view_entry(d.financial_entry_id))
  );
$$;

-- Used by the storage policy: may the caller read the object at this path?
create function private.can_read_storage_object(p_path text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.documents d
    where d.storage_path = p_path and private.can_view_document(d.id)
  );
$$;

-- Used by the storage policy: is there a pending upload reserved by the caller at this path?
create function private.can_write_storage_object(p_path text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.documents d
    where d.storage_path = p_path and d.status = 'pending' and d.uploaded_by = auth.uid()
      and d.created_at > now() - interval '1 hour'
  );
$$;

-- -----------------------------------------------------------------------------
-- Site update RPCs
-- -----------------------------------------------------------------------------
create function public.create_site_update(
  p_project_id uuid, p_report_date date, p_work_completed text, p_client_request_id uuid,
  p_work_planned text default null, p_blockers text default null, p_observations text default null,
  p_weather text default null, p_workers_count integer default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_business uuid;
  v_status text;
  v_existing public.site_updates%rowtype;
  v_id uuid;
begin
  select business_id, status into v_business, v_status from public.projects where id = p_project_id;
  if v_business is null then
    raise exception 'project not found' using errcode = 'P0002';
  end if;
  perform private.require_permission(v_business, 'site_updates.create');
  if not private.can_view_project(p_project_id) then
    raise exception 'permission denied: not assigned to this project' using errcode = '42501';
  end if;

  select * into v_existing from public.site_updates where business_id = v_business and client_request_id = p_client_request_id;
  if found then
    if v_existing.author_id = auth.uid() then
      return v_existing.id;
    end if;
    raise exception 'duplicate request id' using errcode = '23505';
  end if;

  if v_status = 'archived' then
    raise exception 'project is archived' using errcode = '22023';
  end if;
  perform private.check_business_date(p_report_date);
  if p_report_date < (now() at time zone 'Asia/Kolkata')::date - 7 then
    raise exception 'invalid date: reports can be filed up to 7 days late' using errcode = '22023';
  end if;

  insert into public.site_updates (business_id, project_id, report_date, work_completed, work_planned, blockers,
    observations, weather, workers_count, author_id, client_request_id)
  values (v_business, p_project_id, p_report_date, btrim(p_work_completed), nullif(btrim(p_work_planned), ''),
    nullif(btrim(p_blockers), ''), nullif(btrim(p_observations), ''), p_weather, p_workers_count, auth.uid(), p_client_request_id)
  returning id into v_id;

  perform private.log_audit(v_business, 'site_update.created', 'site_update', v_id,
    jsonb_build_object('project_id', p_project_id, 'report_date', p_report_date, 'has_blockers', nullif(btrim(p_blockers), '') is not null));
  return v_id;
end;
$$;

-- Authors may correct their own report until the end of the day after the report date (IST).
create function public.update_site_update(
  p_site_update_id uuid, p_work_completed text, p_work_planned text, p_blockers text,
  p_observations text, p_weather text, p_workers_count integer
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_old public.site_updates%rowtype;
begin
  select * into v_old from public.site_updates where id = p_site_update_id for update;
  if not found or v_old.author_id <> auth.uid() then
    raise exception 'site update not found' using errcode = 'P0002';
  end if;
  perform private.require_permission(v_old.business_id, 'site_updates.create');
  if not private.can_view_project(v_old.project_id) then
    raise exception 'permission denied: no access to this project' using errcode = '42501';
  end if;
  if (now() at time zone 'Asia/Kolkata')::date > v_old.report_date + 1 then
    raise exception 'editing window closed: reports can be edited until the day after the report date' using errcode = '42501';
  end if;

  update public.site_updates
     set work_completed = btrim(p_work_completed), work_planned = nullif(btrim(p_work_planned), ''),
         blockers = nullif(btrim(p_blockers), ''), observations = nullif(btrim(p_observations), ''),
         weather = p_weather, workers_count = p_workers_count
   where id = p_site_update_id;
  perform private.log_audit(v_old.business_id, 'site_update.edited', 'site_update', p_site_update_id);
end;
$$;

-- -----------------------------------------------------------------------------
-- Document RPCs
-- -----------------------------------------------------------------------------
create function public.begin_document_upload(
  p_business_id uuid, p_document_type text, p_original_name text, p_mime_type text, p_size_bytes bigint,
  p_project_id uuid default null, p_site_update_id uuid default null, p_financial_entry_id uuid default null
)
returns table (document_id uuid, storage_path text)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid := gen_random_uuid();
  v_project uuid := p_project_id;
  v_path text;
  v_ext text;
  v_project_status text;
begin
  perform private.require_permission(p_business_id, 'documents.upload');

  -- Abuse guard: at most 100 upload reservations per user per hour.
  if (select count(*) from public.documents where uploaded_by = auth.uid() and created_at > now() - interval '1 hour') >= 100 then
    raise exception 'rate limit: too many uploads, try again later' using errcode = '54000';
  end if;

  if p_mime_type not in ('image/jpeg', 'image/png', 'image/webp', 'application/pdf') then
    raise exception 'unsupported file type' using errcode = '22023';
  end if;
  if p_size_bytes is null or p_size_bytes <= 0
     or p_size_bytes > (case when p_mime_type = 'application/pdf' then 20971520 else 10485760 end) then
    raise exception 'file too large' using errcode = '22023';
  end if;

  if p_site_update_id is not null then
    select project_id into v_project from public.site_updates where id = p_site_update_id and business_id = p_business_id;
    if v_project is null then
      raise exception 'site update not found' using errcode = 'P0002';
    end if;
    perform private.require_permission(p_business_id, 'site_updates.view');
  end if;
  if p_financial_entry_id is not null then
    if not private.can_view_entry(p_financial_entry_id) then
      raise exception 'entry not found' using errcode = 'P0002';
    end if;
    select project_id into v_project from public.financial_entries where id = p_financial_entry_id and business_id = p_business_id;
    if v_project is null then
      raise exception 'entry not found' using errcode = 'P0002';
    end if;
  end if;
  if v_project is not null then
    select status into v_project_status from public.projects where id = v_project and business_id = p_business_id;
    if v_project_status is null or not private.can_view_project(v_project) then
      raise exception 'permission denied: no access to this project' using errcode = '42501';
    end if;
    if v_project_status = 'archived' then
      raise exception 'project is archived' using errcode = '22023';
    end if;
  end if;

  v_ext := case p_mime_type when 'image/jpeg' then 'jpg' when 'image/png' then 'png' when 'image/webp' then 'webp' else 'pdf' end;
  v_path := p_business_id::text || '/' || coalesce(v_project::text, '_') || '/' || v_id::text || '.' || v_ext;

  insert into public.documents (id, business_id, project_id, site_update_id, financial_entry_id, document_type,
    storage_path, original_name, mime_type, size_bytes, uploaded_by)
  values (v_id, p_business_id, v_project, p_site_update_id, p_financial_entry_id, p_document_type, v_path,
    left(regexp_replace(btrim(p_original_name), '[\\/\x00-\x1f]', '_', 'g'), 200), p_mime_type, p_size_bytes, auth.uid());

  return query select v_id, v_path;
end;
$$;

create function public.complete_document_upload(p_document_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_doc public.documents%rowtype;
  v_size bigint;
  v_mime text;
begin
  select * into v_doc from public.documents where id = p_document_id for update;
  if not found or v_doc.uploaded_by <> auth.uid() then
    raise exception 'document not found' using errcode = 'P0002';
  end if;
  if v_doc.status = 'ready' then
    return;
  end if;

  select (o.metadata ->> 'size')::bigint, o.metadata ->> 'mimetype' into v_size, v_mime
  from storage.objects o where o.bucket_id = 'business-files' and o.name = v_doc.storage_path;
  if v_size is null then
    raise exception 'upload not found in storage' using errcode = 'P0002';
  end if;
  if v_mime is distinct from v_doc.mime_type
     or v_size > (case when v_doc.mime_type = 'application/pdf' then 20971520 else 10485760 end) then
    raise exception 'uploaded file does not match the declared type or size' using errcode = '22023';
  end if;

  update public.documents set status = 'ready', size_bytes = v_size where id = p_document_id;
  perform private.log_audit(v_doc.business_id, 'document.uploaded', 'document', p_document_id,
    jsonb_build_object('type', v_doc.document_type, 'project_id', v_doc.project_id,
                       'site_update_id', v_doc.site_update_id, 'financial_entry_id', v_doc.financial_entry_id,
                       'mime_type', v_doc.mime_type, 'size_bytes', v_size));
end;
$$;

create function public.archive_document(p_document_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_doc public.documents%rowtype;
begin
  select * into v_doc from public.documents where id = p_document_id for update;
  if not found or not private.can_view_document(p_document_id) then
    raise exception 'document not found' using errcode = 'P0002';
  end if;
  -- Uploaders may archive their own file within 24 hours (e.g. wrong photo); otherwise documents.manage.
  if not (v_doc.uploaded_by = auth.uid() and v_doc.created_at > now() - interval '24 hours') then
    perform private.require_permission(v_doc.business_id, 'documents.manage');
  end if;
  if v_doc.archived_at is not null then
    return;
  end if;
  update public.documents set archived_at = now(), archived_by = auth.uid() where id = p_document_id;
  perform private.log_audit(v_doc.business_id, 'document.archived', 'document', p_document_id);
end;
$$;

-- -----------------------------------------------------------------------------
-- RLS on tables
-- -----------------------------------------------------------------------------
alter table public.site_updates enable row level security;
alter table public.documents    enable row level security;

create policy site_updates_select on public.site_updates for select to authenticated
  using (private.has_permission(business_id, 'site_updates.view') and private.can_view_project(project_id));

create policy documents_select on public.documents for select to authenticated
  using (private.can_view_document(id));

revoke all on public.site_updates, public.documents from anon, authenticated;
grant select on public.site_updates, public.documents to authenticated;

-- -----------------------------------------------------------------------------
-- Private storage bucket and object policies
-- -----------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('business-files', 'business-files', false, 20971520,
        array['image/jpeg', 'image/png', 'image/webp', 'application/pdf'])
on conflict (id) do update
  set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

create policy business_files_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'business-files' and private.can_write_storage_object(name));

create policy business_files_select on storage.objects for select to authenticated
  using (bucket_id = 'business-files' and private.can_read_storage_object(name));
-- No UPDATE or DELETE policies: stored files are immutable for end users.

revoke execute on function
  private.can_view_entry(uuid), private.can_view_document(uuid),
  private.can_read_storage_object(text), private.can_write_storage_object(text)
  from public, anon;
grant execute on function
  private.can_view_entry(uuid), private.can_view_document(uuid),
  private.can_read_storage_object(text), private.can_write_storage_object(text)
  to authenticated;

revoke execute on function
  public.create_site_update(uuid, date, text, uuid, text, text, text, text, integer),
  public.update_site_update(uuid, text, text, text, text, text, integer),
  public.begin_document_upload(uuid, text, text, text, bigint, uuid, uuid, uuid),
  public.complete_document_upload(uuid),
  public.archive_document(uuid)
  from public, anon;
grant execute on function
  public.create_site_update(uuid, date, text, uuid, text, text, text, text, integer),
  public.update_site_update(uuid, text, text, text, text, text, integer),
  public.begin_document_upload(uuid, text, text, text, bigint, uuid, uuid, uuid),
  public.complete_document_upload(uuid),
  public.archive_document(uuid)
  to authenticated;
