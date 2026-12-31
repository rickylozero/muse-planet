-- Refactor learning_decks levels to Level 1 / Level 2 / Level 3, add group_key/group_title, and add grammar_usage & grammar item_type

alter table public.learning_decks
  add column if not exists group_key text,
  add column if not exists group_title text;

alter table public.learning_decks
  drop constraint if exists learning_decks_level_check;

-- Migrate existing decks' legacy grade levels cleanly
update public.learning_decks
set level = case
  when level in ('P1-P2', 'P2-P3') then 'Level 1'
  when level in ('P3-P4') then 'Level 2'
  when level in ('P4-P6', 'P5-P6', 'S1') then 'Level 3'
  when level in ('Level 1', 'Level 2', 'Level 3', 'ALL') then level
  else 'Level 1'
end;

alter table public.learning_decks
  add constraint learning_decks_level_check check (
    level in ('Level 1', 'Level 2', 'Level 3', 'ALL')
  );

alter table public.learning_decks
  drop constraint if exists learning_decks_category_check;

alter table public.learning_decks
  add constraint learning_decks_category_check check (
    category in (
      'verb_table',
      'writing_upgrade',
      'spelling_traps',
      'interview',
      'grammar_usage',
      'custom_vocab',
      'custom_sentence',
      'custom_verb'
    )
  );

alter table public.learning_items
  drop constraint if exists learning_items_item_type_check;

alter table public.learning_items
  add constraint learning_items_item_type_check check (
    item_type in ('vocab', 'sentence', 'verb', 'grammar')
  );
