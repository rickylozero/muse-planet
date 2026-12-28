import "server-only";

import { unstable_cache } from "next/cache";
import { createClient } from "@supabase/supabase-js";
import type { ContentCardItem } from "@/lib/content";
import {
  createSupabaseAdminClient,
  isSupabaseAdminConfigured,
} from "@/lib/supabase/admin";
import {
  ALL_HK_DISTRICTS,
  getSchoolNetAreaLabel,
  HK_DISTRICT_GROUPS,
  normalizeQuickTagParam,
  normalizeStageParam,
  POPULAR_SCHOOL_NET_CODES,
  SCHOOL_FINANCE_TYPES,
  type FinanceBreakdownItem,
  type RegionDistrictStats,
  type SchoolAnalyticsData,
  type SchoolCoordinates,
  type SchoolNetOption,
  type SchoolProfileData,
  type SchoolQuickTagKey,
  type SchoolRecord,
  type SchoolStageKey,
  type SchoolSuggestionItem,
} from "@/lib/school-constants";

type JsonRecord = Record<string, unknown>;

export type SchoolSearchParams = {
  q?: string;
  category?: string;
  district?: string;
  financeType?: string;
  schoolNet?: string;
  tag?: string;
  page?: number;
  pageSize?: number;
};

export type SchoolSearchResult = {
  schools: SchoolRecord[];
  totalCount: number;
  page: number;
  pageSize: number;
  totalPages: number;
  unavailable: boolean;
};

export type SchoolDirectoryStats = {
  total: number;
  kindergarten: number;
  primary: number;
  secondary: number;
  special: number;
  international: number;
  unavailable: boolean;
};

// Lightweight column lists — explicitly exclude `profile_data` JSONB for sub-second list/analytics queries.
const SCHOOL_LIST_COLUMNS =
  "school_id,edb_reg_no,name_zh,name_en,category,finance_type,district,school_net,address_zh,address_en,phone,website,religion,gender,moi,banding,admission_status,app_end_date,tuition_fee,progression_primary,progression_secondary,metadata,aliases,last_updated";

const SCHOOL_ANALYTICS_COLUMNS =
  "school_id,name_zh,address_zh,category,finance_type,district,school_net,moi,metadata";

const SCHOOL_SUGGEST_COLUMNS =
  "school_id,name_zh,name_en,category,district,school_net,address_zh,metadata,aliases";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const CJK_ONLY_REGEX = /^[\u3400-\u9fff\uf900-\ufaff]{2,6}$/;

const SESSION_ORDER: Record<string, number> = {
  上午: 1,
  下午: 2,
  全日: 3,
  夜校: 4,
};

const INVALID_PLACEHOLDERS = new Set([
  "",
  "0",
  "-",
  "--",
  "—",
  "–",
  "n.a.",
  "n.a",
  "n/a",
  "na",
  "none",
  "null",
  "undefined",
  "nil",
  "tba",
  "tbd",
  "不詳",
]);

const OPTIONAL_ONLY_PLACEHOLDERS = new Set([
  ...INVALID_PLACEHOLDERS,
  "不適用",
  "無",
  "沒有",
  "沒有宗教",
  "not applicable",
]);

function asRecord(value: unknown): JsonRecord | null {
  return value !== null && typeof value === "object" && !Array.isArray(value)
    ? (value as JsonRecord)
    : null;
}

function cleanText(
  value: unknown,
  options?: { hideNotApplicable?: boolean },
): string | null {
  if (value === null || value === undefined) return null;
  const raw = typeof value === "string" ? value : String(value);
  const trimmed = raw.replace(/\s+/g, " ").trim();
  if (!trimmed) return null;
  const normalized = trimmed.toLowerCase();
  const blocklist = options?.hideNotApplicable
    ? OPTIONAL_ONLY_PLACEHOLDERS
    : INVALID_PLACEHOLDERS;
  if (blocklist.has(normalized)) return null;
  return trimmed;
}

function cleanReligion(value: unknown): string | null {
  const cleaned = cleanText(value, { hideNotApplicable: true });
  if (!cleaned) return null;
  if (cleaned.toUpperCase() === "PROTESTANTISM / CHRISTIANITY") {
    return "基督教";
  }
  return cleaned;
}

function cleanPhone(value: unknown): string | null {
  const cleaned = cleanText(value, { hideNotApplicable: true });
  if (!cleaned) return null;
  const digits = cleaned.replace(/[^\d]/g, "");
  if (digits.length < 7) return null;
  return cleaned;
}

function cleanWebsite(value: unknown): string | null {
  const cleaned = cleanText(value, { hideNotApplicable: true });
  if (!cleaned) return null;
  const candidate = /^https?:\/\//i.test(cleaned)
    ? cleaned
    : cleaned.includes(".") && !cleaned.includes(" ")
      ? `https://${cleaned}`
      : null;
  if (!candidate) return null;
  try {
    const parsed = new URL(candidate);
    if (
      (parsed.protocol !== "http:" && parsed.protocol !== "https:") ||
      parsed.username ||
      parsed.password ||
      !parsed.hostname.includes(".")
    ) {
      return null;
    }
    return parsed.toString();
  } catch {
    return null;
  }
}

function cleanCoordinates(value: unknown): SchoolCoordinates | null {
  let obj: JsonRecord | null = asRecord(value);
  if (!obj && typeof value === "string") {
    try {
      obj = asRecord(JSON.parse(value));
    } catch {
      return null;
    }
  }
  if (!obj) return null;

  const lat = Number(obj.lat ?? obj.latitude);
  const lng = Number(obj.lng ?? obj.lon ?? obj.longitude);

  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  if (lat === 0 && lng === 0) return null;
  if (lat < -90 || lat > 90 || lng < -180 || lng > 180) return null;

  return { lat, lng };
}

function cleanListField(value: unknown): string[] {
  if (value === null || value === undefined) return [];

  if (Array.isArray(value)) {
    return value
      .map((item) => cleanText(item, { hideNotApplicable: true }))
      .filter((item): item is string => item !== null);
  }

  if (typeof value === "string") {
    const trimmed = value.trim();
    if (!trimmed) return [];

    if (trimmed.startsWith("[") && trimmed.endsWith("]")) {
      try {
        const parsed = JSON.parse(trimmed);
        if (Array.isArray(parsed)) {
          return cleanListField(parsed);
        }
      } catch {
        // Fall through to delimiter split.
      }
    }

    const parts = trimmed
      .split(/[\n\r、;；|]+/)
      .map((part) => cleanText(part, { hideNotApplicable: true }))
      .filter((item): item is string => item !== null);

    return Array.from(new Set(parts));
  }

  return [];
}

const TUITION_HEADER_ARTIFACTS = new Set([
  "堂費($)",
  "學費($)",
  "堂費 ($)",
  "學費 ($)",
  "年費($)",
  "$",
]);

function cleanTuitionFee(value: unknown): string | null {
  const cleaned = cleanText(value, { hideNotApplicable: true });
  if (!cleaned) return null;
  if (TUITION_HEADER_ARTIFACTS.has(cleaned.replace(/\s+/g, ""))) return null;
  if (/^(?:堂費|學費)\s*[（(]?\s*\$?\s*[)）]?$/.test(cleaned)) return null;

  // Format EDB KGP CSV numeric fees like "全日：32724" or "半日：118228" cleanly.
  return cleaned.replace(
    /(半日|全日)[：:]\s*(\d{3,7})(?!\d)/g,
    (_, period: string, amount: string) => {
      const formatted = Number.parseInt(amount, 10).toLocaleString("en-US");
      return `${period}：HK$${formatted}／年`;
    },
  );
}

function extractUrlFromText(value: unknown): string | null {
  const cleaned = cleanText(value, { hideNotApplicable: true });
  if (!cleaned) return null;
  const match = cleaned.match(/https?:\/\/[^\s"'<>]+/i);
  if (match) {
    return cleanWebsite(match[0]);
  }
  return cleanWebsite(cleaned);
}

function cleanProfileData(value: unknown): SchoolProfileData | null {
  const obj = asRecord(value);
  if (!obj) return null;

  const linkedRaw = asRecord(obj.linked_schools);
  const throughTrain = cleanListField(linkedRaw?.through_train);
  const direct = cleanListField(linkedRaw?.direct);
  const nominated = cleanListField(linkedRaw?.nominated);

  const profile: SchoolProfileData = {
    source: cleanText(obj.source) ?? undefined,
    source_year: cleanText(obj.source_year) ?? undefined,
    source_url: cleanWebsite(obj.source_url) ?? undefined,
    founded_year:
      cleanText(obj.founded_year, { hideNotApplicable: true }) ?? undefined,
    sponsoring_body:
      cleanText(obj.sponsoring_body, { hideNotApplicable: true }) ?? undefined,
    motto: cleanText(obj.motto, { hideNotApplicable: true }) ?? undefined,
    principal_name:
      cleanText(obj.principal_name, { hideNotApplicable: true }) ?? undefined,
    supervisor_name:
      cleanText(obj.supervisor_name, { hideNotApplicable: true }) ?? undefined,
    tuition_fee: cleanTuitionFee(obj.tuition_fee) ?? undefined,
    moi: cleanText(obj.moi, { hideNotApplicable: true }) ?? undefined,
    language_policy:
      cleanText(obj.language_policy, { hideNotApplicable: true }) ?? undefined,
    area: cleanText(obj.area, { hideNotApplicable: true }) ?? undefined,
    class_structure:
      cleanText(obj.class_structure, { hideNotApplicable: true }) ?? undefined,
    total_classes:
      cleanText(obj.total_classes, { hideNotApplicable: true }) ?? undefined,
    teacher_count:
      cleanText(obj.teacher_count, { hideNotApplicable: true }) ?? undefined,
    teacher_ratio:
      cleanText(obj.teacher_ratio, { hideNotApplicable: true }) ?? undefined,
    teacher_qualifications:
      cleanText(obj.teacher_qualifications, { hideNotApplicable: true }) ??
      undefined,
    classrooms:
      cleanText(obj.classrooms, { hideNotApplicable: true }) ?? undefined,
    capacity: cleanText(obj.capacity, { hideNotApplicable: true }) ?? undefined,
    facilities: cleanListField(obj.facilities),
    special_rooms:
      cleanText(obj.special_rooms, { hideNotApplicable: true }) ?? undefined,
    other_facilities:
      cleanText(obj.other_facilities, { hideNotApplicable: true }) ?? undefined,
    linked_schools:
      throughTrain.length || direct.length || nominated.length
        ? {
            through_train: throughTrain.length ? throughTrain : undefined,
            direct: direct.length ? direct : undefined,
            nominated: nominated.length ? nominated : undefined,
          }
        : undefined,
    kg_type: cleanText(obj.kg_type, { hideNotApplicable: true }) ?? undefined,
    join_kg_scheme:
      cleanText(obj.join_kg_scheme, { hideNotApplicable: true }) ?? undefined,
    curriculum_type:
      cleanText(obj.curriculum_type, { hideNotApplicable: true }) ?? undefined,
    summary: cleanText(obj.summary, { hideNotApplicable: true }) ?? undefined,
    school_ethos:
      cleanText(obj.school_ethos, { hideNotApplicable: true }) ?? undefined,
    curriculum_plan:
      cleanText(obj.curriculum_plan, { hideNotApplicable: true }) ?? undefined,
    activities:
      cleanText(obj.activities, { hideNotApplicable: true }) ?? undefined,
    school_hours:
      cleanText(obj.school_hours, { hideNotApplicable: true }) ?? undefined,
    assessment_info:
      cleanText(obj.assessment_info, { hideNotApplicable: true }) ?? undefined,
    admission_info:
      cleanText(obj.admission_info, { hideNotApplicable: true }) ?? undefined,
    transport: cleanText(obj.transport, { hideNotApplicable: true }) ?? undefined,
    qr_report_url: extractUrlFromText(obj.qr_report_url) ?? undefined,
  };

  const hasContent = Object.entries(profile).some(([key, val]) => {
    if (key === "source" || key === "source_year" || key === "source_url") {
      return false;
    }
    if (Array.isArray(val)) return val.length > 0;
    return Boolean(val);
  });

  return hasContent ? profile : null;
}

function isKindergartenCategory(category: string | null): boolean {
  return category === "幼稚園" || category === "幼稚園暨幼兒中心";
}

function isSpecialSchool(
  category: string | null,
  fullCategory: string | null,
): boolean {
  const combined = `${category ?? ""} ${fullCategory ?? ""}`;
  return combined.includes("特殊");
}

function stripSpecialDeptSuffixZh(name: string): string {
  return name.replace(/\s*[（(](?:小學部|中學部)[)）]\s*$/u, "").trim();
}

function stripSpecialDeptSuffixEn(name: string | null): string | null {
  if (!name) return null;
  return name
    .replace(
      /\s*[（(](?:PRIMARY|SECONDARY)(?:\s+(?:SECTION|DEPT|DEPARTMENT))?[)）]\s*$/i,
      "",
    )
    .trim();
}

function deriveSpecialGradeSpan(categories: Iterable<string | null>): string {
  let hasPrimary = false;
  let hasSecondary = false;
  for (const cat of categories) {
    if (cat === "小學") hasPrimary = true;
    if (cat === "中學") hasSecondary = true;
  }
  if (hasPrimary && hasSecondary) return "小一至中六";
  if (hasPrimary) return "小一至小六";
  if (hasSecondary) return "中一至中六";
  return "小一至中六";
}

function normalizeMergePart(value: string | null): string {
  if (!value) return "";
  return value
    .replace(/（/g, "(")
    .replace(/）/g, ")")
    .replace(/\s+/g, "")
    .trim()
    .toLowerCase();
}

function getDedupeKey(
  schoolId: string,
  category: string | null,
  fullCategory: string | null,
  nameZh: string,
  addressZh: string | null,
): string {
  // Rule 1: merge kindergartens sharing the same name and address.
  if (isKindergartenCategory(category)) {
    const nameKey = normalizeMergePart(nameZh);
    const addrKey = normalizeMergePart(addressZh);
    if (nameKey && addrKey) {
      return `kg::${nameKey}::${addrKey}`;
    }
  }
  // Rule 2: merge special schools sharing the same base name (without 小學部/中學部) and address.
  if (isSpecialSchool(category, fullCategory)) {
    const baseName = stripSpecialDeptSuffixZh(nameZh);
    const nameKey = normalizeMergePart(baseName);
    const addrKey = normalizeMergePart(addressZh);
    if (nameKey && addrKey) {
      return `sp::${nameKey}::${addrKey}`;
    }
  }
  return `id::${schoolId}`;
}

function sortSessions(sessions: string[]): string[] {
  return Array.from(new Set(sessions)).sort(
    (a, b) => (SESSION_ORDER[a] ?? 99) - (SESSION_ORDER[b] ?? 99),
  );
}

function deriveStage(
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
    return {
      stageKey: "kindergarten",
      stageLabel:
        category === "幼稚園暨幼兒中心" ? "幼稚園暨幼兒中心" : "幼稚園",
    };
  }
  if (category === "小學" || combined.includes("小學")) {
    return { stageKey: "primary", stageLabel: "小學" };
  }
  if (category === "中學" || combined.includes("中學")) {
    return { stageKey: "secondary", stageLabel: "中學" };
  }
  return { stageKey: "other", stageLabel: category ?? "學校" };
}

function normalizeSchoolRow(raw: unknown): SchoolRecord | null {
  const row = asRecord(raw);
  if (!row) return null;

  const schoolId = cleanText(row.school_id ?? row.id);
  const rawNameZh = cleanText(row.name_zh);
  const rawNameEn = cleanText(row.name_en);

  if (!schoolId || (!rawNameZh && !rawNameEn)) {
    return null;
  }

  const metadata = asRecord(row.metadata);
  const category = cleanText(row.category);
  const fullCategory = cleanText(metadata?.full_category);
  const financeType = cleanText(row.finance_type);
  const { stageKey, stageLabel } = deriveStage(
    category,
    fullCategory,
    financeType,
  );
  const isSpecial = stageKey === "special";
  const displayNameZh = rawNameZh
    ? isSpecial
      ? stripSpecialDeptSuffixZh(rawNameZh)
      : rawNameZh
    : (rawNameEn ?? "未命名學校");
  const displayNameEn = rawNameZh
    ? isSpecial
      ? stripSpecialDeptSuffixEn(rawNameEn)
      : rawNameEn
    : null;
  const session = cleanText(metadata?.session, { hideNotApplicable: true });
  const profileData = cleanProfileData(row.profile_data);

  return {
    id: schoolId,
    schoolId,
    edbRegNo: cleanText(row.edb_reg_no),
    nameZh: displayNameZh,
    nameEn: displayNameEn,
    category,
    fullCategory,
    stageKey,
    stageLabel,
    gradeSpan: isSpecial ? deriveSpecialGradeSpan([category]) : null,
    aliases: cleanListField(row.aliases),
    financeType,
    district: cleanText(row.district),
    schoolNet: cleanText(row.school_net ?? metadata?.school_net, {
      hideNotApplicable: true,
    }),
    addressZh: cleanText(row.address_zh),
    addressEn: cleanText(row.address_en),
    coordinates: cleanCoordinates(row.coordinates),
    phone: cleanPhone(row.phone),
    website: cleanWebsite(row.website),
    religion: cleanReligion(row.religion),
    gender: cleanText(row.gender, { hideNotApplicable: true }),
    session,
    sessions: session ? [session] : [],
    principalName:
      cleanText(row.principal_name ?? metadata?.principal_name, {
        hideNotApplicable: true,
      }) ??
      profileData?.principal_name ??
      null,
    moi:
      cleanText(row.moi ?? metadata?.moi, { hideNotApplicable: true }) ??
      profileData?.moi ??
      null,
    banding: cleanText(row.banding ?? metadata?.banding, {
      hideNotApplicable: true,
    }),
    admissionStatus: cleanText(
      row.admission_status ?? metadata?.admission_status,
      {
        hideNotApplicable: true,
      },
    ),
    appEndDate: cleanText(row.app_end_date ?? metadata?.app_end_date, {
      hideNotApplicable: true,
    }),
    tuitionFee:
      cleanTuitionFee(row.tuition_fee ?? metadata?.tuition_fee) ??
      profileData?.tuition_fee ??
      null,
    progressionPrimary: cleanListField(
      row.progression_primary ?? metadata?.progression_primary,
    ),
    progressionSecondary: cleanListField(
      row.progression_secondary ?? metadata?.progression_secondary,
    ),
    progressionUni: cleanListField(
      row.progression_uni ?? metadata?.progression_uni,
    ),
    profileData,
    profileUpdatedAt: cleanText(row.profile_updated_at),
    lastUpdated: cleanText(row.last_updated),
  };
}

function mergeSchoolRecords(records: SchoolRecord[]): SchoolRecord[] {
  const map = new Map<
    string,
    { record: SchoolRecord; categories: Set<string | null> }
  >();

  for (const record of records) {
    const key = getDedupeKey(
      record.schoolId,
      record.category,
      record.fullCategory,
      record.nameZh,
      record.addressZh,
    );
    const existingEntry = map.get(key);
    if (!existingEntry) {
      map.set(key, {
        record: {
          ...record,
          sessions: sortSessions(record.sessions),
        },
        categories: new Set([record.category]),
      });
      continue;
    }

    const existing = existingEntry.record;
    existingEntry.categories.add(record.category);

    const mergedSessions = sortSessions([
      ...existing.sessions,
      ...record.sessions,
    ]);
    const mergedAliases = Array.from(
      new Set([...existing.aliases, ...record.aliases]),
    );
    const preferIncomingAsCanonical =
      (existing.session !== "全日" && record.session === "全日") ||
      (existing.stageKey === "special" &&
        existing.category !== "小學" &&
        record.category === "小學");
    const primary = preferIncomingAsCanonical ? record : existing;
    const secondary = preferIncomingAsCanonical ? existing : record;

    existingEntry.record = {
      ...primary,
      nameEn: primary.nameEn ?? secondary.nameEn,
      phone: primary.phone ?? secondary.phone,
      website: primary.website ?? secondary.website,
      coordinates: primary.coordinates ?? secondary.coordinates,
      religion: primary.religion ?? secondary.religion,
      gender: primary.gender ?? secondary.gender,
      principalName: primary.principalName ?? secondary.principalName,
      tuitionFee: primary.tuitionFee ?? secondary.tuitionFee,
      appEndDate: primary.appEndDate ?? secondary.appEndDate,
      profileData: primary.profileData ?? secondary.profileData,
      profileUpdatedAt: primary.profileUpdatedAt ?? secondary.profileUpdatedAt,
      aliases: mergedAliases,
      sessions: mergedSessions,
      session: mergedSessions.length > 0 ? mergedSessions.join("／") : null,
      gradeSpan:
        primary.stageKey === "special"
          ? deriveSpecialGradeSpan(existingEntry.categories)
          : primary.gradeSpan,
    };
  }

  return Array.from(map.values()).map((entry) => entry.record);
}

function getSchoolsSupabaseClient() {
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

function sanitizePostgrestKeyword(raw: string): string {
  return raw
    .replace(/[,()*%\\]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 80);
}

function buildChineseSubsequencePattern(keyword: string): string | null {
  const compact = keyword.replace(/\s+/g, "");
  if (!CJK_ONLY_REGEX.test(compact)) return null;
  return `%${Array.from(compact).join("%")}%`;
}

function matchesSubsequence(target: string, query: string): boolean {
  let qi = 0;
  for (let ti = 0; ti < target.length && qi < query.length; ti += 1) {
    if (target[ti] === query[qi]) qi += 1;
  }
  return qi === query.length;
}

function findMatchedAlias(
  aliases: string[],
  keywordLower: string,
): string | null {
  if (!keywordLower || aliases.length === 0) return null;
  const exact = aliases.find((a) => a.toLowerCase() === keywordLower);
  if (exact) return exact;
  const partial = aliases.find((a) => a.toLowerCase().includes(keywordLower));
  return partial ?? null;
}

function scoreKeywordRelevance(school: SchoolRecord, keyword: string): number {
  const qLower = keyword.toLowerCase();
  const qCompact = qLower.replace(/\s+/g, "");
  const nameZhLower = school.nameZh.toLowerCase();
  const nameEnLower = (school.nameEn ?? "").toLowerCase();

  if (school.aliases.some((a) => a.toLowerCase() === qLower)) return 100;
  if (school.aliases.some((a) => a.toLowerCase().startsWith(qLower))) return 92;
  if (school.aliases.some((a) => a.toLowerCase().includes(qLower))) return 85;
  if (nameZhLower === qLower || nameEnLower === qLower) return 82;
  if (nameZhLower.startsWith(qLower) || nameEnLower.startsWith(qLower)) {
    return 76;
  }
  if (nameZhLower.includes(qLower) || nameEnLower.includes(qLower)) return 68;
  if (CJK_ONLY_REGEX.test(qCompact) && matchesSubsequence(nameZhLower, qCompact)) {
    return 56;
  }
  if (school.schoolNet === normalizeSchoolNetParam(keyword)) return 50;
  return 30;
}

export function normalizeSchoolNetParam(raw?: string | null): string {
  if (!raw) return "";
  const cleaned = raw.replace(/校網|網/g, "").trim();
  if (/^\d{2,3}$/.test(cleaned)) {
    return cleaned;
  }
  return "";
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function applyStageFilter(query: any, stage: SchoolStageKey) {
  switch (stage) {
    case "kindergarten":
      return query.in("category", ["幼稚園", "幼稚園暨幼兒中心"]);
    case "primary":
      return query
        .eq("category", "小學")
        .not("metadata->>full_category", "ilike", "%特殊%");
    case "secondary":
      return query
        .eq("category", "中學")
        .not("metadata->>full_category", "ilike", "%特殊%");
    case "special":
      return query.or(
        "category.ilike.%特殊%,metadata->>full_category.ilike.%特殊%",
      );
    case "international":
      return query.or(
        "category.ilike.%國際%,metadata->>full_category.ilike.%國際%,finance_type.eq.英基學校協會",
      );
    case "all":
    default:
      return query;
  }
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function applyQuickTagFilter(query: any, tag: SchoolQuickTagKey) {
  switch (tag) {
    case "through-train":
      return query.eq("metadata->>through_train", "true");
    case "dss":
      return query.eq("finance_type", "直接資助計劃");
    case "emi":
      return query.eq("category", "中學").ilike("moi", "%英文%");
    case "free-kg":
      return query
        .in("category", ["幼稚園", "幼稚園暨幼兒中心"])
        .eq("metadata->>join_kg_scheme", "有參加");
    default:
      return query;
  }
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function applyKeywordFilter(query: any, keyword: string) {
  const pattern = `%${keyword}%`;
  const keywordNet = normalizeSchoolNetParam(keyword);
  const subseqPattern = buildChineseSubsequencePattern(keyword);

  const clauses = [
    `name_zh.ilike.${pattern}`,
    `name_en.ilike.${pattern}`,
    `aliases_text.ilike.${pattern}`,
    `address_zh.ilike.${pattern}`,
    `address_en.ilike.${pattern}`,
    `edb_reg_no.ilike.${pattern}`,
    `school_net.ilike.${pattern}`,
  ];
  if (subseqPattern) {
    clauses.push(`name_zh.ilike.${subseqPattern}`);
  }
  if (keywordNet && keywordNet !== keyword) {
    clauses.push(`school_net.eq.${keywordNet}`);
  }
  return query.or(clauses.join(","));
}

async function fetchAllPaginatedRows(
  buildQuery: (
    from: number,
    to: number,
  ) => PromiseLike<{
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    data: any[] | null;
    error: { code?: string; message?: string } | null;
  }>,
  chunkSize = 1000,
  maxRows = 5000,
): Promise<{ rows: unknown[]; failed: boolean }> {
  const allRows: unknown[] = [];

  for (let offset = 0; offset < maxRows; offset += chunkSize) {
    const { data, error } = await buildQuery(offset, offset + chunkSize - 1);
    if (error) {
      console.error("[schools] Paginated fetch failed", {
        code: error.code,
        message: error.message,
        offset,
      });
      return { rows: [], failed: true };
    }
    const batch = data ?? [];
    allRows.push(...batch);
    if (batch.length < chunkSize) {
      break;
    }
  }

  return { rows: allRows, failed: false };
}

export async function searchSchools(
  params: SchoolSearchParams = {},
): Promise<SchoolSearchResult> {
  const pageSize = Math.min(Math.max(Number(params.pageSize) || 24, 1), 48);
  const page = Math.max(Math.floor(Number(params.page) || 1), 1);

  const empty: SchoolSearchResult = {
    schools: [],
    totalCount: 0,
    page,
    pageSize,
    totalPages: 0,
    unavailable: false,
  };

  const supabase = getSchoolsSupabaseClient();
  if (!supabase) {
    return { ...empty, unavailable: true };
  }

  try {
    const rawStage = normalizeStageParam(params.category);
    const tag = normalizeQuickTagParam(params.tag);
    const schoolNet =
      rawStage === "primary" || rawStage === "all"
        ? normalizeSchoolNetParam(params.schoolNet)
        : "";
    const stage: SchoolStageKey =
      schoolNet && rawStage === "all" ? "primary" : rawStage;
    const district =
      params.district && ALL_HK_DISTRICTS.includes(params.district.trim())
        ? params.district.trim()
        : null;
    const financeType =
      params.financeType &&
      SCHOOL_FINANCE_TYPES.includes(params.financeType.trim())
        ? params.financeType.trim()
        : null;
    const keyword = params.q ? sanitizePostgrestKeyword(params.q) : "";

    const buildFilteredQuery = (from: number, to: number) => {
      let query = supabase
        .from("schools")
        .select(SCHOOL_LIST_COLUMNS)
        .eq("is_active", true)
        .neq("edb_reg_no", "0");

      query = applyStageFilter(query, stage);
      if (tag) query = applyQuickTagFilter(query, tag);
      if (district) query = query.eq("district", district);
      if (financeType) query = query.eq("finance_type", financeType);
      if (schoolNet) query = query.eq("school_net", schoolNet);
      if (keyword) query = applyKeywordFilter(query, keyword);

      return query
        .order("name_zh", { ascending: true, nullsFirst: false })
        .order("school_id", { ascending: true })
        .range(from, to);
    };

    // Fast SQL-paginated path when no merging (neither KG nor special) and no keyword relevance re-ranking is needed.
    const needsMergeOrRank =
      Boolean(keyword) ||
      stage === "all" ||
      stage === "kindergarten" ||
      stage === "special" ||
      tag === "free-kg";

    if (!needsMergeOrRank) {
      const from = (page - 1) * pageSize;
      const to = from + pageSize - 1;

      let countQuery = supabase
        .from("schools")
        .select(SCHOOL_LIST_COLUMNS, { count: "exact" })
        .eq("is_active", true)
        .neq("edb_reg_no", "0");

      countQuery = applyStageFilter(countQuery, stage);
      if (tag) countQuery = applyQuickTagFilter(countQuery, tag);
      if (district) countQuery = countQuery.eq("district", district);
      if (financeType) countQuery = countQuery.eq("finance_type", financeType);
      if (schoolNet) countQuery = countQuery.eq("school_net", schoolNet);

      const { data, count, error } = await countQuery
        .order("name_zh", { ascending: true, nullsFirst: false })
        .order("school_id", { ascending: true })
        .range(from, to);

      if (error) {
        console.error("[schools] Search query failed", {
          code: error.code,
          message: error.message,
        });
        return { ...empty, unavailable: true };
      }

      const schools = (data ?? [])
        .map(normalizeSchoolRow)
        .filter((item): item is SchoolRecord => item !== null);
      const totalCount = count ?? schools.length;
      const totalPages = totalCount > 0 ? Math.ceil(totalCount / pageSize) : 0;

      return {
        schools,
        totalCount,
        page,
        pageSize,
        totalPages,
        unavailable: false,
      };
    }

    const { rows, failed } = await fetchAllPaginatedRows(buildFilteredQuery);
    if (failed) {
      return { ...empty, unavailable: true };
    }

    const normalized = rows
      .map(normalizeSchoolRow)
      .filter((item): item is SchoolRecord => item !== null);
    const merged = mergeSchoolRecords(normalized);

    if (keyword) {
      merged.sort((a, b) => {
        const diff =
          scoreKeywordRelevance(b, keyword) - scoreKeywordRelevance(a, keyword);
        if (diff !== 0) return diff;
        return a.nameZh.localeCompare(b.nameZh, "zh-Hant-HK");
      });
    }

    const totalCount = merged.length;
    const totalPages = totalCount > 0 ? Math.ceil(totalCount / pageSize) : 0;
    const safePage = totalPages > 0 ? Math.min(page, totalPages) : 1;
    const start = (safePage - 1) * pageSize;

    return {
      schools: merged.slice(start, start + pageSize),
      totalCount,
      page: safePage,
      pageSize,
      totalPages,
      unavailable: false,
    };
  } catch (err) {
    console.error("[schools] Unexpected search error", err);
    return { ...empty, unavailable: true };
  }
}

export async function suggestSchools(
  rawQuery: string,
  rawCategory?: string,
  limit = 8,
): Promise<SchoolSuggestionItem[]> {
  const keyword = sanitizePostgrestKeyword(rawQuery);
  if (!keyword) return [];

  const supabase = getSchoolsSupabaseClient();
  if (!supabase) return [];

  try {
    const stage = normalizeStageParam(rawCategory);

    // Run a dedicated case-insensitive alias query in parallel so short aliases
    // (e.g., "ec", "dbs", "qc") are never crowded out by general limit(40) hits.
    let aliasQuery = supabase
      .from("schools")
      .select(SCHOOL_SUGGEST_COLUMNS)
      .eq("is_active", true)
      .neq("edb_reg_no", "0")
      .ilike("aliases_text", `%${keyword}%`);
    aliasQuery = applyStageFilter(aliasQuery, stage);

    let generalQuery = supabase
      .from("schools")
      .select(SCHOOL_SUGGEST_COLUMNS)
      .eq("is_active", true)
      .neq("edb_reg_no", "0");
    generalQuery = applyStageFilter(generalQuery, stage);
    generalQuery = applyKeywordFilter(generalQuery, keyword);

    const [aliasRes, generalRes] = await Promise.all([
      aliasQuery
        .order("name_zh", { ascending: true, nullsFirst: false })
        .limit(20),
      generalQuery
        .order("name_zh", { ascending: true, nullsFirst: false })
        .limit(40),
    ]);

    if (aliasRes.error && generalRes.error) return [];

    const combinedRows: unknown[] = [];
    const seenIds = new Set<string>();
    for (const row of [...(aliasRes.data ?? []), ...(generalRes.data ?? [])]) {
      const rec = asRecord(row);
      const id = cleanText(rec?.school_id);
      if (id && !seenIds.has(id)) {
        seenIds.add(id);
        combinedRows.push(row);
      }
    }

    const normalized = combinedRows
      .map(normalizeSchoolRow)
      .filter((item): item is SchoolRecord => item !== null);
    const merged = mergeSchoolRecords(normalized);
    const keywordLower = keyword.toLowerCase();

    merged.sort((a, b) => {
      const diff =
        scoreKeywordRelevance(b, keyword) - scoreKeywordRelevance(a, keyword);
      if (diff !== 0) return diff;
      return a.nameZh.localeCompare(b.nameZh, "zh-Hant-HK");
    });

    return merged.slice(0, limit).map((school) => ({
      schoolId: school.schoolId,
      nameZh: school.nameZh,
      nameEn: school.nameEn,
      stageKey: school.stageKey,
      stageLabel: school.stageLabel,
      district: school.district,
      schoolNet: school.schoolNet,
      gradeSpan: school.gradeSpan,
      matchedAlias: findMatchedAlias(school.aliases, keywordLower),
    }));
  } catch {
    return [];
  }
}

async function fetchSchoolByIdUncached(
  rawIdentifier: string,
): Promise<SchoolRecord | null> {
  const identifier = rawIdentifier.trim();
  if (!identifier) return null;

  const supabase = getSchoolsSupabaseClient();
  if (!supabase) return null;

  try {
    let baseRow: JsonRecord | null = null;

    if (UUID_REGEX.test(identifier)) {
      const { data, error } = await supabase
        .from("schools")
        .select("*")
        .eq("school_id", identifier)
        .eq("is_active", true)
        .maybeSingle();

      if (!error && data) {
        baseRow = asRecord(data);
      } else if (error && error.code !== "42703") {
        console.error("[schools] getSchoolById UUID query failed", {
          code: error.code,
        });
      }
    } else {
      const { data, error } = await supabase
        .from("schools")
        .select("*")
        .eq("edb_reg_no", identifier)
        .eq("is_active", true)
        .maybeSingle();

      if (error) {
        console.error("[schools] getSchoolById edb_reg_no query failed", {
          code: error.code,
        });
        return null;
      }

      baseRow = asRecord(data);
    }

    const baseRecord = normalizeSchoolRow(baseRow);
    if (!baseRecord) return null;

    // Merge kindergarten sibling sessions sharing same name_zh & address_zh
    if (
      isKindergartenCategory(baseRecord.category) &&
      baseRecord.nameZh &&
      baseRecord.addressZh
    ) {
      const { data: siblings } = await supabase
        .from("schools")
        .select("*")
        .eq("is_active", true)
        .in("category", ["幼稚園", "幼稚園暨幼兒中心"])
        .eq("name_zh", baseRecord.nameZh)
        .eq("address_zh", baseRecord.addressZh);

      if (siblings && siblings.length > 1) {
        const normalizedSiblings = siblings
          .map(normalizeSchoolRow)
          .filter((item): item is SchoolRecord => item !== null);
        const sessions = sortSessions(
          normalizedSiblings.flatMap((item) => item.sessions),
        );
        const enrichedProfile =
          baseRecord.profileData ??
          normalizedSiblings.find((item) => item.profileData)?.profileData ??
          null;
        return {
          ...baseRecord,
          sessions,
          session:
            sessions.length > 0 ? sessions.join("／") : baseRecord.session,
          phone:
            baseRecord.phone ??
            normalizedSiblings.find((item) => item.phone)?.phone ??
            null,
          website:
            baseRecord.website ??
            normalizedSiblings.find((item) => item.website)?.website ??
            null,
          principalName:
            baseRecord.principalName ??
            normalizedSiblings.find((item) => item.principalName)
              ?.principalName ??
            null,
          tuitionFee:
            baseRecord.tuitionFee ??
            normalizedSiblings.find((item) => item.tuitionFee)?.tuitionFee ??
            null,
          profileData: enrichedProfile,
        };
      }
    }

    // Merge special school sibling sections (小學部 + 中學部) sharing same base name & address_zh
    if (baseRecord.stageKey === "special" && baseRecord.addressZh) {
      const { data: siblings } = await supabase
        .from("schools")
        .select("*")
        .eq("is_active", true)
        .eq("address_zh", baseRecord.addressZh)
        .ilike("metadata->>full_category", "%特殊%");

      if (siblings && siblings.length > 0) {
        const baseKey = normalizeMergePart(baseRecord.nameZh);
        const matchedSiblings = siblings
          .map(normalizeSchoolRow)
          .filter(
            (item): item is SchoolRecord =>
              item !== null && normalizeMergePart(item.nameZh) === baseKey,
          );
        if (matchedSiblings.length > 0) {
          const gradeSpan = deriveSpecialGradeSpan(
            matchedSiblings.map((item) => item.category),
          );
          return {
            ...baseRecord,
            gradeSpan,
            phone:
              baseRecord.phone ??
              matchedSiblings.find((item) => item.phone)?.phone ??
              null,
            website:
              baseRecord.website ??
              matchedSiblings.find((item) => item.website)?.website ??
              null,
            profileData:
              baseRecord.profileData ??
              matchedSiblings.find((item) => item.profileData)?.profileData ??
              null,
          };
        }
      }
    }

    return baseRecord;
  } catch (err) {
    console.error("[schools] Unexpected getSchoolById error", err);
    return null;
  }
}

const getCachedSchoolById = unstable_cache(
  async (identifier: string) => fetchSchoolByIdUncached(identifier),
  ["hk-school-by-id-v1"],
  { revalidate: 3600 },
);

export async function getSchoolById(
  rawIdentifier: string,
): Promise<SchoolRecord | null> {
  const identifier = rawIdentifier.trim();
  if (!identifier) return null;

  try {
    return await getCachedSchoolById(identifier);
  } catch {
    return fetchSchoolByIdUncached(identifier);
  }
}

export async function getRelatedSchools(
  school: SchoolRecord,
  limit = 4,
): Promise<SchoolRecord[]> {
  const supabase = getSchoolsSupabaseClient();
  if (!supabase || !school.district) return [];

  try {
    let query = supabase
      .from("schools")
      .select(SCHOOL_LIST_COLUMNS)
      .eq("is_active", true)
      .neq("edb_reg_no", "0")
      .neq("school_id", school.schoolId)
      .eq("district", school.district);

    if (school.stageKey !== "other") {
      query = applyStageFilter(query, school.stageKey);
    } else if (school.category) {
      query = query.eq("category", school.category);
    }

    const fetchLimit =
      school.stageKey === "kindergarten" || school.stageKey === "special"
        ? limit * 4
        : limit;

    const { data, error } = await query
      .order("name_zh", { ascending: true, nullsFirst: false })
      .limit(fetchLimit);

    if (error) {
      console.error("[schools] Related schools query failed", {
        code: error.code,
      });
      return [];
    }

    const selfKey = getDedupeKey(
      school.schoolId,
      school.category,
      school.fullCategory,
      school.nameZh,
      school.addressZh,
    );

    const normalized = (data ?? [])
      .map(normalizeSchoolRow)
      .filter((item): item is SchoolRecord => item !== null)
      .filter(
        (item) =>
          getDedupeKey(
            item.schoolId,
            item.category,
            item.fullCategory,
            item.nameZh,
            item.addressZh,
          ) !== selfKey,
      );

    const primaryMatches = mergeSchoolRecords(normalized);

    if (
      primaryMatches.length < limit &&
      school.category &&
      (school.stageKey === "special" || school.stageKey === "international")
    ) {
      const existingIds = new Set([
        school.schoolId,
        ...primaryMatches.map((item) => item.schoolId),
      ]);
      const fallback = await supabase
        .from("schools")
        .select(SCHOOL_LIST_COLUMNS)
        .eq("is_active", true)
        .neq("edb_reg_no", "0")
        .eq("district", school.district)
        .eq("category", school.category)
        .not("metadata->>full_category", "ilike", "%特殊%")
        .order("name_zh", { ascending: true, nullsFirst: false })
        .limit(limit + existingIds.size);

      if (!fallback.error && fallback.data) {
        for (const row of fallback.data) {
          const item = normalizeSchoolRow(row);
          if (item && !existingIds.has(item.schoolId)) {
            primaryMatches.push(item);
            existingIds.add(item.schoolId);
            if (primaryMatches.length >= limit) break;
          }
        }
      }
    }

    return primaryMatches.slice(0, limit);
  } catch (err) {
    console.error("[schools] Unexpected getRelatedSchools error", err);
    return [];
  }
}

type SlimAnalyticsRow = {
  school_id: string;
  name_zh: string;
  address_zh: string | null;
  category: string | null;
  full_category: string | null;
  finance_type: string | null;
  district: string | null;
  school_net: string | null;
  moi: string | null;
  through_train: boolean;
  join_kg_scheme: boolean;
};

async function computeSchoolAnalyticsUncached(): Promise<SchoolAnalyticsData> {
  const empty: SchoolAnalyticsData = {
    total: 0,
    kindergarten: 0,
    primary: 0,
    secondary: 0,
    special: 0,
    international: 0,
    internationalAndSpecial: 0,
    maxDistrictCount: 0,
    districtsByRegion: HK_DISTRICT_GROUPS.map((group) => ({
      region: group.region,
      tone: group.tone,
      total: 0,
      districts: group.districts.map((district) => ({ district, count: 0 })),
    })),
    availableSchoolNets: [],
    popularSchoolNets: [],
    financeBreakdown: [],
    quickShortcuts: {
      throughTrain: 0,
      dss: 0,
      emi: 0,
      freeKg: 0,
    },
    unavailable: false,
  };

  const supabase = getSchoolsSupabaseClient();
  if (!supabase) {
    return { ...empty, unavailable: true };
  }

  try {
    const { rows, failed } = await fetchAllPaginatedRows((from, to) =>
      supabase
        .from("schools")
        .select(SCHOOL_ANALYTICS_COLUMNS)
        .eq("is_active", true)
        .neq("edb_reg_no", "0")
        .order("school_id", { ascending: true })
        .range(from, to),
    );

    if (failed) {
      return { ...empty, unavailable: true };
    }

    // Deduplicate kindergartens (same name + address) AND special schools (same base name + address).
    const uniqueMap = new Map<string, SlimAnalyticsRow>();
    for (const raw of rows) {
      const row = asRecord(raw);
      if (!row) continue;
      const schoolId = cleanText(row.school_id);
      const nameZh = cleanText(row.name_zh);
      if (!schoolId || !nameZh) continue;

      const metadata = asRecord(row.metadata);
      const category = cleanText(row.category);
      const fullCategory = cleanText(metadata?.full_category);
      const addressZh = cleanText(row.address_zh);
      const key = getDedupeKey(
        schoolId,
        category,
        fullCategory,
        nameZh,
        addressZh,
      );

      const joinKgScheme = metadata?.join_kg_scheme === "有參加";
      const throughTrain = metadata?.through_train === true;

      const existing = uniqueMap.get(key);
      if (!existing) {
        uniqueMap.set(key, {
          school_id: schoolId,
          name_zh: nameZh,
          address_zh: addressZh,
          category,
          full_category: fullCategory,
          finance_type: cleanText(row.finance_type),
          district: cleanText(row.district),
          school_net: cleanText(row.school_net, { hideNotApplicable: true }),
          moi: cleanText(row.moi, { hideNotApplicable: true }),
          through_train: throughTrain,
          join_kg_scheme: joinKgScheme,
        });
      } else {
        if (joinKgScheme) existing.join_kg_scheme = true;
        if (throughTrain) existing.through_train = true;
      }
    }

    let total = 0;
    let kindergarten = 0;
    let primary = 0;
    let secondary = 0;
    let special = 0;
    let international = 0;
    let internationalAndSpecial = 0;

    let throughTrainCount = 0;
    let dssShortcutCount = 0;
    let emiCount = 0;
    let freeKgCount = 0;

    const districtCounts = new Map<string, number>();
    const schoolNetCounts = new Map<string, number>();
    const financeCounts = new Map<string, number>();

    for (const item of uniqueMap.values()) {
      total += 1;

      const isSpecial = isSpecialSchool(item.category, item.full_category);
      const combined = `${item.category ?? ""} ${item.full_category ?? ""}`;
      const isInternational =
        combined.includes("國際") || item.finance_type === "英基學校協會";

      if (isKindergartenCategory(item.category)) {
        kindergarten += 1;
        if (item.join_kg_scheme) freeKgCount += 1;
      } else if (isSpecial) {
        special += 1;
      } else if (item.category === "小學") {
        primary += 1;
      } else if (item.category === "中學") {
        secondary += 1;
        if (item.moi?.includes("英文")) emiCount += 1;
      }

      if (isInternational) international += 1;
      if (isSpecial || isInternational) internationalAndSpecial += 1;

      if (item.through_train) throughTrainCount += 1;
      if (item.finance_type === "直接資助計劃") dssShortcutCount += 1;

      if (item.district) {
        districtCounts.set(
          item.district,
          (districtCounts.get(item.district) ?? 0) + 1,
        );
      }

      if (item.school_net && !isSpecial && item.category === "小學") {
        schoolNetCounts.set(
          item.school_net,
          (schoolNetCounts.get(item.school_net) ?? 0) + 1,
        );
      }

      if (item.finance_type) {
        financeCounts.set(
          item.finance_type,
          (financeCounts.get(item.finance_type) ?? 0) + 1,
        );
      }
    }

    let maxDistrictCount = 0;
    const districtsByRegion: RegionDistrictStats[] = HK_DISTRICT_GROUPS.map(
      (group) => {
        const districts = group.districts
          .map((district) => {
            const count = districtCounts.get(district) ?? 0;
            if (count > maxDistrictCount) maxDistrictCount = count;
            return { district, count };
          })
          .sort((a, b) => b.count - a.count);

        const regionTotal = districts.reduce((sum, d) => sum + d.count, 0);
        return {
          region: group.region,
          tone: group.tone,
          total: regionTotal,
          districts,
        };
      },
    );

    const availableSchoolNets: SchoolNetOption[] = Array.from(
      schoolNetCounts.entries(),
    )
      .sort((a, b) => {
        const numA = Number.parseInt(a[0], 10);
        const numB = Number.parseInt(b[0], 10);
        if (Number.isFinite(numA) && Number.isFinite(numB)) {
          return numA - numB;
        }
        return a[0].localeCompare(b[0]);
      })
      .map(([net, count]) => ({
        net,
        count,
        areaLabel: getSchoolNetAreaLabel(net),
      }));

    const netLookup = new Map(availableSchoolNets.map((n) => [n.net, n]));
    const popularSchoolNets: SchoolNetOption[] = POPULAR_SCHOOL_NET_CODES.map(
      (code) => netLookup.get(code),
    ).filter((item): item is SchoolNetOption => Boolean(item));

    const govCount = financeCounts.get("官立") ?? 0;
    const aidedCount = financeCounts.get("資助") ?? 0;
    const dssCount = financeCounts.get("直接資助計劃") ?? 0;
    const privateCount = financeCounts.get("私立") ?? 0;
    const esfAndPisCount =
      (financeCounts.get("英基學校協會") ?? 0) +
      (financeCounts.get("私立獨立學校計劃") ?? 0) +
      (financeCounts.get("按位津貼") ?? 0);

    const rawFinanceSegments: Array<
      Omit<FinanceBreakdownItem, "percentage">
    > = (
      [
        {
          key: "government",
          label: "官立",
          filterValue: "官立",
          count: govCount,
          tone: "ocean" as const,
        },
        {
          key: "aided",
          label: "資助",
          filterValue: "資助",
          count: aidedCount,
          tone: "sage" as const,
        },
        {
          key: "dss",
          label: "直資",
          filterValue: "直接資助計劃",
          count: dssCount,
          tone: "apricot" as const,
        },
        {
          key: "private",
          label: "私立",
          filterValue: "私立",
          count: privateCount,
          tone: "terracotta" as const,
        },
        ...(esfAndPisCount > 0
          ? [
              {
                key: "other_schemes",
                label: "英基／私獨／按位",
                filterValue: "英基學校協會",
                count: esfAndPisCount,
                tone: "indigo" as const,
              },
            ]
          : []),
      ] satisfies Array<Omit<FinanceBreakdownItem, "percentage">>
    ).filter((seg) => seg.count > 0);

    const financeTotal = rawFinanceSegments.reduce(
      (sum, seg) => sum + seg.count,
      0,
    );
    const financeBreakdown: FinanceBreakdownItem[] = rawFinanceSegments.map(
      (seg) => ({
        ...seg,
        percentage:
          financeTotal > 0
            ? Math.round((seg.count / financeTotal) * 1000) / 10
            : 0,
      }),
    );

    return {
      total,
      kindergarten,
      primary,
      secondary,
      special,
      international,
      internationalAndSpecial,
      maxDistrictCount,
      districtsByRegion,
      availableSchoolNets,
      popularSchoolNets,
      financeBreakdown,
      quickShortcuts: {
        throughTrain: throughTrainCount,
        dss: dssShortcutCount,
        emi: emiCount,
        freeKg: freeKgCount,
      },
      unavailable: false,
    };
  } catch (err) {
    console.error("[schools] Unexpected analytics error", err);
    return { ...empty, unavailable: true };
  }
}

// Cache school analytics for 12 hours (43200s) for sub-second /schools loads.
const getCachedSchoolAnalytics = unstable_cache(
  computeSchoolAnalyticsUncached,
  ["hk-school-analytics-v2"],
  { revalidate: 43200 },
);

export async function getSchoolAnalytics(): Promise<SchoolAnalyticsData> {
  try {
    return await getCachedSchoolAnalytics();
  } catch {
    return computeSchoolAnalyticsUncached();
  }
}

export async function getSchoolDirectoryStats(): Promise<SchoolDirectoryStats> {
  const analytics = await getSchoolAnalytics();
  return {
    total: analytics.total,
    kindergarten: analytics.kindergarten,
    primary: analytics.primary,
    secondary: analytics.secondary,
    special: analytics.special,
    international: analytics.international,
    unavailable: analytics.unavailable,
  };
}

/**
 * Fetches up to 3 recent published & visible education news/announcements
 * from `public.contents` whose title or summary mentions this school's name or aliases.
 */
export async function getSchoolRelatedNews(
  school: SchoolRecord,
  limit = 3,
): Promise<ContentCardItem[]> {
  const supabase = getSchoolsSupabaseClient();
  if (!supabase) return [];

  try {
    const terms: string[] = [];
    const primaryName = sanitizePostgrestKeyword(school.nameZh);
    if (primaryName.length >= 2) {
      terms.push(primaryName);
    }

    for (const alias of school.aliases) {
      const cleaned = sanitizePostgrestKeyword(alias);
      // Avoid 1-2 letter English acronyms matching arbitrary words in summaries.
      const isLatin = /^[a-z0-9\-\s]+$/i.test(cleaned);
      if (cleaned.length >= (isLatin ? 3 : 2) && !terms.includes(cleaned)) {
        terms.push(cleaned);
      }
      if (terms.length >= 5) break;
    }

    if (terms.length === 0) return [];

    const orClauses = terms.flatMap((term) => {
      const pattern = `%${term}%`;
      return [`title.ilike.${pattern}`, `summary.ilike.${pattern}`];
    });

    const { data, error } = await supabase
      .from("contents")
      .select("id,title,summary,source_name,source_url,created_at")
      .eq("status", "published")
      .eq("is_visible", true)
      .not("title", "ilike", "%MUSE-QA-%")
      .not("source_name", "ilike", "%測試資料%")
      .or(orClauses.join(","))
      .order("created_at", { ascending: false })
      .limit(limit);

    if (error || !data) {
      return [];
    }

    const items: ContentCardItem[] = [];
    for (const raw of data) {
      const row = asRecord(raw);
      if (
        !row ||
        typeof row.id !== "string" ||
        typeof row.title !== "string" ||
        typeof row.summary !== "string" ||
        typeof row.source_name !== "string" ||
        typeof row.created_at !== "string"
      ) {
        continue;
      }
      const sourceUrl = cleanWebsite(row.source_url);
      if (!sourceUrl) continue;
      items.push({
        id: row.id,
        title: row.title,
        summary: row.summary,
        sourceName: row.source_name,
        sourceUrl,
        createdAt: row.created_at,
      });
    }

    return items;
  } catch (err) {
    console.error("[schools] Related news query failed", err);
    return [];
  }
}

export type SchoolSitemapEntry = {
  schoolId: string;
  lastModified: string;
};

async function fetchSchoolsSitemapEntriesUncached(): Promise<
  SchoolSitemapEntry[]
> {
  const supabase = getSchoolsSupabaseClient();
  if (!supabase) return [];

  try {
    const { rows, failed } = await fetchAllPaginatedRows((from, to) =>
      supabase
        .from("schools")
        .select(
          "school_id,name_zh,address_zh,category,metadata,last_updated,profile_updated_at",
        )
        .eq("is_active", true)
        .neq("edb_reg_no", "0")
        .order("school_id", { ascending: true })
        .range(from, to),
    );

    if (failed) return [];

    const deduped = new Map<string, SchoolSitemapEntry>();
    const fallbackIso = new Date().toISOString();

    for (const raw of rows) {
      const row = asRecord(raw);
      if (!row) continue;
      const schoolId = cleanText(row.school_id);
      const nameZh = cleanText(row.name_zh);
      if (!schoolId || !nameZh) continue;

      const metadata = asRecord(row.metadata);
      const category = cleanText(row.category);
      const fullCategory = cleanText(metadata?.full_category);
      const addressZh = cleanText(row.address_zh);
      const key = getDedupeKey(
        schoolId,
        category,
        fullCategory,
        nameZh,
        addressZh,
      );

      const updated =
        cleanText(row.profile_updated_at) ??
        cleanText(row.last_updated) ??
        fallbackIso;

      if (!deduped.has(key)) {
        deduped.set(key, { schoolId, lastModified: updated });
      }
    }

    return Array.from(deduped.values());
  } catch (err) {
    console.error("[schools] Sitemap entries query failed", err);
    return [];
  }
}

const getCachedSchoolsSitemapEntries = unstable_cache(
  fetchSchoolsSitemapEntriesUncached,
  ["hk-schools-sitemap-v1"],
  { revalidate: 43200 },
);

export async function getSchoolsSitemapEntries(): Promise<
  SchoolSitemapEntry[]
> {
  try {
    return await getCachedSchoolsSitemapEntries();
  } catch {
    return fetchSchoolsSitemapEntriesUncached();
  }
}

async function fetchSchoolsByDistrictUncached(
  districtName: string,
): Promise<SchoolRecord[]> {
  const supabase = getSchoolsSupabaseClient();
  if (!supabase) return [];

  try {
    const { rows, failed } = await fetchAllPaginatedRows((from, to) =>
      supabase
        .from("schools")
        .select(SCHOOL_LIST_COLUMNS)
        .eq("is_active", true)
        .neq("edb_reg_no", "0")
        .eq("district", districtName)
        .order("name_zh", { ascending: true, nullsFirst: false })
        .order("school_id", { ascending: true })
        .range(from, to),
    );

    if (failed) return [];

    const normalized = rows
      .map(normalizeSchoolRow)
      .filter((item): item is SchoolRecord => item !== null);
    const merged = mergeSchoolRecords(normalized);

    const stageRank: Record<SchoolRecord["stageKey"], number> = {
      secondary: 1,
      primary: 2,
      kindergarten: 3,
      international: 4,
      special: 5,
      other: 6,
    };

    return merged.sort((a, b) => {
      const aAlias = a.aliases.length > 0 ? 0 : 1;
      const bAlias = b.aliases.length > 0 ? 0 : 1;
      if (aAlias !== bAlias) return aAlias - bAlias;
      const stageDiff = stageRank[a.stageKey] - stageRank[b.stageKey];
      if (stageDiff !== 0) return stageDiff;
      return a.nameZh.localeCompare(b.nameZh, "zh-Hant-HK");
    });
  } catch (err) {
    console.error("[schools] getSchoolsByDistrict failed", err);
    return [];
  }
}

const getCachedSchoolsByDistrict = unstable_cache(
  fetchSchoolsByDistrictUncached,
  ["hk-schools-by-district-v1"],
  { revalidate: 3600 },
);

export async function getSchoolsByDistrict(
  districtName: string,
): Promise<SchoolRecord[]> {
  try {
    return await getCachedSchoolsByDistrict(districtName);
  } catch {
    return fetchSchoolsByDistrictUncached(districtName);
  }
}

async function fetchSchoolsBySchoolNetUncached(
  netCode: string,
): Promise<SchoolRecord[]> {
  const supabase = getSchoolsSupabaseClient();
  if (!supabase) return [];

  try {
    const { data, error } = await supabase
      .from("schools")
      .select(`${SCHOOL_LIST_COLUMNS},profile_data`)
      .eq("is_active", true)
      .neq("edb_reg_no", "0")
      .eq("category", "小學")
      .eq("school_net", netCode)
      .not("metadata->>full_category", "ilike", "%特殊%")
      .order("name_zh", { ascending: true, nullsFirst: false })
      .order("school_id", { ascending: true })
      .limit(120);

    if (error || !data) {
      console.error("[schools] getSchoolsBySchoolNet failed", {
        code: error?.code,
        message: error?.message,
      });
      return [];
    }

    const normalized = data
      .map(normalizeSchoolRow)
      .filter((item): item is SchoolRecord => item !== null);

    return normalized.sort((a, b) => {
      const aHasLink =
        (a.profileData?.linked_schools?.through_train?.length ?? 0) +
          (a.profileData?.linked_schools?.direct?.length ?? 0) +
          (a.profileData?.linked_schools?.nominated?.length ?? 0) +
          a.progressionSecondary.length >
        0
          ? 0
          : 1;
      const bHasLink =
        (b.profileData?.linked_schools?.through_train?.length ?? 0) +
          (b.profileData?.linked_schools?.direct?.length ?? 0) +
          (b.profileData?.linked_schools?.nominated?.length ?? 0) +
          b.progressionSecondary.length >
        0
          ? 0
          : 1;
      if (aHasLink !== bHasLink) return aHasLink - bHasLink;
      const aAlias = a.aliases.length > 0 ? 0 : 1;
      const bAlias = b.aliases.length > 0 ? 0 : 1;
      if (aAlias !== bAlias) return aAlias - bAlias;
      return a.nameZh.localeCompare(b.nameZh, "zh-Hant-HK");
    });
  } catch (err) {
    console.error("[schools] Unexpected getSchoolsBySchoolNet error", err);
    return [];
  }
}

const getCachedSchoolsBySchoolNet = unstable_cache(
  fetchSchoolsBySchoolNetUncached,
  ["hk-schools-by-net-v1"],
  { revalidate: 3600 },
);

export async function getSchoolsBySchoolNet(
  netCode: string,
): Promise<SchoolRecord[]> {
  try {
    return await getCachedSchoolsBySchoolNet(netCode);
  } catch {
    return fetchSchoolsBySchoolNetUncached(netCode);
  }
}


