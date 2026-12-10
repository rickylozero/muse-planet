import "server-only";

import {
  createSupabaseAdminClient,
  isSupabaseAdminConfigured,
} from "@/lib/supabase/admin";

export type ContentCardItem = {
  id: string;
  title: string;
  summary: string;
  body?: string | null;
  sourceName: string;
  sourceUrl: string;
  createdAt: string;
};

export type HomeContent = {
  dailyNews: ContentCardItem[];
  pastDailyNews: ContentCardItem[];
  edbOfficial: ContentCardItem[];
  dailyNewsUnavailable: boolean;
  edbOfficialUnavailable: boolean;
};

type JsonRecord = Record<string, unknown>;
const CONTENT_COLUMNS = "id,title,summary,source_name,source_url,created_at";

function asRecord(value: unknown): JsonRecord | null {
  return value !== null && typeof value === "object" && !Array.isArray(value)
    ? (value as JsonRecord)
    : null;
}

function safeExternalUrl(value: unknown): string | null {
  if (typeof value !== "string") return null;
  try {
    const url = new URL(value);
    if (
      (url.protocol !== "https:" && url.protocol !== "http:") ||
      url.username ||
      url.password
    ) {
      return null;
    }
    return url.toString();
  } catch {
    return null;
  }
}

function isBlockedTestContent(title: string, sourceName: string): boolean {
  return (
    title.toUpperCase().includes("MUSE-QA-") ||
    sourceName.trim().includes("測試資料")
  );
}

function toContentCardItem(value: unknown): ContentCardItem | null {
  const row = asRecord(value);
  if (
    !row ||
    typeof row.id !== "string" ||
    typeof row.title !== "string" ||
    typeof row.summary !== "string" ||
    typeof row.source_name !== "string" ||
    typeof row.created_at !== "string"
  ) {
    return null;
  }

  if (isBlockedTestContent(row.title, row.source_name)) {
    return null;
  }

  const sourceUrl = safeExternalUrl(row.source_url);
  if (!sourceUrl) return null;

  return {
    id: row.id,
    title: row.title,
    summary: row.summary,
    sourceName: row.source_name,
    sourceUrl,
    createdAt: row.created_at,
  };
}

function normalizeRows(rows: unknown): ContentCardItem[] {
  if (!Array.isArray(rows)) return [];
  return rows
    .map(toContentCardItem)
    .filter((item): item is ContentCardItem => item !== null);
}

export async function getHomeContent(): Promise<HomeContent> {
  const empty: HomeContent = {
    dailyNews: [],
    pastDailyNews: [],
    edbOfficial: [],
    dailyNewsUnavailable: false,
    edbOfficialUnavailable: false,
  };

  if (!isSupabaseAdminConfigured()) {
    return {
      ...empty,
      dailyNewsUnavailable: true,
      edbOfficialUnavailable: true,
    };
  }

  try {
    const supabase = createSupabaseAdminClient();
    const now = new Date().toISOString();
    const [dailyResult, recentDailyResult, officialResult] = await Promise.all([
      supabase
        .from("contents")
        .select(CONTENT_COLUMNS)
        .eq("category", "daily_news")
        .eq("status", "published")
        .eq("is_visible", true)
        .not("title", "ilike", "%MUSE-QA-%")
        .not("source_name", "ilike", "%測試資料%")
        .gt("expires_at", now)
        .order("created_at", { ascending: false })
        .limit(5),
      supabase
        .from("contents")
        .select(CONTENT_COLUMNS)
        .eq("category", "daily_news")
        .eq("status", "published")
        .eq("is_visible", true)
        .not("title", "ilike", "%MUSE-QA-%")
        .not("source_name", "ilike", "%測試資料%")
        .order("created_at", { ascending: false })
        .limit(10),
      supabase
        .from("contents")
        .select(CONTENT_COLUMNS)
        .eq("category", "edb_official")
        .eq("status", "published")
        .eq("is_visible", true)
        .not("title", "ilike", "%MUSE-QA-%")
        .not("source_name", "ilike", "%測試資料%")
        .or(`expires_at.is.null,expires_at.gt.${now}`)
        .order("created_at", { ascending: false })
        .limit(3),
    ]);

    let dailyNews: ContentCardItem[] = [];
    let pastDailyNews: ContentCardItem[] = [];
    let dailyNewsUnavailable = false;

    const allRecentDaily = recentDailyResult.error
      ? []
      : normalizeRows(recentDailyResult.data);

    if (recentDailyResult.error) {
      console.error("[content] Recent daily news query failed", {
        code: recentDailyResult.error.code,
      });
    }

    if (dailyResult.error) {
      console.error("[content] Daily news query failed", {
        code: dailyResult.error.code,
      });
      dailyNewsUnavailable = true;
    } else {
      dailyNews = normalizeRows(dailyResult.data);

      if (dailyNews.length === 0) {
        if (recentDailyResult.error) {
          dailyNewsUnavailable = true;
        } else {
          dailyNews = allRecentDaily.slice(0, 5);
        }
      }

      const latestIds = new Set(dailyNews.map((item) => item.id));
      pastDailyNews = allRecentDaily
        .filter((item) => !latestIds.has(item.id))
        .slice(0, 5);
    }

    let edbOfficial: ContentCardItem[] = [];
    let edbOfficialUnavailable = false;

    if (officialResult.error) {
      console.error("[content] EDB query failed", {
        code: officialResult.error.code,
      });
      edbOfficialUnavailable = true;
    } else {
      edbOfficial = normalizeRows(officialResult.data);

      if (edbOfficial.length === 0) {
        const fallbackOfficialResult = await supabase
          .from("contents")
          .select(CONTENT_COLUMNS)
          .eq("category", "edb_official")
          .eq("status", "published")
          .eq("is_visible", true)
          .not("title", "ilike", "%MUSE-QA-%")
          .not("source_name", "ilike", "%測試資料%")
          .order("created_at", { ascending: false })
          .limit(3);

        if (fallbackOfficialResult.error) {
          console.error("[content] EDB fallback query failed", {
            code: fallbackOfficialResult.error.code,
          });
          edbOfficialUnavailable = true;
        } else {
          edbOfficial = normalizeRows(fallbackOfficialResult.data);
        }
      }
    }

    return {
      dailyNews,
      pastDailyNews,
      edbOfficial,
      dailyNewsUnavailable,
      edbOfficialUnavailable,
    };
  } catch {
    console.error("[content] Supabase home feed request failed.");
    return {
      ...empty,
      dailyNewsUnavailable: true,
      edbOfficialUnavailable: true,
    };
  }
}

export async function getTopicContents(
  categories: ReadonlyArray<string>,
  limit = 12,
): Promise<ContentCardItem[]> {
  if (!categories.length || !isSupabaseAdminConfigured()) {
    return [];
  }

  try {
    const supabase = createSupabaseAdminClient();
    const now = new Date().toISOString();
    const { data, error } = await supabase
      .from("contents")
      .select(CONTENT_COLUMNS)
      .in("category", [...categories])
      .eq("status", "published")
      .eq("is_visible", true)
      .not("title", "ilike", "%MUSE-QA-%")
      .not("source_name", "ilike", "%測試資料%")
      .or(`expires_at.is.null,expires_at.gt.${now}`)
      .order("created_at", { ascending: false })
      .limit(limit);

    if (error) {
      console.error("[content] Topic query failed", {
        code: error.code,
        categories,
      });
      return [];
    }

    return normalizeRows(data);
  } catch {
    console.error("[content] Supabase topic feed request failed.");
    return [];
  }
}
