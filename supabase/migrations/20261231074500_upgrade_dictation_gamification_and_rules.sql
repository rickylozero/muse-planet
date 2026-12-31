-- Phase 2A Upgrade: rule_tag, rule_tip, user_deck_progress, user_learning_stats

alter table public.learning_decks
  add column if not exists rule_tag text,
  add column if not exists rule_tip text;

create table if not exists public.user_deck_progress (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  deck_id uuid not null references public.learning_decks(id) on delete cascade,
  best_score integer not null default 0 check (best_score >= 0 and best_score <= 100),
  stars integer not null default 0 check (stars >= 0 and stars <= 3),
  attempts integer not null default 1 check (attempts >= 1),
  updated_at timestamptz not null default now(),
  constraint user_deck_progress_user_deck_unique unique (user_id, deck_id)
);

create index if not exists idx_user_deck_progress_user_recent
  on public.user_deck_progress (user_id, updated_at desc);

create index if not exists idx_user_deck_progress_deck_id
  on public.user_deck_progress (deck_id);

create table if not exists public.user_learning_stats (
  user_id uuid primary key references auth.users(id) on delete cascade,
  xp integer not null default 0 check (xp >= 0),
  level integer not null default 1 check (level >= 1),
  current_streak integer not null default 0 check (current_streak >= 0),
  last_practiced_at timestamptz,
  updated_at timestamptz not null default now()
);

-- RLS & Grants
alter table public.user_deck_progress enable row level security;
alter table public.user_learning_stats enable row level security;

revoke all on public.user_deck_progress from anon;
revoke all on public.user_learning_stats from anon;

grant select, insert, update, delete on public.user_deck_progress to authenticated;
grant select, insert, update, delete on public.user_learning_stats to authenticated;

drop policy if exists "user_deck_progress_select_own" on public.user_deck_progress;
create policy "user_deck_progress_select_own"
  on public.user_deck_progress for select
  to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "user_deck_progress_insert_own" on public.user_deck_progress;
create policy "user_deck_progress_insert_own"
  on public.user_deck_progress for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "user_deck_progress_update_own" on public.user_deck_progress;
create policy "user_deck_progress_update_own"
  on public.user_deck_progress for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "user_deck_progress_delete_own" on public.user_deck_progress;
create policy "user_deck_progress_delete_own"
  on public.user_deck_progress for delete
  to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "user_learning_stats_select_own" on public.user_learning_stats;
create policy "user_learning_stats_select_own"
  on public.user_learning_stats for select
  to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "user_learning_stats_insert_own" on public.user_learning_stats;
create policy "user_learning_stats_insert_own"
  on public.user_learning_stats for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "user_learning_stats_update_own" on public.user_learning_stats;
create policy "user_learning_stats_update_own"
  on public.user_learning_stats for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "user_learning_stats_delete_own" on public.user_learning_stats;
create policy "user_learning_stats_delete_own"
  on public.user_learning_stats for delete
  to authenticated
  using ((select auth.uid()) = user_id);
