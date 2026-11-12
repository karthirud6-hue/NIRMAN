-- Migration 0005: direct FK from project_members.user_id to profiles, so the API can
-- embed member names (the composite FK to business_members stays as the tenant guard).
alter table public.project_members
  add constraint project_members_user_id_fkey foreign key (user_id) references public.profiles (id) on delete cascade;
