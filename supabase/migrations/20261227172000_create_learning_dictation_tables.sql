-- Phase 2A: Interactive English Learning & Dictation System

create table if not exists public.learning_decks (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid references auth.users(id) on delete cascade,
  source_type text not null check (source_type in ('platform', 'custom')),
  category text not null check (
    category in (
      'verb_table',
      'writing_upgrade',
      'spelling_traps',
      'interview',
      'custom_vocab',
      'custom_sentence',
      'custom_verb'
    )
  ),
  level text not null default 'ALL' check (
    level in ('P1-P2', 'P3-P4', 'P5-P6', 'S1', 'ALL')
  ),
  title text not null,
  description text not null default '',
  is_free_preview boolean not null default false,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_learning_decks_platform_cat
  on public.learning_decks (source_type, category, sort_order);

create index if not exists idx_learning_decks_owner
  on public.learning_decks (owner_id, created_at desc);

create table if not exists public.learning_items (
  id uuid primary key default gen_random_uuid(),
  deck_id uuid not null references public.learning_decks(id) on delete cascade,
  item_type text not null check (item_type in ('vocab', 'sentence', 'verb')),
  prompt text not null,
  basic_word text,
  meaning_zh text not null default '',
  example_sentence text,
  verb_past text,
  verb_pp text,
  verb_ing text,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

create index if not exists idx_learning_items_deck_sort
  on public.learning_items (deck_id, sort_order);

create table if not exists public.user_mistakes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  item_id uuid not null references public.learning_items(id) on delete cascade,
  wrong_count integer not null default 1 check (wrong_count >= 1),
  last_wrong_at timestamptz not null default now(),
  constraint user_mistakes_user_item_unique unique (user_id, item_id)
);

create index if not exists idx_user_mistakes_user_recent
  on public.user_mistakes (user_id, last_wrong_at desc);

create index if not exists idx_user_mistakes_item_id
  on public.user_mistakes (item_id);

-- Updated_at trigger for learning_decks
create or replace function public.set_learning_decks_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_learning_decks_updated_at on public.learning_decks;
create trigger trg_learning_decks_updated_at
  before update on public.learning_decks
  for each row execute function public.set_learning_decks_updated_at();

-- Enable RLS
alter table public.learning_decks enable row level security;
alter table public.learning_items enable row level security;
alter table public.user_mistakes enable row level security;

-- Explicit grants
revoke all on public.learning_decks from anon;
revoke all on public.learning_items from anon;
revoke all on public.user_mistakes from anon;

grant select on public.learning_decks to anon;
grant select on public.learning_items to anon;

grant select, insert, update, delete on public.learning_decks to authenticated;
grant select, insert, update, delete on public.learning_items to authenticated;
grant select, insert, update, delete on public.user_mistakes to authenticated;

-- Policies: learning_decks
drop policy if exists "learning_decks_select_platform_or_own" on public.learning_decks;
create policy "learning_decks_select_platform_or_own"
  on public.learning_decks for select
  to anon, authenticated
  using (source_type = 'platform' or (select auth.uid()) = owner_id);

drop policy if exists "learning_decks_insert_own_custom" on public.learning_decks;
create policy "learning_decks_insert_own_custom"
  on public.learning_decks for insert
  to authenticated
  with check (source_type = 'custom' and (select auth.uid()) = owner_id);

drop policy if exists "learning_decks_update_own_custom" on public.learning_decks;
create policy "learning_decks_update_own_custom"
  on public.learning_decks for update
  to authenticated
  using (source_type = 'custom' and (select auth.uid()) = owner_id)
  with check (source_type = 'custom' and (select auth.uid()) = owner_id);

drop policy if exists "learning_decks_delete_own_custom" on public.learning_decks;
create policy "learning_decks_delete_own_custom"
  on public.learning_decks for delete
  to authenticated
  using (source_type = 'custom' and (select auth.uid()) = owner_id);

-- Policies: learning_items
drop policy if exists "learning_items_select_platform_or_own" on public.learning_items;
create policy "learning_items_select_platform_or_own"
  on public.learning_items for select
  to anon, authenticated
  using (
    exists (
      select 1 from public.learning_decks d
      where d.id = deck_id
        and (d.source_type = 'platform' or d.owner_id = (select auth.uid()))
    )
  );

drop policy if exists "learning_items_insert_own_custom" on public.learning_items;
create policy "learning_items_insert_own_custom"
  on public.learning_items for insert
  to authenticated
  with check (
    exists (
      select 1 from public.learning_decks d
      where d.id = deck_id
        and d.source_type = 'custom'
        and d.owner_id = (select auth.uid())
    )
  );

drop policy if exists "learning_items_update_own_custom" on public.learning_items;
create policy "learning_items_update_own_custom"
  on public.learning_items for update
  to authenticated
  using (
    exists (
      select 1 from public.learning_decks d
      where d.id = deck_id
        and d.source_type = 'custom'
        and d.owner_id = (select auth.uid())
    )
  )
  with check (
    exists (
      select 1 from public.learning_decks d
      where d.id = deck_id
        and d.source_type = 'custom'
        and d.owner_id = (select auth.uid())
    )
  );

drop policy if exists "learning_items_delete_own_custom" on public.learning_items;
create policy "learning_items_delete_own_custom"
  on public.learning_items for delete
  to authenticated
  using (
    exists (
      select 1 from public.learning_decks d
      where d.id = deck_id
        and d.source_type = 'custom'
        and d.owner_id = (select auth.uid())
    )
  );

-- Policies: user_mistakes
drop policy if exists "user_mistakes_select_own" on public.user_mistakes;
create policy "user_mistakes_select_own"
  on public.user_mistakes for select
  to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "user_mistakes_insert_own" on public.user_mistakes;
create policy "user_mistakes_insert_own"
  on public.user_mistakes for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "user_mistakes_update_own" on public.user_mistakes;
create policy "user_mistakes_update_own"
  on public.user_mistakes for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "user_mistakes_delete_own" on public.user_mistakes;
create policy "user_mistakes_delete_own"
  on public.user_mistakes for delete
  to authenticated
  using ((select auth.uid()) = user_id);
