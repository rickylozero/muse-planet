-- Phase 1 Member System: profiles & user_saved_schools

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text,
  avatar_url text,
  child_stage text check (
    child_stage is null
    or child_stage in ('kindergarten', 'lower_primary', 'upper_primary', 'secondary', 'other')
  ),
  target_district text,
  target_school_net text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.user_saved_schools (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  school_id uuid not null references public.schools(school_id) on delete cascade,
  note text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint user_saved_schools_user_school_unique unique (user_id, school_id)
);

create index if not exists idx_user_saved_schools_user_created
  on public.user_saved_schools (user_id, created_at desc);

create index if not exists idx_user_saved_schools_school_id
  on public.user_saved_schools (school_id);

-- Updated_at trigger helper
create or replace function public.set_member_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_profiles_updated_at on public.profiles;
create trigger trg_profiles_updated_at
  before update on public.profiles
  for each row execute function public.set_member_updated_at();

drop trigger if exists trg_user_saved_schools_updated_at on public.user_saved_schools;
create trigger trg_user_saved_schools_updated_at
  before update on public.user_saved_schools
  for each row execute function public.set_member_updated_at();

-- Auto-create profile row on new auth.users signup
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_display_name text;
  v_avatar_url text;
begin
  v_display_name := coalesce(
    nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''),
    nullif(trim(new.raw_user_meta_data ->> 'name'), ''),
    nullif(split_part(coalesce(new.email, ''), '@', 1), '')
  );

  v_avatar_url := coalesce(
    nullif(trim(new.raw_user_meta_data ->> 'avatar_url'), ''),
    nullif(trim(new.raw_user_meta_data ->> 'picture'), '')
  );

  insert into public.profiles (id, display_name, avatar_url)
  values (new.id, v_display_name, v_avatar_url)
  on conflict (id) do update
  set
    display_name = coalesce(public.profiles.display_name, excluded.display_name),
    avatar_url = coalesce(public.profiles.avatar_url, excluded.avatar_url),
    updated_at = now();

  return new;
end;
$$;

revoke all on function public.handle_new_user() from public, anon, authenticated;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Backfill any existing auth.users into public.profiles
insert into public.profiles (id, display_name, avatar_url)
select
  u.id,
  coalesce(
    nullif(trim(u.raw_user_meta_data ->> 'full_name'), ''),
    nullif(trim(u.raw_user_meta_data ->> 'name'), ''),
    nullif(split_part(coalesce(u.email, ''), '@', 1), '')
  ),
  coalesce(
    nullif(trim(u.raw_user_meta_data ->> 'avatar_url'), ''),
    nullif(trim(u.raw_user_meta_data ->> 'picture'), '')
  )
from auth.users u
on conflict (id) do nothing;

-- Strict RLS & Grants
alter table public.profiles enable row level security;
alter table public.user_saved_schools enable row level security;

revoke all on public.profiles from anon;
revoke all on public.user_saved_schools from anon;

grant select, insert, update, delete on public.profiles to authenticated;
grant select, insert, update, delete on public.user_saved_schools to authenticated;

drop policy if exists "profiles_select_own" on public.profiles;
create policy "profiles_select_own"
  on public.profiles for select
  to authenticated
  using ((select auth.uid()) = id);

drop policy if exists "profiles_insert_own" on public.profiles;
create policy "profiles_insert_own"
  on public.profiles for insert
  to authenticated
  with check ((select auth.uid()) = id);

drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own"
  on public.profiles for update
  to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

drop policy if exists "profiles_delete_own" on public.profiles;
create policy "profiles_delete_own"
  on public.profiles for delete
  to authenticated
  using ((select auth.uid()) = id);

drop policy if exists "user_saved_schools_select_own" on public.user_saved_schools;
create policy "user_saved_schools_select_own"
  on public.user_saved_schools for select
  to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "user_saved_schools_insert_own" on public.user_saved_schools;
create policy "user_saved_schools_insert_own"
  on public.user_saved_schools for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "user_saved_schools_update_own" on public.user_saved_schools;
create policy "user_saved_schools_update_own"
  on public.user_saved_schools for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "user_saved_schools_delete_own" on public.user_saved_schools;
create policy "user_saved_schools_delete_own"
  on public.user_saved_schools for delete
  to authenticated
  using ((select auth.uid()) = user_id);
