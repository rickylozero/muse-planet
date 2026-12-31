import "server-only";

import { unstable_cache } from "next/cache";
import { createClient } from "@supabase/supabase-js";
import {
  createSupabaseAdminClient,
  isSupabaseAdminConfigured,
} from "@/lib/supabase/admin";
import type {
  DeckCategory,
  DeckLevel,
  DeckSourceType,
  LearningDeck,
  LearningItem,
  LearningItemType,
} from "@/lib/dictation";

type JsonRecord = Record<string, unknown>;

function asRecord(val: unknown): JsonRecord | null {
  return val !== null && typeof val === "object" && !Array.isArray(val)
    ? (val as JsonRecord)
    : null;
}

function cleanStr(val: unknown): string {
  return typeof val === "string" ? val.trim() : "";
}

function cleanNullableStr(val: unknown): string | null {
  if (typeof val !== "string") return null;
  const trimmed = val.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function getDictationPublicSupabaseClient() {
  if (isSupabaseAdminConfigured()) {
    return createSupabaseAdminClient();
  }
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key =
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!url || !key) return null;
  return createClient(url, key, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
      detectSessionInUrl: false,
    },
  });
}

function mapItemRow(raw: unknown): LearningItem | null {
  const row = asRecord(raw);
  if (!row) return null;

  const id = cleanStr(row.id);
  const deckId = cleanStr(row.deck_id);
  const prompt = cleanStr(row.prompt);
  if (!id || !deckId || !prompt) return null;

  return {
    id,
    deckId,
    itemType: (cleanStr(row.item_type) || "vocab") as LearningItemType,
    prompt,
    basicWord: cleanNullableStr(row.basic_word),
    meaningZh: cleanStr(row.meaning_zh),
    exampleSentence: cleanNullableStr(row.example_sentence),
    verbPast: cleanNullableStr(row.verb_past),
    verbPp: cleanNullableStr(row.verb_pp),
    verbIng: cleanNullableStr(row.verb_ing),
    sortOrder: typeof row.sort_order === "number" ? row.sort_order : 0,
  };
}

function mapDeckRow(raw: unknown): LearningDeck | null {
  const row = asRecord(raw);
  if (!row) return null;

  const id = cleanStr(row.id);
  const title = cleanStr(row.title);
  if (!id || !title) return null;

  const rawItems = Array.isArray(row.learning_items) ? row.learning_items : [];
  const items = rawItems
    .map((item) => mapItemRow(item))
    .filter((item): item is LearningItem => item !== null)
    .sort((a, b) => a.sortOrder - b.sortOrder);

  return {
    id,
    ownerId: cleanNullableStr(row.owner_id),
    sourceType: (cleanStr(row.source_type) || "platform") as DeckSourceType,
    category: (cleanStr(row.category) || "verb_table") as DeckCategory,
    level: (cleanStr(row.level) || "ALL") as DeckLevel,
    title,
    description: cleanStr(row.description),
    isFreePreview: Boolean(row.is_free_preview),
    readPunctuation: row.read_punctuation !== false,
    ruleTag: cleanNullableStr(row.rule_tag),
    ruleTip: cleanNullableStr(row.rule_tip),
    groupKey: cleanNullableStr(row.group_key),
    groupTitle: cleanNullableStr(row.group_title),
    sortOrder: typeof row.sort_order === "number" ? row.sort_order : 0,
    createdAt: cleanStr(row.created_at),
    items,
  };
}

async function fetchPlatformDecksUncached(): Promise<LearningDeck[]> {
  const supabase = getDictationPublicSupabaseClient();
  if (!supabase) return [];

  try {
    const { data, error } = await supabase
      .from("learning_decks")
      .select(
        "id,owner_id,source_type,category,level,title,description,is_free_preview,read_punctuation,rule_tag,rule_tip,group_key,group_title,sort_order,created_at,learning_items(id,deck_id,item_type,prompt,basic_word,meaning_zh,example_sentence,verb_past,verb_pp,verb_ing,sort_order)",
      )
      .eq("source_type", "platform")
      .order("sort_order", { ascending: true });

    if (error || !data) {
      console.error("[dictation] fetchPlatformDecks failed", error);
      return [];
    }

    return data
      .map((row) => mapDeckRow(row))
      .filter((deck): deck is LearningDeck => deck !== null);
  } catch (err) {
    console.error("[dictation] Unexpected fetchPlatformDecks error", err);
    return [];
  }
}

const getCachedPlatformDecks = unstable_cache(
  fetchPlatformDecksUncached,
  ["muse-planet-platform-learning-decks-v4"],
  { revalidate: 1800 },
);

export async function getPlatformLearningDecks(): Promise<LearningDeck[]> {
  try {
    return await getCachedPlatformDecks();
  } catch {
    return fetchPlatformDecksUncached();
  }
}
