#!/usr/bin/env npx tsx
/**
 * Hong Kong School Open Days & Info Sessions Sync Script
 *
 * Supports two ingestion modes:
 *   1. --file=<path.json>   Batch upsert structured events from a local JSON file.
 *   2. --from-contents      Extract open day / info session / admission items from
 *                           `public.contents` and match them to `public.schools`
 *                           via official `name_zh` or `aliases`.
 *
 * Usage:
 *   SUPABASE_URL=... SUPABASE_SERVICE_ROLE_KEY=... npx tsx scripts/sync-school-events.ts --file=supabase/seeds/sample_school_events.json
 *   SUPABASE_URL=... SUPABASE_SERVICE_ROLE_KEY=... npx tsx scripts/sync-school-events.ts --from-contents --dry-run
 */

import fs from "node:fs";
import path from "node:path";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

type SchoolEventType =
  | "open_day"
  | "info_session"
  | "admission_deadline"
  | "interview"
  | "other";

type InputEventItem = {
  school_name: string;
  category?: string;
  title: string;
  event_type?: SchoolEventType;
  event_date?: string | null;
  event_time?: string | null;
  registration_deadline?: string | null;
  registration_url?: string | null;
  source_url?: string | null;
  summary?: string | null;
};

type SchoolLookupRow = {
  school_id: string;
  name_zh: string | null;
  name_en: string | null;
  category: string | null;
  aliases: string[] | null;
  metadata: Record<string, unknown> | null;
};

const VALID_EVENT_TYPES = new Set<SchoolEventType>([
  "open_day",
  "info_session",
  "admission_deadline",
  "interview",
  "other",
]);

function normalizeKey(raw: string | null | undefined): string {
  if (!raw) return "";
  return raw
    .replace(/（/g, "(")
    .replace(/）/g, ")")
    .replace(/\s+/g, "")
    .trim()
    .toLowerCase();
}

function inferEventType(text: string): SchoolEventType {
  if (/開放日|體驗日|資訊日|open\s*day/i.test(text)) return "open_day";
  if (/簡介會|講座|說明會|info\s*session|briefing/i.test(text)) {
    return "info_session";
  }
  if (/面試|面見|interview/i.test(text)) return "interview";
  if (/截止|報名|入學申請|遞交申請/i.test(text)) return "admission_deadline";
  return "other";
}

function extractIsoDate(text: string): string | null {
  const ymd = text.match(/(202\d)[年/\-.](\d{1,2})[月/\-.](\d{1,2})日?/);
  if (ymd) {
    const year = ymd[1];
    const month = ymd[2].padStart(2, "0");
    const day = ymd[3].padStart(2, "0");
    return `${year}-${month}-${day}`;
  }
  return null;
}

function parseCliArgs(argv: string[]) {
  let filePath = "";
  let fromContents = false;
  let dryRun = false;

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--dry-run") dryRun = true;
    else if (arg === "--from-contents") fromContents = true;
    else if (arg.startsWith("--file=")) filePath = arg.slice("--file=".length).trim();
    else if (arg === "--file" && argv[i + 1]) {
      filePath = argv[i + 1].trim();
      i += 1;
    }
  }

  return { filePath, fromContents, dryRun };
}

async function loadSchoolIndex(supabase: SupabaseClient) {
  const allRows: SchoolLookupRow[] = [];
  const chunkSize = 1000;

  for (let offset = 0; offset < 5000; offset += chunkSize) {
    const { data, error } = await supabase
      .from("schools")
      .select("school_id,name_zh,name_en,category,aliases,metadata")
      .eq("is_active", true)
      .neq("edb_reg_no", "0")
      .order("school_id", { ascending: true })
      .range(offset, offset + chunkSize - 1);

    if (error) {
      throw new Error(`Failed to load schools index: ${error.message}`);
    }
    const batch = (data ?? []) as SchoolLookupRow[];
    allRows.push(...batch);
    if (batch.length < chunkSize) break;
  }

  const byNormName = new Map<string, SchoolLookupRow[]>();
  const byAlias = new Map<string, SchoolLookupRow[]>();

  for (const row of allRows) {
    const nameKey = normalizeKey(row.name_zh);
    if (nameKey) {
      const list = byNormName.get(nameKey) ?? [];
      list.push(row);
      byNormName.set(nameKey, list);
    }
    for (const alias of row.aliases ?? []) {
      const aKey = normalizeKey(alias);
      if (aKey.length >= 2) {
        const list = byAlias.get(aKey) ?? [];
        list.push(row);
        byAlias.set(aKey, list);
      }
    }
  }

  return { allRows, byNormName, byAlias };
}

function pickBestSchool(
  candidates: SchoolLookupRow[] | undefined,
  categoryHint?: string,
): SchoolLookupRow | null {
  if (!candidates || candidates.length === 0) return null;
  let filtered = candidates;
  if (categoryHint) {
    const byCat = candidates.filter((c) => {
      if (categoryHint === "幼稚園") {
        return c.category === "幼稚園" || c.category === "幼稚園暨幼兒中心";
      }
      return c.category === categoryHint;
    });
    if (byCat.length > 0) filtered = byCat;
  }

  // Prefer 全日 session for kindergartens to align with canonical merged school_id.
  const fullDay = filtered.find((c) => c.metadata?.session === "全日");
  return fullDay ?? filtered[0];
}

function matchSchoolByNameOrAlias(
  rawName: string,
  index: Awaited<ReturnType<typeof loadSchoolIndex>>,
  categoryHint?: string,
): SchoolLookupRow | null {
  const key = normalizeKey(rawName);
  if (!key) return null;

  const exact = pickBestSchool(index.byNormName.get(key), categoryHint);
  if (exact) return exact;

  const aliasHit = pickBestSchool(index.byAlias.get(key), categoryHint);
  if (aliasHit) return aliasHit;

  return null;
}

async function extractEventsFromContents(
  supabase: SupabaseClient,
  index: Awaited<ReturnType<typeof loadSchoolIndex>>,
): Promise<
  Array<{
    school_id: string;
    school_name_raw: string;
    title: string;
    event_type: SchoolEventType;
    event_date: string | null;
    event_time: string | null;
    registration_deadline: string | null;
    registration_url: string | null;
    source_url: string | null;
    summary: string | null;
  }>
> {
  const { data, error } = await supabase
    .from("contents")
    .select("id,title,summary,source_url,created_at")
    .eq("status", "published")
    .eq("is_visible", true)
    .not("title", "ilike", "%MUSE-QA-%")
    .order("created_at", { ascending: false })
    .limit(200);

  if (error || !data) {
    throw new Error(`Failed to fetch contents: ${error?.message ?? "unknown"}`);
  }

  const keywordRe = /(開放日|簡介會|報名|入學申請|資訊日|面試)/;
  const extracted: Array<{
    school_id: string;
    school_name_raw: string;
    title: string;
    event_type: SchoolEventType;
    event_date: string | null;
    event_time: string | null;
    registration_deadline: string | null;
    registration_url: string | null;
    source_url: string | null;
    summary: string | null;
  }> = [];

  for (const row of data) {
    const title = String(row.title ?? "").trim();
    const summary = String(row.summary ?? "").trim();
    const combined = `${title} ${summary}`;
    if (!keywordRe.test(combined)) continue;

    // Match against known school names (length >= 4) or distinctive aliases (length >= 3)
    let matched: SchoolLookupRow | null = null;
    const combinedNorm = normalizeKey(combined);

    for (const s of index.allRows) {
      const nKey = normalizeKey(s.name_zh);
      if (nKey.length >= 4 && combinedNorm.includes(nKey)) {
        matched = s;
        break;
      }
      for (const alias of s.aliases ?? []) {
        const aKey = normalizeKey(alias);
        const isLatin = /^[a-z0-9-]+$/.test(aKey);
        if (aKey.length >= (isLatin ? 3 : 2) && combinedNorm.includes(aKey)) {
          matched = s;
          break;
        }
      }
      if (matched) break;
    }

    if (!matched || !matched.name_zh) continue;

    extracted.push({
      school_id: matched.school_id,
      school_name_raw: matched.name_zh,
      title: title.slice(0, 160),
      event_type: inferEventType(combined),
      event_date: extractIsoDate(combined),
      event_time: null,
      registration_deadline: null,
      registration_url: row.source_url ? String(row.source_url) : null,
      source_url: row.source_url ? String(row.source_url) : null,
      summary: summary.slice(0, 400) || null,
    });
  }

  return extracted;
}

async function main() {
  const { filePath, fromContents, dryRun } = parseCliArgs(process.argv.slice(2));

  if (!filePath && !fromContents) {
    console.error(
      "Usage: npx tsx scripts/sync-school-events.ts [--file=path/to/events.json] [--from-contents] [--dry-run]",
    );
    process.exit(1);
  }

  const supabaseUrl =
    process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseKey =
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.SUPABASE_SECRET_KEY ||
    (dryRun
      ? process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
        process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
      : undefined);

  if (!supabaseUrl || !supabaseKey) {
    console.error(
      "[events-sync] Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY.",
    );
    process.exit(1);
  }

  const supabase = createClient(supabaseUrl, supabaseKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
      detectSessionInUrl: false,
    },
  });

  const schoolIndex = await loadSchoolIndex(supabase);
  console.log(
    `[events-sync] Loaded ${schoolIndex.allRows.length} active schools for matching.`,
  );

  const rowsToUpsert: Array<{
    school_id: string | null;
    school_name_raw: string;
    title: string;
    event_type: SchoolEventType;
    event_date: string | null;
    event_time: string | null;
    registration_deadline: string | null;
    registration_url: string | null;
    source_url: string | null;
    summary: string | null;
  }> = [];

  if (filePath) {
    const resolved = path.resolve(process.cwd(), filePath);
    const rawJson = fs.readFileSync(resolved, "utf-8");
    const items = JSON.parse(rawJson) as InputEventItem[];

    for (const item of items) {
      if (!item.school_name || !item.title) continue;
      const matched = matchSchoolByNameOrAlias(
        item.school_name,
        schoolIndex,
        item.category,
      );
      const eventType: SchoolEventType =
        item.event_type && VALID_EVENT_TYPES.has(item.event_type)
          ? item.event_type
          : inferEventType(`${item.title} ${item.summary ?? ""}`);

      rowsToUpsert.push({
        school_id: matched?.school_id ?? null,
        school_name_raw: item.school_name.trim(),
        title: item.title.trim(),
        event_type: eventType,
        event_date: item.event_date ?? null,
        event_time: item.event_time ?? null,
        registration_deadline: item.registration_deadline ?? null,
        registration_url: item.registration_url ?? null,
        source_url: item.source_url ?? null,
        summary: item.summary ?? null,
      });
    }
  }

  if (fromContents) {
    const extracted = await extractEventsFromContents(supabase, schoolIndex);
    console.log(
      `[events-sync] Extracted ${extracted.length} school-matched events from public.contents.`,
    );
    rowsToUpsert.push(...extracted);
  }

  const matchedCount = rowsToUpsert.filter((r) => Boolean(r.school_id)).length;
  console.log(
    `[events-sync] Prepared ${rowsToUpsert.length} events (${matchedCount} matched to public.schools, dryRun=${dryRun}).`,
  );

  if (dryRun || rowsToUpsert.length === 0) {
    if (dryRun) {
      console.log(JSON.stringify(rowsToUpsert, null, 2));
    }
    return;
  }

  const { error } = await supabase.from("school_events").upsert(rowsToUpsert, {
    onConflict: "school_id,title,event_date",
  });

  if (error) {
    throw new Error(`Upsert failed: ${error.message}`);
  }

  console.log(`[events-sync] Successfully upserted ${rowsToUpsert.length} events.`);
}

main().catch((err) => {
  console.error("[events-sync] Fatal error:", err);
  process.exit(1);
});
