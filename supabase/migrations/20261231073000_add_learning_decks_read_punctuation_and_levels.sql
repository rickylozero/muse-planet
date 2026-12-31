-- Add read_punctuation preference to learning_decks and expand level enum for P2-P3 / P4-P6

alter table public.learning_decks
  add column if not exists read_punctuation boolean not null default true;

alter table public.learning_decks
  drop constraint if exists learning_decks_level_check;

alter table public.learning_decks
  add constraint learning_decks_level_check check (
    level in ('P1-P2', 'P2-P3', 'P3-P4', 'P4-P6', 'P5-P6', 'S1', 'ALL')
  );

-- Align Part A Verb Table deck levels with their titles
update public.learning_decks
set level = 'P2-P3'
where source_type = 'platform'
  and title = 'P2–P3 基礎不規則動詞';

update public.learning_decks
set level = 'P4-P6'
where source_type = 'platform'
  and title = 'P4–P6 高頻不規則動詞';
