-- =============================================================================
-- Migration 0006: vendors, financial entries, payments and reports (Milestone D).
--
-- Semantics (see docs/DATABASE_SCHEMA.md):
--   expense: submitted -> approved | rejected ; any non-void -> void (reason required)
--   income:  recorded -> void
--   "Recorded" != "approved" != "paid". Payments are separate rows; each expense
--   keeps paid_amount, and a CHECK guarantees paid_amount <= amount.
--   Approved entries are immutable; corrections = void + new entry (corrects_entry_id).
--   Nothing is deleted. All writes go through audited RPCs.
--   Money is numeric(14,2); report functions return amounts as text so the client
--   never parses them as floats.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Vendors
-- -----------------------------------------------------------------------------
create table public.vendors (
  id                    uuid primary key default gen_random_uuid(),
  business_id           uuid not null references public.businesses (id) on delete restrict,
  name                  text not null check (char_length(btrim(name)) between 2 and 160),
  contact_person        text check (char_length(contact_person) <= 120),
  phone                 text check (phone is null or phone ~ '^\+?[0-9 -]{7,20}$'),
  email                 text check (email is null or email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  gstin                 text check (gstin is null or gstin ~ '^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$'),
  address               text check (char_length(address) <= 500),
  -- Manually entered amount owed to the vendor before using this system.
  opening_balance       numeric(14, 2) not null default 0 check (opening_balance >= 0),
  opening_balance_date  date,
  notes                 text check (char_length(notes) <= 1000),
  is_active             boolean not null default true,
  created_by            uuid references public.profiles (id) on delete set null,
  created_at            timestamptz not null default now(),
  updated_at            timestamptz not null default now(),
  unique (id, business_id)
);
create unique index vendors_business_name_uniq on public.vendors (business_id, lower(btrim(name)));
create index vendors_created_by_idx on public.vendors (created_by);
create trigger vendors_updated_at before update on public.vendors
  for each row execute function private.set_updated_at();

-- -----------------------------------------------------------------------------
-- Financial entries
-- -----------------------------------------------------------------------------
create table public.financial_entries (
  id                 uuid primary key default gen_random_uuid(),
  business_id        uuid not null,
  project_id         uuid not null,
  vendor_id          uuid,
  entry_type         text not null check (entry_type in ('expense', 'income')),
  category           text not null,
  amount             numeric(14, 2) not null check (amount > 0 and amount < 1000000000000),
  paid_amount        numeric(14, 2) not null default 0,
  transaction_date   date not null check (transaction_date >= date '2000-01-01'),
  description        text not null check (char_length(btrim(description)) between 2 and 500),
  reference_no       text check (char_length(reference_no) <= 60),
  status             text not null,
  client_request_id  uuid not null,
  corrects_entry_id  uuid references public.financial_entries (id),
  created_by         uuid not null references public.profiles (id),
  approved_by        uuid references public.profiles (id),
  approved_at        timestamptz,
  rejection_reason   text check (char_length(rejection_reason) <= 500),
  voided_by          uuid references public.profiles (id),
  voided_at          timestamptz,
  void_reason        text check (char_length(void_reason) <= 500),
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now(),
  foreign key (project_id, business_id) references public.projects (id, business_id),
  foreign key (vendor_id, business_id) references public.vendors (id, business_id),
  unique (business_id, client_request_id),
  check (
    (entry_type = 'expense' and category in ('material', 'labour', 'equipment', 'subcontract', 'transport', 'fuel',
                                             'site_overhead', 'professional_fees', 'permits_fees', 'other_expense'))
    or (entry_type = 'income' and category in ('client_payment', 'advance_received', 'other_income'))
  ),
  check (
    (entry_type = 'expense' and status in ('submitted', 'approved', 'rejected', 'void'))
    or (entry_type = 'income' and status in ('recorded', 'void'))
  ),
  -- Payments only against approved expenses; never more than the amount.
  check (paid_amount >= 0 and paid_amount <= amount),
  check (paid_amount = 0 or (entry_type = 'expense' and status = 'approved')),
  check (status <> 'approved' or (approved_by is not null and approved_at is not null)),
  check (status <> 'rejected' or rejection_reason is not null),
  check (status <> 'void' or (void_reason is not null and voided_by is not null)),
  check (entry_type = 'expense' or vendor_id is null)
);
create index financial_entries_business_date_idx on public.financial_entries (business_id, transaction_date desc);
create index financial_entries_project_idx on public.financial_entries (project_id, transaction_date desc);
create index financial_entries_status_idx on public.financial_entries (business_id, status);
create index financial_entries_vendor_idx on public.financial_entries (vendor_id, business_id);
create index financial_entries_created_by_idx on public.financial_entries (created_by);
create index financial_entries_approved_by_idx on public.financial_entries (approved_by);
create index financial_entries_voided_by_idx on public.financial_entries (voided_by);
create index financial_entries_corrects_idx on public.financial_entries (corrects_entry_id);
create index financial_entries_project_business_idx on public.financial_entries (project_id, business_id);
-- Same vendor invoice cannot be entered twice (ignoring rejected/void entries).
create unique index financial_entries_vendor_invoice_uniq
  on public.financial_entries (business_id, vendor_id, lower(btrim(reference_no)))
  where entry_type = 'expense' and vendor_id is not null and reference_no is not null
    and status not in ('rejected', 'void');
create trigger financial_entries_updated_at before update on public.financial_entries
  for each row execute function private.set_updated_at();

-- -----------------------------------------------------------------------------
-- Payments (money actually paid out to vendors / for expenses)
-- -----------------------------------------------------------------------------
create table public.payments (
  id                  uuid primary key default gen_random_uuid(),
  business_id         uuid not null references public.businesses (id) on delete restrict,
  financial_entry_id  uuid references public.financial_entries (id),
  vendor_id           uuid,
  project_id          uuid,
  amount              numeric(14, 2) not null check (amount > 0 and amount < 1000000000000),
  paid_on             date not null check (paid_on >= date '2000-01-01'),
  method              text not null check (method in ('cash', 'bank_transfer', 'upi', 'cheque', 'other')),
  reference           text check (char_length(reference) <= 60),
  notes               text check (char_length(notes) <= 500),
  status              text not null default 'recorded' check (status in ('recorded', 'void')),
  client_request_id   uuid not null,
  created_by          uuid not null references public.profiles (id),
  voided_by           uuid references public.profiles (id),
  voided_at           timestamptz,
  void_reason         text check (char_length(void_reason) <= 500),
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now(),
  foreign key (vendor_id, business_id) references public.vendors (id, business_id),
  foreign key (project_id, business_id) references public.projects (id, business_id),
  unique (business_id, client_request_id),
  check (financial_entry_id is not null or vendor_id is not null),
  check (status <> 'void' or (void_reason is not null and voided_by is not null))
);
create index payments_business_date_idx on public.payments (business_id, paid_on desc);
create index payments_entry_idx on public.payments (financial_entry_id);
create index payments_vendor_idx on public.payments (vendor_id, business_id);
create index payments_project_idx on public.payments (project_id, business_id);
create index payments_created_by_idx on public.payments (created_by);
create index payments_voided_by_idx on public.payments (voided_by);
create trigger payments_updated_at before update on public.payments
  for each row execute function private.set_updated_at();

-- -----------------------------------------------------------------------------
-- Helpers
-- -----------------------------------------------------------------------------
create function private.check_positive_amount(p_amount numeric)
returns void
language plpgsql
immutable
set search_path = ''
as $$
begin
  if p_amount is null or p_amount <= 0 or p_amount >= 1000000000000 or p_amount <> round(p_amount, 2) then
    raise exception 'invalid amount' using errcode = '22023';
  end if;
end;
$$;

-- Business dates: not before 2000, not more than 1 day ahead (IST tolerance).
create function private.check_business_date(p_date date)
returns void
language plpgsql
stable
set search_path = ''
as $$
begin
  if p_date is null or p_date < date '2000-01-01' or p_date > (now() at time zone 'Asia/Kolkata')::date + 1 then
    raise exception 'invalid date: cannot be in the future' using errcode = '22023';
  end if;
end;
$$;

create function private.check_reason(p_reason text)
returns void
language plpgsql
immutable
set search_path = ''
as $$
begin
  if p_reason is null or char_length(btrim(p_reason)) < 3 then
    raise exception 'a reason is required' using errcode = '22023';
  end if;
end;
$$;

-- Can the caller see financial entries of this project at all (beyond their own)?
create function private.can_view_finance(p_business_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select private.has_permission(p_business_id, 'finance.view_all')
      or private.has_permission(p_business_id, 'finance.approve');
$$;

create function private.require_report_access(p_business_id uuid)
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not (private.has_permission(p_business_id, 'reports.view') or private.has_permission(p_business_id, 'finance.view_all')) then
    raise exception 'permission denied: reports.view' using errcode = '42501';
  end if;
end;
$$;

-- -----------------------------------------------------------------------------
-- Vendor RPCs
-- -----------------------------------------------------------------------------
create function public.create_vendor(
  p_business_id uuid, p_name text, p_contact_person text default null, p_phone text default null,
  p_email text default null, p_gstin text default null, p_address text default null,
  p_opening_balance numeric default 0, p_opening_balance_date date default null, p_notes text default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
begin
  perform private.require_permission(p_business_id, 'vendors.manage');
  if coalesce(p_opening_balance, 0) <> 0 then
    perform private.check_amount(p_opening_balance);
  end if;
  insert into public.vendors (business_id, name, contact_person, phone, email, gstin, address,
                              opening_balance, opening_balance_date, notes, created_by)
  values (p_business_id, btrim(p_name), nullif(btrim(p_contact_person), ''), nullif(btrim(p_phone), ''),
          nullif(lower(btrim(p_email)), ''), nullif(upper(btrim(p_gstin)), ''), nullif(btrim(p_address), ''),
          coalesce(p_opening_balance, 0), p_opening_balance_date, nullif(btrim(p_notes), ''), auth.uid())
  returning id into v_id;
  perform private.log_audit(p_business_id, 'vendor.created', 'vendor', v_id,
    jsonb_build_object('name', btrim(p_name), 'opening_balance', coalesce(p_opening_balance, 0)));
  return v_id;
end;
$$;

create function public.update_vendor(
  p_vendor_id uuid, p_name text, p_contact_person text, p_phone text, p_email text, p_gstin text,
  p_address text, p_opening_balance numeric, p_opening_balance_date date, p_notes text, p_is_active boolean
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_old public.vendors%rowtype;
begin
  select * into v_old from public.vendors where id = p_vendor_id;
  if not found then
    raise exception 'vendor not found' using errcode = 'P0002';
  end if;
  perform private.require_permission(v_old.business_id, 'vendors.manage');
  if coalesce(p_opening_balance, 0) <> 0 then
    perform private.check_amount(p_opening_balance);
  end if;
  update public.vendors
     set name = btrim(p_name), contact_person = nullif(btrim(p_contact_person), ''), phone = nullif(btrim(p_phone), ''),
         email = nullif(lower(btrim(p_email)), ''), gstin = nullif(upper(btrim(p_gstin)), ''),
         address = nullif(btrim(p_address), ''), opening_balance = coalesce(p_opening_balance, 0),
         opening_balance_date = p_opening_balance_date, notes = nullif(btrim(p_notes), ''),
         is_active = coalesce(p_is_active, true)
   where id = p_vendor_id;
  perform private.log_audit(v_old.business_id, 'vendor.updated', 'vendor', p_vendor_id,
    jsonb_build_object('opening_balance_from', v_old.opening_balance, 'opening_balance_to', coalesce(p_opening_balance, 0),
                       'is_active', coalesce(p_is_active, true)));
end;
$$;

-- -----------------------------------------------------------------------------
-- Entry RPCs
-- -----------------------------------------------------------------------------
create function public.create_expense(
  p_project_id uuid, p_category text, p_amount numeric, p_transaction_date date, p_description text,
  p_client_request_id uuid, p_vendor_id uuid default null, p_reference_no text default null,
  p_corrects_entry_id uuid default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_business uuid;
  v_project_status text;
  v_existing public.financial_entries%rowtype;
  v_id uuid;
begin
  select business_id, status into v_business, v_project_status from public.projects where id = p_project_id;
  if v_business is null then
    raise exception 'project not found' using errcode = 'P0002';
  end if;
  perform private.require_permission(v_business, 'finance.create_expense');
  if not private.can_view_project(p_project_id) then
    raise exception 'permission denied: not assigned to this project' using errcode = '42501';
  end if;

  -- Idempotent replay: the same request from the same user returns the same entry.
  select * into v_existing from public.financial_entries
   where business_id = v_business and client_request_id = p_client_request_id;
  if found then
    if v_existing.created_by = auth.uid() then
      return v_existing.id;
    end if;
    raise exception 'duplicate request id' using errcode = '23505';
  end if;

  if v_project_status = 'archived' then
    raise exception 'project is archived' using errcode = '22023';
  end if;
  perform private.check_positive_amount(p_amount);
  perform private.check_business_date(p_transaction_date);
  if p_vendor_id is not null and not exists (
    select 1 from public.vendors where id = p_vendor_id and business_id = v_business and is_active
  ) then
    raise exception 'vendor not found or inactive' using errcode = '23503';
  end if;
  if p_corrects_entry_id is not null and not exists (
    select 1 from public.financial_entries where id = p_corrects_entry_id and business_id = v_business and status = 'void'
  ) then
    raise exception 'only a voided entry can be corrected' using errcode = '22023';
  end if;

  insert into public.financial_entries (business_id, project_id, vendor_id, entry_type, category, amount,
    transaction_date, description, reference_no, status, client_request_id, corrects_entry_id, created_by)
  values (v_business, p_project_id, p_vendor_id, 'expense', p_category, p_amount, p_transaction_date,
    btrim(p_description), nullif(btrim(p_reference_no), ''), 'submitted', p_client_request_id, p_corrects_entry_id, auth.uid())
  returning id into v_id;

  perform private.log_audit(v_business, 'expense.submitted', 'financial_entry', v_id,
    jsonb_build_object('project_id', p_project_id, 'amount', p_amount, 'category', p_category,
                       'vendor_id', p_vendor_id, 'corrects', p_corrects_entry_id));
  return v_id;
end;
$$;

create function public.update_submitted_expense(
  p_entry_id uuid, p_category text, p_amount numeric, p_transaction_date date, p_description text,
  p_vendor_id uuid, p_reference_no text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_old public.financial_entries%rowtype;
begin
  select * into v_old from public.financial_entries where id = p_entry_id for update;
  if not found or v_old.created_by <> auth.uid() then
    raise exception 'entry not found' using errcode = 'P0002';
  end if;
  perform private.require_permission(v_old.business_id, 'finance.create_expense');
  if not private.can_view_project(v_old.project_id) then
    raise exception 'permission denied: no access to this project' using errcode = '42501';
  end if;
  if v_old.entry_type <> 'expense' or v_old.status <> 'submitted' then
    raise exception 'only submitted expenses can be edited' using errcode = '42501';
  end if;
  perform private.check_positive_amount(p_amount);
  perform private.check_business_date(p_transaction_date);
  if p_vendor_id is not null and not exists (
    select 1 from public.vendors where id = p_vendor_id and business_id = v_old.business_id and is_active
  ) then
    raise exception 'vendor not found or inactive' using errcode = '23503';
  end if;

  update public.financial_entries
     set category = p_category, amount = p_amount, transaction_date = p_transaction_date,
         description = btrim(p_description), vendor_id = p_vendor_id, reference_no = nullif(btrim(p_reference_no), '')
   where id = p_entry_id;

  perform private.log_audit(v_old.business_id, 'expense.edited', 'financial_entry', p_entry_id,
    jsonb_build_object(
      'amount_from', v_old.amount, 'amount_to', p_amount,
      'date_from', v_old.transaction_date, 'date_to', p_transaction_date,
      'category_from', v_old.category, 'category_to', p_category,
      'vendor_from', v_old.vendor_id, 'vendor_to', p_vendor_id));
end;
$$;

create function public.approve_expense(p_entry_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_entry public.financial_entries%rowtype;
begin
  select * into v_entry from public.financial_entries where id = p_entry_id for update;
  if not found then
    raise exception 'entry not found' using errcode = 'P0002';
  end if;
  perform private.require_permission(v_entry.business_id, 'finance.approve');
  if not private.can_view_project(v_entry.project_id) then
    raise exception 'permission denied: no access to this project' using errcode = '42501';
  end if;
  if v_entry.created_by = auth.uid() then
    perform private.require_permission(v_entry.business_id, 'finance.approve_own');
  end if;
  if v_entry.entry_type <> 'expense' or v_entry.status <> 'submitted' then
    raise exception 'only submitted expenses can be approved' using errcode = '22023';
  end if;

  update public.financial_entries
     set status = 'approved', approved_by = auth.uid(), approved_at = now()
   where id = p_entry_id;
  perform private.log_audit(v_entry.business_id, 'expense.approved', 'financial_entry', p_entry_id,
    jsonb_build_object('amount', v_entry.amount, 'self_approved', v_entry.created_by = auth.uid()));
end;
$$;

create function public.reject_expense(p_entry_id uuid, p_reason text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_entry public.financial_entries%rowtype;
begin
  select * into v_entry from public.financial_entries where id = p_entry_id for update;
  if not found then
    raise exception 'entry not found' using errcode = 'P0002';
  end if;
  perform private.require_permission(v_entry.business_id, 'finance.approve');
  if not private.can_view_project(v_entry.project_id) then
    raise exception 'permission denied: no access to this project' using errcode = '42501';
  end if;
  if v_entry.entry_type <> 'expense' or v_entry.status <> 'submitted' then
    raise exception 'only submitted expenses can be rejected' using errcode = '22023';
  end if;
  perform private.check_reason(p_reason);

  update public.financial_entries
     set status = 'rejected', rejection_reason = btrim(p_reason), approved_by = null, approved_at = null
   where id = p_entry_id;
  perform private.log_audit(v_entry.business_id, 'expense.rejected', 'financial_entry', p_entry_id,
    jsonb_build_object('amount', v_entry.amount));
end;
$$;

create function public.record_income(
  p_project_id uuid, p_category text, p_amount numeric, p_transaction_date date, p_description text,
  p_client_request_id uuid, p_reference_no text default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_business uuid;
  v_existing public.financial_entries%rowtype;
  v_id uuid;
begin
  v_business := private.project_business(p_project_id);
  if v_business is null then
    raise exception 'project not found' using errcode = 'P0002';
  end if;
  perform private.require_permission(v_business, 'finance.create_income');
  if not private.can_view_project(p_project_id) then
    raise exception 'permission denied: no access to this project' using errcode = '42501';
  end if;

  select * into v_existing from public.financial_entries
   where business_id = v_business and client_request_id = p_client_request_id;
  if found then
    if v_existing.created_by = auth.uid() then
      return v_existing.id;
    end if;
    raise exception 'duplicate request id' using errcode = '23505';
  end if;

  perform private.check_positive_amount(p_amount);
  perform private.check_business_date(p_transaction_date);

  insert into public.financial_entries (business_id, project_id, entry_type, category, amount, transaction_date,
    description, reference_no, status, client_request_id, created_by)
  values (v_business, p_project_id, 'income', p_category, p_amount, p_transaction_date, btrim(p_description),
    nullif(btrim(p_reference_no), ''), 'recorded', p_client_request_id, auth.uid())
  returning id into v_id;

  perform private.log_audit(v_business, 'income.recorded', 'financial_entry', v_id,
    jsonb_build_object('project_id', p_project_id, 'amount', p_amount, 'category', p_category));
  return v_id;
end;
$$;

create function public.void_entry(p_entry_id uuid, p_reason text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_entry public.financial_entries%rowtype;
begin
  select * into v_entry from public.financial_entries where id = p_entry_id for update;
  if not found then
    raise exception 'entry not found' using errcode = 'P0002';
  end if;
  perform private.require_permission(v_entry.business_id, 'finance.void');
  if not private.can_view_project(v_entry.project_id) then
    raise exception 'permission denied: no access to this project' using errcode = '42501';
  end if;
  if v_entry.status = 'void' then
    raise exception 'entry is already void' using errcode = '22023';
  end if;
  if v_entry.paid_amount > 0 then
    raise exception 'void the payments for this expense first' using errcode = '22023';
  end if;
  perform private.check_reason(p_reason);

  update public.financial_entries
     set status = 'void', void_reason = btrim(p_reason), voided_by = auth.uid(), voided_at = now()
   where id = p_entry_id;
  perform private.log_audit(v_entry.business_id, 'entry.voided', 'financial_entry', p_entry_id,
    jsonb_build_object('previous_status', v_entry.status, 'amount', v_entry.amount, 'entry_type', v_entry.entry_type));
end;
$$;

-- -----------------------------------------------------------------------------
-- Payment RPCs
-- -----------------------------------------------------------------------------
create function public.record_payment(
  p_amount numeric, p_paid_on date, p_method text, p_client_request_id uuid,
  p_entry_id uuid default null, p_vendor_id uuid default null,
  p_reference text default null, p_notes text default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_entry public.financial_entries%rowtype;
  v_business uuid;
  v_vendor uuid := p_vendor_id;
  v_project uuid;
  v_existing public.payments%rowtype;
  v_id uuid;
begin
  if p_entry_id is not null then
    -- Row lock serialises concurrent payments against the same expense.
    select * into v_entry from public.financial_entries where id = p_entry_id for update;
    if not found then
      raise exception 'entry not found' using errcode = 'P0002';
    end if;
    v_business := v_entry.business_id;
    v_vendor := v_entry.vendor_id;
    v_project := v_entry.project_id;
  elsif p_vendor_id is not null then
    select business_id into v_business from public.vendors where id = p_vendor_id;
    if v_business is null then
      raise exception 'vendor not found' using errcode = 'P0002';
    end if;
  else
    raise exception 'a payment needs an expense or a vendor' using errcode = '22023';
  end if;

  perform private.require_permission(v_business, 'finance.record_payment');
  if v_project is not null and not private.can_view_project(v_project) then
    raise exception 'permission denied: no access to this project' using errcode = '42501';
  end if;

  select * into v_existing from public.payments where business_id = v_business and client_request_id = p_client_request_id;
  if found then
    if v_existing.created_by = auth.uid() then
      return v_existing.id;
    end if;
    raise exception 'duplicate request id' using errcode = '23505';
  end if;

  perform private.check_positive_amount(p_amount);
  perform private.check_business_date(p_paid_on);

  if p_entry_id is not null then
    if v_entry.entry_type <> 'expense' or v_entry.status <> 'approved' then
      raise exception 'payments can only be recorded against approved expenses' using errcode = '22023';
    end if;
    if v_entry.paid_amount + p_amount > v_entry.amount then
      raise exception 'payment exceeds the amount outstanding (% remaining)', v_entry.amount - v_entry.paid_amount
        using errcode = '22023';
    end if;
    update public.financial_entries set paid_amount = paid_amount + p_amount where id = p_entry_id;
  end if;

  insert into public.payments (business_id, financial_entry_id, vendor_id, project_id, amount, paid_on, method,
    reference, notes, client_request_id, created_by)
  values (v_business, p_entry_id, v_vendor, v_project, p_amount, p_paid_on, p_method,
    nullif(btrim(p_reference), ''), nullif(btrim(p_notes), ''), p_client_request_id, auth.uid())
  returning id into v_id;

  perform private.log_audit(v_business, 'payment.recorded', 'payment', v_id,
    jsonb_build_object('amount', p_amount, 'entry_id', p_entry_id, 'vendor_id', v_vendor, 'method', p_method));
  return v_id;
end;
$$;

create function public.void_payment(p_payment_id uuid, p_reason text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_payment public.payments%rowtype;
begin
  select * into v_payment from public.payments where id = p_payment_id for update;
  if not found then
    raise exception 'payment not found' using errcode = 'P0002';
  end if;
  perform private.require_permission(v_payment.business_id, 'finance.void');
  if v_payment.project_id is not null and not private.can_view_project(v_payment.project_id) then
    raise exception 'permission denied: no access to this project' using errcode = '42501';
  end if;
  if v_payment.status = 'void' then
    raise exception 'payment is already void' using errcode = '22023';
  end if;
  perform private.check_reason(p_reason);

  if v_payment.financial_entry_id is not null then
    perform 1 from public.financial_entries where id = v_payment.financial_entry_id for update;
    update public.financial_entries set paid_amount = paid_amount - v_payment.amount
     where id = v_payment.financial_entry_id;
  end if;
  update public.payments
     set status = 'void', void_reason = btrim(p_reason), voided_by = auth.uid(), voided_at = now()
   where id = p_payment_id;
  perform private.log_audit(v_payment.business_id, 'payment.voided', 'payment', p_payment_id,
    jsonb_build_object('amount', v_payment.amount, 'entry_id', v_payment.financial_entry_id));
end;
$$;

-- -----------------------------------------------------------------------------
-- Reporting functions (deterministic SQL; amounts returned as text)
-- -----------------------------------------------------------------------------

-- Per-project totals. Budget/remaining only when the caller may see budgets.
create function public.project_financial_summaries(p_business_id uuid, p_project_id uuid default null)
returns table (
  project_id uuid, project_name text, project_status text, budget text,
  approved_expenses text, pending_expenses text, paid_expenses text, income text, remaining_budget text
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_budget_ok boolean;
begin
  perform private.require_report_access(p_business_id);
  v_budget_ok := private.has_permission(p_business_id, 'finance.view_budget');
  return query
  select p.id, p.name, p.status,
         case when v_budget_ok then b.amount::text end,
         coalesce(t.approved, 0)::text, coalesce(t.pending, 0)::text, coalesce(t.paid, 0)::text, coalesce(t.income, 0)::text,
         case when v_budget_ok and b.amount is not null then (b.amount - coalesce(t.approved, 0))::text end
  from public.projects p
  left join public.project_budgets b on b.project_id = p.id
  left join lateral (
    select sum(e.amount) filter (where e.entry_type = 'expense' and e.status = 'approved') as approved,
           sum(e.amount) filter (where e.entry_type = 'expense' and e.status = 'submitted') as pending,
           sum(e.paid_amount) filter (where e.entry_type = 'expense' and e.status = 'approved') as paid,
           sum(e.amount) filter (where e.entry_type = 'income' and e.status = 'recorded') as income
    from public.financial_entries e where e.project_id = p.id
  ) t on true
  where p.business_id = p_business_id
    and (p_project_id is null or p.id = p_project_id)
    and private.can_view_project(p.id)
  order by p.name;
end;
$$;

-- Vendor balance = opening balance + approved expenses - recorded payments.
create function public.vendor_balances(p_business_id uuid)
returns table (
  vendor_id uuid, vendor_name text, is_active boolean, opening_balance text,
  approved_expenses text, payments text, balance text
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform private.require_report_access(p_business_id);
  return query
  select v.id, v.name, v.is_active, v.opening_balance::text,
         coalesce(e.total, 0)::text, coalesce(pay.total, 0)::text,
         (v.opening_balance + coalesce(e.total, 0) - coalesce(pay.total, 0))::text
  from public.vendors v
  left join lateral (
    select sum(fe.amount) as total from public.financial_entries fe
    where fe.vendor_id = v.id and fe.entry_type = 'expense' and fe.status = 'approved'
  ) e on true
  left join lateral (
    select sum(py.amount) as total from public.payments py where py.vendor_id = v.id and py.status = 'recorded'
  ) pay on true
  where v.business_id = p_business_id
  order by v.name;
end;
$$;

-- Approved expenses by category for a date range (optionally one project).
create function public.expense_totals_by_category(
  p_business_id uuid, p_from date, p_to date, p_project_id uuid default null
)
returns table (category text, total text, entry_count integer)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform private.require_report_access(p_business_id);
  return query
  select e.category, sum(e.amount)::text, count(*)::integer
  from public.financial_entries e
  where e.business_id = p_business_id and e.entry_type = 'expense' and e.status = 'approved'
    and e.transaction_date between p_from and p_to
    and (p_project_id is null or e.project_id = p_project_id)
    and private.can_view_project(e.project_id)
  group by e.category
  order by sum(e.amount) desc;
end;
$$;

-- Approved expenses and recorded income per month for a date range.
create function public.monthly_totals(p_business_id uuid, p_from date, p_to date, p_project_id uuid default null)
returns table (month date, expenses text, income text)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform private.require_report_access(p_business_id);
  return query
  select date_trunc('month', e.transaction_date)::date,
         coalesce(sum(e.amount) filter (where e.entry_type = 'expense' and e.status = 'approved'), 0)::text,
         coalesce(sum(e.amount) filter (where e.entry_type = 'income' and e.status = 'recorded'), 0)::text
  from public.financial_entries e
  where e.business_id = p_business_id
    and e.transaction_date between p_from and p_to
    and (p_project_id is null or e.project_id = p_project_id)
    and private.can_view_project(e.project_id)
  group by 1
  order by 1;
end;
$$;

-- -----------------------------------------------------------------------------
-- RLS
-- -----------------------------------------------------------------------------
alter table public.vendors           enable row level security;
alter table public.financial_entries enable row level security;
alter table public.payments          enable row level security;

create policy vendors_select on public.vendors for select to authenticated
  using (
    private.has_permission(business_id, 'vendors.view')
    or private.has_permission(business_id, 'vendors.manage')
    or private.has_permission(business_id, 'finance.view_all')
  );

-- Own entries on accessible projects, or all entries with finance.view_all / finance.approve.
create policy financial_entries_select on public.financial_entries for select to authenticated
  using (
    private.can_view_project(project_id)
    and (created_by = (select auth.uid()) or private.can_view_finance(business_id))
  );

create policy payments_select on public.payments for select to authenticated
  using (
    (private.has_permission(business_id, 'finance.view_all') or private.has_permission(business_id, 'finance.record_payment'))
    and (project_id is null or private.can_view_project(project_id))
  );

revoke all on public.vendors, public.financial_entries, public.payments from anon, authenticated;
grant select on public.vendors, public.financial_entries, public.payments to authenticated;

revoke execute on function
  private.check_positive_amount(numeric), private.check_business_date(date), private.check_reason(text),
  private.can_view_finance(uuid), private.require_report_access(uuid)
  from public, anon;
grant execute on function private.can_view_finance(uuid) to authenticated;

revoke execute on function
  public.create_vendor(uuid, text, text, text, text, text, text, numeric, date, text),
  public.update_vendor(uuid, text, text, text, text, text, text, numeric, date, text, boolean),
  public.create_expense(uuid, text, numeric, date, text, uuid, uuid, text, uuid),
  public.update_submitted_expense(uuid, text, numeric, date, text, uuid, text),
  public.approve_expense(uuid),
  public.reject_expense(uuid, text),
  public.record_income(uuid, text, numeric, date, text, uuid, text),
  public.void_entry(uuid, text),
  public.record_payment(numeric, date, text, uuid, uuid, uuid, text, text),
  public.void_payment(uuid, text),
  public.project_financial_summaries(uuid, uuid),
  public.vendor_balances(uuid),
  public.expense_totals_by_category(uuid, date, date, uuid),
  public.monthly_totals(uuid, date, date, uuid)
  from public, anon;
grant execute on function
  public.create_vendor(uuid, text, text, text, text, text, text, numeric, date, text),
  public.update_vendor(uuid, text, text, text, text, text, text, numeric, date, text, boolean),
  public.create_expense(uuid, text, numeric, date, text, uuid, uuid, text, uuid),
  public.update_submitted_expense(uuid, text, numeric, date, text, uuid, text),
  public.approve_expense(uuid),
  public.reject_expense(uuid, text),
  public.record_income(uuid, text, numeric, date, text, uuid, text),
  public.void_entry(uuid, text),
  public.record_payment(numeric, date, text, uuid, uuid, uuid, text, text),
  public.void_payment(uuid, text),
  public.project_financial_summaries(uuid, uuid),
  public.vendor_balances(uuid),
  public.expense_totals_by_category(uuid, date, date, uuid),
  public.monthly_totals(uuid, date, date, uuid)
  to authenticated;
