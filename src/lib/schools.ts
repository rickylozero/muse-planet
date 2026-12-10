import "server-only";

import { createClient } from "@supabase/supabase-js";
import {
  createSupabaseAdminClient,
  isSupabaseAdminConfigured,
} from "@/lib/supabase/admin";
import {
  ALL_HK_DISTRICTS,
  normalizeStageParam,
  SCHOOL_FINANCE_TYPES,
  type SchoolCoordinates,
  type SchoolRecord,
  type SchoolStageKey,
} from "@/lib/school-constants";

type JsonRecord = Record<string, unknown>;

export type SchoolSearchParams = {
  q?: string;
  category?: string;
  district?: string;
  financeType?: string;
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

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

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
      stageLabel: category === "幼稚園暨幼兒中心" ? "幼稚園暨幼兒中心" : "幼稚園",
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
  const nameZh = cleanText(row.name_zh);
  const nameEn = cleanText(row.name_en);

  if (!schoolId || (!nameZh && !nameEn)) {
    return null;
  }

  const metadata = asRecord(row.metadata);
  const category = cleanText(row.category);
  const fullCategory = cleanText(metadata?.full_category);
  const financeType = cleanText(row.finance_type);
  const { stageKey, stageLabel } = deriveStage(category, fullCategory, financeType);

  return {
    id: schoolId,
    schoolId,
    edbRegNo: cleanText(row.edb_reg_no),
    nameZh: nameZh ?? nameEn ?? "未命名學校",
    nameEn: nameZh ? nameEn : null,
    category,
    fullCategory,
    stageKey,
    stageLabel,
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
    session: cleanText(metadata?.session, { hideNotApplicable: true }),
    principalName: cleanText(row.principal_name ?? metadata?.principal_name, {
      hideNotApplicable: true,
    }),
    moi: cleanText(row.moi ?? metadata?.moi, { hideNotApplicable: true }),
    banding: cleanText(row.banding ?? metadata?.banding, {
      hideNotApplicable: true,
    }),
    admissionStatus: cleanText(row.admission_status ?? metadata?.admission_status, {
      hideNotApplicable: true,
    }),
    appEndDate: cleanText(row.app_end_date ?? metadata?.app_end_date, {
      hideNotApplicable: true,
    }),
    tuitionFee: cleanText(row.tuition_fee ?? metadata?.tuition_fee, {
      hideNotApplicable: true,
    }),
    progressionPrimary: cleanListField(
      row.progression_primary ?? metadata?.progression_primary,
    ),
    progressionSecondary: cleanListField(
      row.progression_secondary ?? metadata?.progression_secondary,
    ),
    progressionUni: cleanListField(
      row.progression_uni ?? metadata?.progression_uni,
    ),
    lastUpdated: cleanText(row.last_updated),
  };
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

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function applyStageFilter(query: any, stage: SchoolStageKey) {
  switch (stage) {
    case "kindergarten":
      return query.in("category", ["幼稚園", "幼稚園暨幼兒中心"]);
    case "primary":
      return query.eq("category", "小學");
    case "secondary":
      return query.eq("category", "中學");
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
    const stage = normalizeStageParam(params.category);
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

    let query = supabase
      .from("schools")
      .select("*", { count: "exact" })
      .eq("is_active", true)
      .neq("edb_reg_no", "0");

    query = applyStageFilter(query, stage);

    if (district) {
      query = query.eq("district", district);
    }

    if (financeType) {
      query = query.eq("finance_type", financeType);
    }

    if (keyword) {
      const pattern = `%${keyword}%`;
      query = query.or(
        `name_zh.ilike.${pattern},name_en.ilike.${pattern},address_zh.ilike.${pattern},address_en.ilike.${pattern},edb_reg_no.ilike.${pattern}`,
      );
    }

    const from = (page - 1) * pageSize;
    const to = from + pageSize - 1;

    const { data, count, error } = await query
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
  } catch (err) {
    console.error("[schools] Unexpected search error", err);
    return { ...empty, unavailable: true };
  }
}

export async function getSchoolById(
  rawIdentifier: string,
): Promise<SchoolRecord | null> {
  const identifier = rawIdentifier.trim();
  if (!identifier) return null;

  const supabase = getSchoolsSupabaseClient();
  if (!supabase) return null;

  try {
    if (UUID_REGEX.test(identifier)) {
      const { data, error } = await supabase
        .from("schools")
        .select("*")
        .eq("school_id", identifier)
        .eq("is_active", true)
        .maybeSingle();

      if (!error && data) {
        return normalizeSchoolRow(data);
      }

      // Compatibility fallback if an alternate schema exposes an `id` column.
      if (error && error.code !== "42703") {
        console.error("[schools] getSchoolById UUID query failed", {
          code: error.code,
        });
      }
      return null;
    }

    // Fallback: lookup by EDB registration number for human-readable/legacy links.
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

    return data ? normalizeSchoolRow(data) : null;
  } catch (err) {
    console.error("[schools] Unexpected getSchoolById error", err);
    return null;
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
      .select("*")
      .eq("is_active", true)
      .neq("edb_reg_no", "0")
      .neq("school_id", school.schoolId)
      .eq("district", school.district);

    if (school.stageKey === "special" || school.stageKey === "international") {
      query = applyStageFilter(query, school.stageKey);
    } else if (school.category) {
      query = query.eq("category", school.category);
    }

    const { data, error } = await query
      .order("name_zh", { ascending: true, nullsFirst: false })
      .limit(limit);

    if (error) {
      console.error("[schools] Related schools query failed", {
        code: error.code,
      });
      return [];
    }

    const primaryMatches = (data ?? [])
      .map(normalizeSchoolRow)
      .filter((item): item is SchoolRecord => item !== null);

    // If a special/international school has fewer than 4 matches in the same district,
    // gracefully fill remaining slots with same-district schools of the same base category.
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
        .select("*")
        .eq("is_active", true)
        .neq("edb_reg_no", "0")
        .eq("district", school.district)
        .eq("category", school.category)
        .order("name_zh", { ascending: true, nullsFirst: false })
        .limit(limit + existingIds.size);

      if (!fallback.error && fallback.data) {
        for (const row of fallback.data) {
          const normalized = normalizeSchoolRow(row);
          if (normalized && !existingIds.has(normalized.schoolId)) {
            primaryMatches.push(normalized);
            existingIds.add(normalized.schoolId);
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

export async function getSchoolDirectoryStats(): Promise<SchoolDirectoryStats> {
  const empty: SchoolDirectoryStats = {
    total: 0,
    kindergarten: 0,
    primary: 0,
    secondary: 0,
    special: 0,
    international: 0,
    unavailable: false,
  };

  const supabase = getSchoolsSupabaseClient();
  if (!supabase) {
    return { ...empty, unavailable: true };
  }

  try {
    const countStage = (stage: SchoolStageKey) => {
      const base = supabase
        .from("schools")
        .select("school_id", { count: "exact", head: true })
        .eq("is_active", true)
        .neq("edb_reg_no", "0");
      return applyStageFilter(base, stage);
    };

    const [totalRes, kgRes, priRes, secRes, specRes, intlRes] = await Promise.all([
      countStage("all"),
      countStage("kindergarten"),
      countStage("primary"),
      countStage("secondary"),
      countStage("special"),
      countStage("international"),
    ]);

    if (totalRes.error) {
      console.error("[schools] Stats query failed", {
        code: totalRes.error.code,
      });
      return { ...empty, unavailable: true };
    }

    return {
      total: totalRes.count ?? 0,
      kindergarten: kgRes.count ?? 0,
      primary: priRes.count ?? 0,
      secondary: secRes.count ?? 0,
      special: specRes.count ?? 0,
      international: intlRes.count ?? 0,
      unavailable: false,
    };
  } catch (err) {
    console.error("[schools] Unexpected stats error", err);
    return { ...empty, unavailable: true };
  }
}
