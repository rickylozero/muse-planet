import "server-only";

import { unstable_cache } from "next/cache";
import { createClient } from "@supabase/supabase-js";
import {
  createSupabaseAdminClient,
  isSupabaseAdminConfigured,
} from "@/lib/supabase/admin";
import type { SchoolRecord } from "@/lib/school-constants";
import {
  getTodayHkIsoDate,
  type SchoolEventRecord,
  type SchoolEventType,
} from "@/lib/school-events";

type JsonRecord = Record<string, unknown>;

const VALID_TYPES = new Set<SchoolEventType>([
  "open_day",
  "info_session",
  "admission_deadline",
  "interview",
  "other",
]);

function getEventsSupabaseClient() {
  if (isSupabaseAdminConfigured()) {
    return createSupabaseAdminClient();
  }

  const publicUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const publicKey =
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (publicUrl && publicKey) {
    return createClient(publicUrl, publicKey, {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
        detectSessionInUrl: false,
      },
    });
  }

  return null;
}

function asRecord(val: unknown): JsonRecord | null {
  return val !== null && typeof val === "object" && !Array.isArray(val)
    ? (val as JsonRecord)
    : null;
}

function cleanStr(val: unknown): string | null {
  if (typeof val !== "string") return null;
  const t = val.trim();
  return t ? t : null;
}

function deriveStageFromRow(
  category: string | null,
  fullCategory: string | null,
  financeType: string | null,
): { stageKey: SchoolRecord["stageKey"]; stageLabel: string } {
  const combined = `${category ?? ""} ${fullCategory ?? ""}`;
  if (combined.includes("特殊")) {
    return { stageKey: "special", stageLabel: "特殊學校" };
  }
  if (combined.includes("國際") || financeType === "英基學校協會") {
    return { stageKey: "international", stageLabel: "國際學校" };
  }
  if (category?.includes("幼稚園")) {
    return { stageKey: "kindergarten", stageLabel: "幼稚園" };
  }
  if (category === "小學") {
    return { stageKey: "primary", stageLabel: "小學" };
  }
  if (category === "中學") {
    return { stageKey: "secondary", stageLabel: "中學" };
  }
  return { stageKey: "other", stageLabel: category ?? "學校" };
}

function mapEventRow(
  raw: unknown,
  schoolMeta?: JsonRecord | null,
): SchoolEventRecord | null {
  const row = asRecord(raw);
  if (!row) return null;

  const id = cleanStr(row.id);
  const title = cleanStr(row.title);
  const schoolNameRaw = cleanStr(row.school_name_raw);
  if (!id || !title || !schoolNameRaw) return null;

  const rawType = cleanStr(row.event_type) as SchoolEventType | null;
  const eventType: SchoolEventType =
    rawType && VALID_TYPES.has(rawType) ? rawType : "other";

  const meta = schoolMeta ?? asRecord(row.schools);
  const schoolMetaJson = asRecord(meta?.metadata);
  const category = cleanStr(meta?.category);
  const fullCategory = cleanStr(schoolMetaJson?.full_category);
  const financeType = cleanStr(meta?.finance_type);
  const stage = meta
    ? deriveStageFromRow(category, fullCategory, financeType)
    : null;

  return {
    id,
    schoolId: cleanStr(row.school_id),
    schoolNameRaw,
    title,
    eventType,
    eventDate: cleanStr(row.event_date),
    eventTime: cleanStr(row.event_time),
    registrationDeadline: cleanStr(row.registration_deadline),
    registrationUrl: cleanStr(row.registration_url),
    sourceUrl: cleanStr(row.source_url),
    summary: cleanStr(row.summary),
    schoolNameZh: cleanStr(meta?.name_zh) ?? schoolNameRaw,
    schoolNameEn: cleanStr(meta?.name_en),
    district: cleanStr(meta?.district),
    schoolNet: cleanStr(meta?.school_net),
    stageKey: stage?.stageKey ?? null,
    stageLabel: stage?.stageLabel ?? null,
    financeType,
    addressZh: cleanStr(meta?.address_zh),
  };
}

export async function getUpcomingEventsForSchool(
  schoolId: string,
  schoolFallback?: {
    nameZh: string;
    nameEn: string | null;
    district: string | null;
    schoolNet: string | null;
    stageKey: SchoolRecord["stageKey"];
    stageLabel: string;
    financeType: string | null;
    addressZh: string | null;
  },
): Promise<SchoolEventRecord[]> {
  const supabase = getEventsSupabaseClient();
  if (!supabase || !schoolId) return [];

  try {
    const today = getTodayHkIsoDate();
    const { data, error } = await supabase
      .from("school_events")
      .select(
        "id,school_id,school_name_raw,title,event_type,event_date,event_time,registration_deadline,registration_url,source_url,summary",
      )
      .eq("school_id", schoolId)
      .gte("event_date", today)
      .order("event_date", { ascending: true })
      .limit(12);

    if (error || !data) {
      return [];
    }

    return data
      .map((row) => {
        const mapped = mapEventRow(row);
        if (!mapped) return null;
        if (schoolFallback) {
          return {
            ...mapped,
            schoolNameZh: schoolFallback.nameZh,
            schoolNameEn: schoolFallback.nameEn,
            district: schoolFallback.district,
            schoolNet: schoolFallback.schoolNet,
            stageKey: schoolFallback.stageKey,
            stageLabel: schoolFallback.stageLabel,
            financeType: schoolFallback.financeType,
            addressZh: schoolFallback.addressZh,
          };
        }
        return mapped;
      })
      .filter((item): item is SchoolEventRecord => item !== null);
  } catch (err) {
    console.error("[school-events] getUpcomingEventsForSchool failed", err);
    return [];
  }
}

async function fetchAllUpcomingEventsUncached(): Promise<SchoolEventRecord[]> {
  const supabase = getEventsSupabaseClient();
  if (!supabase) return [];

  try {
    const today = getTodayHkIsoDate();
    const { data, error } = await supabase
      .from("school_events")
      .select(
        "id,school_id,school_name_raw,title,event_type,event_date,event_time,registration_deadline,registration_url,source_url,summary,schools(school_id,name_zh,name_en,category,finance_type,district,school_net,address_zh,metadata)",
      )
      .gte("event_date", today)
      .order("event_date", { ascending: true })
      .order("created_at", { ascending: false })
      .limit(300);

    if (error || !data) {
      console.error("[school-events] fetchAllUpcomingEvents failed", {
        code: error?.code,
        message: error?.message,
      });
      return [];
    }

    return data
      .map((row) => mapEventRow(row))
      .filter((item): item is SchoolEventRecord => item !== null);
  } catch (err) {
    console.error("[school-events] Unexpected fetchAllUpcomingEvents error", err);
    return [];
  }
}

const getCachedAllUpcomingEvents = unstable_cache(
  fetchAllUpcomingEventsUncached,
  ["hk-upcoming-school-events-v1"],
  { revalidate: 300 },
);

export async function getAllUpcomingSchoolEvents(): Promise<
  SchoolEventRecord[]
> {
  try {
    return await getCachedAllUpcomingEvents();
  } catch {
    return fetchAllUpcomingEventsUncached();
  }
}

async function fetchUpcomingEventSchoolIdsUncached(): Promise<string[]> {
  const supabase = getEventsSupabaseClient();
  if (!supabase) return [];

  try {
    const today = getTodayHkIsoDate();
    const { data, error } = await supabase
      .from("school_events")
      .select("school_id")
      .not("school_id", "is", null)
      .gte("event_date", today)
      .limit(500);

    if (error || !data) return [];

    const unique = new Set<string>();
    for (const row of data) {
      const id = cleanStr(asRecord(row)?.school_id);
      if (id) unique.add(id);
    }
    return Array.from(unique);
  } catch {
    return [];
  }
}

const getCachedUpcomingEventSchoolIds = unstable_cache(
  fetchUpcomingEventSchoolIdsUncached,
  ["hk-upcoming-event-school-ids-v1"],
  { revalidate: 300 },
);

export async function getUpcomingEventSchoolIdSet(): Promise<Set<string>> {
  try {
    const ids = await getCachedUpcomingEventSchoolIds();
    return new Set(ids);
  } catch {
    const ids = await fetchUpcomingEventSchoolIdsUncached();
    return new Set(ids);
  }
}
