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

export function getAcademicYearStartIso(
  todayIso = getTodayHkIsoDate(),
): string {
  const [y, m] = todayIso.split("-").map((n) => Number.parseInt(n, 10));
  const startYear = m >= 9 ? y : y - 1;
  return `${startYear}-09-01`;
}

export async function getAcademicYearEventsForSchool(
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
): Promise<{ upcoming: SchoolEventRecord[]; past: SchoolEventRecord[] }> {
  const supabase = getEventsSupabaseClient();
  if (!supabase || !schoolId) return { upcoming: [], past: [] };

  try {
    const today = getTodayHkIsoDate();
    const academicStart = getAcademicYearStartIso(today);
    const { data, error } = await supabase
      .from("school_events")
      .select(
        "id,school_id,school_name_raw,title,event_type,event_date,event_time,registration_deadline,registration_url,source_url,summary",
      )
      .eq("school_id", schoolId)
      .gte("event_date", academicStart)
      .order("event_date", { ascending: true })
      .limit(24);

    if (error || !data) {
      return { upcoming: [], past: [] };
    }

    const mapped = data
      .map((row) => {
        const item = mapEventRow(row);
        if (!item) return null;
        if (schoolFallback) {
          return {
            ...item,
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
        return item;
      })
      .filter((item): item is SchoolEventRecord => item !== null);

    const upcoming = mapped.filter((e) => e.eventDate && e.eventDate >= today);
    const past = mapped
      .filter((e) => e.eventDate && e.eventDate < today)
      .reverse();

    return { upcoming, past };
  } catch (err) {
    console.error("[school-events] getAcademicYearEventsForSchool failed", err);
    return { upcoming: [], past: [] };
  }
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
  const { upcoming } = await getAcademicYearEventsForSchool(
    schoolId,
    schoolFallback,
  );
  return upcoming;
}

async function fetchAcademicYearEventsUncached(): Promise<{
  upcoming: SchoolEventRecord[];
  past: SchoolEventRecord[];
}> {
  const supabase = getEventsSupabaseClient();
  if (!supabase) return { upcoming: [], past: [] };

  try {
    const today = getTodayHkIsoDate();
    const academicStart = getAcademicYearStartIso(today);
    const { data, error } = await supabase
      .from("school_events")
      .select(
        "id,school_id,school_name_raw,title,event_type,event_date,event_time,registration_deadline,registration_url,source_url,summary,schools(school_id,name_zh,name_en,category,finance_type,district,school_net,address_zh,metadata)",
      )
      .gte("event_date", academicStart)
      .order("event_date", { ascending: true })
      .order("created_at", { ascending: false })
      .limit(500);

    if (error || !data) {
      console.error("[school-events] fetchAcademicYearEvents failed", {
        code: error?.code,
        message: error?.message,
      });
      return { upcoming: [], past: [] };
    }

    const mapped = data
      .map((row) => mapEventRow(row))
      .filter((item): item is SchoolEventRecord => item !== null);

    const upcoming = mapped.filter((e) => e.eventDate && e.eventDate >= today);
    const past = mapped
      .filter((e) => e.eventDate && e.eventDate < today)
      .reverse();

    return { upcoming, past };
  } catch (err) {
    console.error("[school-events] Unexpected fetchAcademicYearEvents error", err);
    return { upcoming: [], past: [] };
  }
}

const getCachedAcademicYearEvents = unstable_cache(
  fetchAcademicYearEventsUncached,
  ["hk-academic-year-school-events-v1"],
  { revalidate: 300 },
);

export async function getAllAcademicYearSchoolEvents(): Promise<{
  upcoming: SchoolEventRecord[];
  past: SchoolEventRecord[];
}> {
  try {
    return await getCachedAcademicYearEvents();
  } catch {
    return fetchAcademicYearEventsUncached();
  }
}

export async function getAllUpcomingSchoolEvents(): Promise<
  SchoolEventRecord[]
> {
  const { upcoming } = await getAllAcademicYearSchoolEvents();
  return upcoming;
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

async function fetchUpcomingSchoolEventsCountUncached(): Promise<number> {
  const supabase = getEventsSupabaseClient();
  if (!supabase) return 0;

  try {
    const today = getTodayHkIsoDate();
    const { count, error } = await supabase
      .from("school_events")
      .select("id", { count: "exact", head: true })
      .gte("event_date", today);

    if (error || typeof count !== "number") return 0;
    return count;
  } catch {
    return 0;
  }
}

const getCachedUpcomingSchoolEventsCount = unstable_cache(
  fetchUpcomingSchoolEventsCountUncached,
  ["hk-upcoming-school-events-count-v1"],
  { revalidate: 300 },
);

export async function getUpcomingSchoolEventsCount(): Promise<number> {
  try {
    return await getCachedUpcomingSchoolEventsCount();
  } catch {
    return fetchUpcomingSchoolEventsCountUncached();
  }
}

export type SchoolEventPreviewItem = {
  id: string;
  school_id: string | null;
  school_name: string;
  district: string | null;
  title: string;
  event_type: SchoolEventType;
  event_date: string;
  event_time: string | null;
};

async function fetchUpcomingSchoolEventsPreviewUncached(): Promise<
  SchoolEventPreviewItem[]
> {
  const supabase = getEventsSupabaseClient();
  if (!supabase) return [];

  try {
    const today = getTodayHkIsoDate();
    const { data, error } = await supabase
      .from("school_events")
      .select(
        "id,school_id,school_name_raw,title,event_type,event_date,event_time,schools(name_zh,district)",
      )
      .gte("event_date", today)
      .order("event_date", { ascending: true })
      .order("created_at", { ascending: false })
      .limit(12);

    if (error || !data) {
      return [];
    }

    const items: SchoolEventPreviewItem[] = [];
    for (const raw of data) {
      const row = asRecord(raw);
      if (!row) continue;

      const id = cleanStr(row.id);
      const title = cleanStr(row.title);
      const schoolNameRaw = cleanStr(row.school_name_raw);
      const eventDate = cleanStr(row.event_date);
      if (!id || !title || !schoolNameRaw || !eventDate) continue;

      const schoolMeta = asRecord(row.schools);
      const rawType = cleanStr(row.event_type) as SchoolEventType | null;
      const eventType: SchoolEventType =
        rawType && VALID_TYPES.has(rawType) ? rawType : "other";

      items.push({
        id,
        school_id: cleanStr(row.school_id),
        school_name: cleanStr(schoolMeta?.name_zh) ?? schoolNameRaw,
        district: cleanStr(schoolMeta?.district),
        title,
        event_type: eventType,
        event_date: eventDate,
        event_time: cleanStr(row.event_time),
      });
    }

    return items;
  } catch (err) {
    console.error("[school-events] getUpcomingSchoolEventsPreview failed", err);
    return [];
  }
}

const getCachedUpcomingSchoolEventsPreview = unstable_cache(
  fetchUpcomingSchoolEventsPreviewUncached,
  ["hk-upcoming-school-events-preview-v1"],
  { revalidate: 900 },
);

export async function getUpcomingSchoolEventsPreview(
  limit = 6,
): Promise<SchoolEventPreviewItem[]> {
  const safeLimit = Math.max(1, Math.min(limit, 12));
  try {
    const all = await getCachedUpcomingSchoolEventsPreview();
    return all.slice(0, safeLimit);
  } catch {
    const all = await fetchUpcomingSchoolEventsPreviewUncached();
    return all.slice(0, safeLimit);
  }
}


