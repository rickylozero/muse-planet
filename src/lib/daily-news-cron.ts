import "server-only";

import { z } from "zod";
import {
  createSupabaseAdminClient,
  isSupabaseAdminConfigured,
} from "@/lib/supabase/admin";

export const ORIGINAL_SOURCE_NAME = "沐智星球編輯部";
export const ORIGINAL_SOURCE_URL = "https://www.muse-planet.com/#today";
export const DEFAULT_NOTIFY_EMAIL = "museplanet.info@gmail.com";
export const DEFAULT_FROM_EMAIL = "沐智星球 Muse Planet <onboarding@resend.dev>";

const DEFAULT_GEMINI_MODELS = [
  "gemini-3.5-flash-lite",
  "gemini-flash-lite-latest",
  "gemini-flash-latest",
] as const;

export const RSS_TIMEOUT_MS = 5_000;
const GEMINI_TIMEOUT_MS = 15_000;
const GEMINI_RETRY_DELAY_MS = 1_000;
const GEMINI_MAX_ATTEMPTS_PER_MODEL = 2;
const GEMINI_TOTAL_BUDGET_MS = 40_000;
export const RESEND_TIMEOUT_MS = 5_000;
const MAX_RSS_CANDIDATES = 28;
const DEDUP_HISTORY_DAYS = 14;
const MAX_HISTORY_TITLES_IN_PROMPT = 70;

export type RssCandidate = {
  index: number;
  topic: string;
  title: string;
  link: string;
  sourceName: string;
  pubDate: string;
};

export type RecentDailyNewsHistory = {
  urls: Set<string>;
  titles: string[];
};

export type GeneratedDailyItem = {
  kind: "news" | "trivia";
  category: "daily_news";
  title: string;
  summary: string;
  source_name: string;
  source_url: string;
};

export type GenerationResult = {
  items: GeneratedDailyItem[];
  modelUsed: string;
  rssCandidateCount: number;
  recentHistoryCount: number;
  filteredDuplicateCount: number;
  editorialFocus: string | null;
};

export type EmailNotificationResult = {
  sent: boolean;
  provider: "resend";
  to: string;
  id?: string;
  reason?: string;
};

export type HongKongDayRange = {
  dateStr: string;
  startIso: string;
  endIso: string;
};

export function getHongKongDayRange(now = new Date()): HongKongDayRange {
  const dateStr = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Hong_Kong",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);

  return {
    dateStr,
    startIso: new Date(`${dateStr}T00:00:00+08:00`).toISOString(),
    endIso: new Date(`${dateStr}T23:59:59.999+08:00`).toISOString(),
  };
}

function decodeXmlEntities(input: string): string {
  return input
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, code: string) => {
      const parsed = Number(code);
      return Number.isFinite(parsed) ? String.fromCodePoint(parsed) : "";
    })
    .replace(/\s+/g, " ")
    .trim();
}

function extractTag(block: string, tagName: string): string {
  const regex = new RegExp(`<${tagName}(?:\\s[^>]*)?>([\\s\\S]*?)<\\/${tagName}>`, "i");
  const match = regex.exec(block);
  return match ? decodeXmlEntities(match[1]) : "";
}

function resolveHttpUrl(raw: string, baseUrl?: string): string | null {
  try {
    const parsed = baseUrl ? new URL(raw, baseUrl) : new URL(raw);
    if (
      (parsed.protocol !== "https:" && parsed.protocol !== "http:") ||
      parsed.username ||
      parsed.password
    ) {
      return null;
    }
    return parsed.toString();
  } catch {
    return null;
  }
}

export function parseRssItems(
  xml: string,
  topic: string,
  options?: { defaultSourceName?: string; baseUrl?: string },
): Omit<RssCandidate, "index">[] {
  const items: Omit<RssCandidate, "index">[] = [];
  const itemRegex = /<item\b[^>]*>([\s\S]*?)<\/item>/gi;

  let match: RegExpExecArray | null;
  while ((match = itemRegex.exec(xml)) !== null) {
    const block = match[1];
    const rawTitle = extractTag(block, "title");
    const rawLink = extractTag(block, "link");
    const pubDate = extractTag(block, "pubDate");
    const sourceTag = extractTag(block, "source");

    const link = rawLink ? resolveHttpUrl(rawLink, options?.baseUrl) : null;
    if (!rawTitle || !link) continue;

    let title = rawTitle;
    let sourceName = sourceTag;

    const dashIndex = rawTitle.lastIndexOf(" - ");
    if (!options?.defaultSourceName && dashIndex > 6) {
      const trailingSource = rawTitle.slice(dashIndex + 3).trim();
      if (!sourceName) {
        sourceName = trailingSource;
      }
      if (trailingSource === sourceName) {
        title = rawTitle.slice(0, dashIndex).trim();
      }
    }

    if (!sourceName) {
      sourceName = options?.defaultSourceName || "香港新聞媒體";
    }

    items.push({
      topic,
      title: title.slice(0, 200),
      link,
      sourceName: sourceName.slice(0, 120),
      pubDate,
    });
  }

  return items;
}

export function buildGoogleNewsRssUrl(query: string): string {
  const params = new URLSearchParams({
    q: query,
    hl: "zh-HK",
    gl: "HK",
    ceid: "HK:zh-Hant",
  });
  return `https://news.google.com/rss/search?${params.toString()}`;
}

const GENERIC_TITLE_STOP_WORDS = [
  "香港",
  "本港",
  "最新",
  "今日",
  "昨日",
  "明日",
  "今年",
  "去年",
  "報道",
  "報導",
  "消息",
  "表示",
  "指出",
  "公布",
  "宣布",
  "呼籲",
  "家長",
  "親子冷知識",
  "學習冷知識",
  "冷知識",
];

export function normalizeUrlForDedup(rawUrl: string): string {
  const trimmed = rawUrl.trim();
  try {
    const parsed = new URL(trimmed);
    const trackingParams = [
      "utm_source",
      "utm_medium",
      "utm_campaign",
      "utm_term",
      "utm_content",
      "fbclid",
      "gclid",
      "oc",
      "ref",
    ];
    for (const key of trackingParams) {
      parsed.searchParams.delete(key);
    }
    parsed.hash = "";
    const normalizedPath = parsed.pathname.replace(/\/+$/, "") || "/";
    const query = parsed.searchParams.toString();
    return `${parsed.protocol}//${parsed.hostname.toLowerCase()}${normalizedPath}${query ? `?${query}` : ""}`;
  } catch {
    return trimmed.toLowerCase();
  }
}

function normalizeTitleCore(title: string): string {
  let text = title
    .normalize("NFKC")
    .toLocaleLowerCase("zh-HK")
    .replace(/[\s\p{P}\p{S}]+/gu, " ")
    .trim();

  for (const word of GENERIC_TITLE_STOP_WORDS) {
    text = text.replaceAll(word, " ");
  }

  return text.replace(/\s+/g, " ").trim();
}

export function extractTitleTokens(title: string): Set<string> {
  const core = normalizeTitleCore(title);
  const tokens = new Set<string>();

  const alnumMatches = core.match(/[a-z0-9]{2,}/g) ?? [];
  for (const token of alnumMatches) {
    tokens.add(token);
  }

  const cjkRuns = core.match(/[\p{Script=Han}]+/gu) ?? [];
  for (const run of cjkRuns) {
    const chars = Array.from(run);
    if (chars.length === 1) {
      tokens.add(chars[0]);
      continue;
    }
    for (let i = 0; i < chars.length - 1; i += 1) {
      tokens.add(`${chars[i]}${chars[i + 1]}`);
    }
  }

  return tokens;
}

export function computeTitleSimilarity(titleA: string, titleB: string): number {
  const compactA = normalizeTitleCore(titleA).replace(/\s+/g, "");
  const compactB = normalizeTitleCore(titleB).replace(/\s+/g, "");
  if (!compactA || !compactB) return 0;

  if (
    compactA === compactB ||
    (Math.min(compactA.length, compactB.length) >= 8 &&
      (compactA.includes(compactB) || compactB.includes(compactA)))
  ) {
    return 1;
  }

  const tokensA = extractTitleTokens(titleA);
  const tokensB = extractTitleTokens(titleB);
  if (tokensA.size === 0 || tokensB.size === 0) return 0;

  let intersection = 0;
  for (const token of tokensA) {
    if (tokensB.has(token)) intersection += 1;
  }

  const minSize = Math.min(tokensA.size, tokensB.size);
  const unionSize = tokensA.size + tokensB.size - intersection;
  const overlap = minSize > 0 ? intersection / minSize : 0;
  const jaccard = unionSize > 0 ? intersection / unionSize : 0;

  if (intersection >= 4 && overlap >= 0.45) {
    return overlap;
  }

  return jaccard;
}

export function isTitleHighlyOverlapping(titleA: string, titleB: string): boolean {
  const score = computeTitleSimilarity(titleA, titleB);
  return score >= 0.35;
}

export async function fetchRecentDailyNewsHistory(
  days = DEDUP_HISTORY_DAYS,
): Promise<RecentDailyNewsHistory> {
  const urls = new Set<string>();
  const titles: string[] = [];

  if (!isSupabaseAdminConfigured()) {
    return { urls, titles };
  }

  try {
    const supabase = createSupabaseAdminClient();
    const sinceIso = new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString();
    const { data, error } = await supabase
      .from("contents")
      .select("source_url, title")
      .eq("category", "daily_news")
      .gte("created_at", sinceIso)
      .order("created_at", { ascending: false })
      .limit(200);

    if (error) {
      console.error("[daily-news-cron] Failed to fetch 14-day dedup history", {
        code: error.code,
      });
      return { urls, titles };
    }

    const seenTitles = new Set<string>();
    for (const row of data ?? []) {
      if (typeof row.source_url === "string" && row.source_url.trim()) {
        urls.add(row.source_url.trim());
        urls.add(normalizeUrlForDedup(row.source_url));
      }
      if (typeof row.title === "string" && row.title.trim()) {
        const cleanTitle = row.title.trim();
        const key = cleanTitle.toLocaleLowerCase("zh-HK");
        if (!seenTitles.has(key)) {
          seenTitles.add(key);
          titles.push(cleanTitle);
        }
      }
    }
  } catch (error) {
    console.error("[daily-news-cron] Exception fetching 14-day dedup history", {
      message: error instanceof Error ? error.message : "unknown_error",
    });
  }

  return { urls, titles };
}

export async function fetchHongKongNewsCandidates(
  editorialFocus: string | null,
  history?: RecentDailyNewsHistory,
): Promise<{ candidates: RssCandidate[]; filteredDuplicateCount: number }> {
  const feeds: Array<{ topic: string; query: string }> = [
    {
      topic: "教育升學",
      query: "香港 (教育 OR 升學 OR 教育局 OR DSE OR 小一 OR 中一) when:3d",
    },
    {
      topic: "親子活動",
      query: "香港 (親子活動 OR 親子好去處 OR 育兒 OR 兒童發展) when:3d",
    },
    {
      topic: "學界賽事／運動員成就",
      query: "香港 (學界 OR 體路 OR 香港運動員 OR 奪金 OR 學界比賽) when:3d",
    },
  ];

  if (editorialFocus) {
    feeds.unshift({
      topic: `編輯焦點：${editorialFocus}`,
      query: `香港 (${editorialFocus}) when:3d`,
    });
  }

  const results = await Promise.allSettled(
    feeds.map(async (feed) => {
      const response = await fetch(buildGoogleNewsRssUrl(feed.query), {
        headers: {
          "User-Agent": "MusePlanetDailyNewsBot/1.0 (+https://www.muse-planet.com)",
          Accept: "application/rss+xml, application/xml, text/xml",
        },
        cache: "no-store",
        signal: AbortSignal.timeout(RSS_TIMEOUT_MS),
      });

      if (!response.ok) {
        throw new Error(`RSS HTTP ${response.status} for ${feed.topic}`);
      }

      const xml = await response.text();
      return parseRssItems(xml, feed.topic).slice(0, 12);
    }),
  );

  const historyUrls = history?.urls ?? new Set<string>();
  const historyTitles = history?.titles ?? [];
  const seenLinks = new Set<string>();
  const seenTitles: string[] = [];
  const freshItems: Omit<RssCandidate, "index">[] = [];
  const softOverlapFallback: Array<{
    item: Omit<RssCandidate, "index">;
    maxScore: number;
  }> = [];
  let filteredDuplicateCount = 0;

  for (const result of results) {
    if (result.status !== "fulfilled") continue;
    for (const item of result.value) {
      const normalizedLink = normalizeUrlForDedup(item.link);

      // Layer 2A: Hard filter exact/normalized URL duplicates (cross-feed or past 14 days).
      if (
        seenLinks.has(item.link) ||
        seenLinks.has(normalizedLink) ||
        historyUrls.has(item.link) ||
        historyUrls.has(normalizedLink)
      ) {
        filteredDuplicateCount += 1;
        continue;
      }

      // Deduplicate against already accepted RSS candidates in this batch.
      if (seenTitles.some((existing) => isTitleHighlyOverlapping(item.title, existing))) {
        filteredDuplicateCount += 1;
        continue;
      }

      seenLinks.add(item.link);
      seenLinks.add(normalizedLink);

      // Layer 2B: Filter items whose title heavily overlaps with past 14 days of daily_news.
      let maxHistorySimilarity = 0;
      for (const pastTitle of historyTitles) {
        const score = computeTitleSimilarity(item.title, pastTitle);
        if (score > maxHistorySimilarity) {
          maxHistorySimilarity = score;
        }
      }

      if (maxHistorySimilarity >= 0.35) {
        filteredDuplicateCount += 1;
        softOverlapFallback.push({ item, maxScore: maxHistorySimilarity });
        continue;
      }

      seenTitles.push(item.title);
      freshItems.push(item);
      if (freshItems.length >= MAX_RSS_CANDIDATES) break;
    }
    if (freshItems.length >= MAX_RSS_CANDIDATES) break;
  }

  // Only if fresh items drop below 4 (extremely quiet news day), backfill from URL-unique
  // soft-filtered items ordered by lowest similarity so the job remains resilient.
  const selected = [...freshItems];
  if (selected.length < 4 && softOverlapFallback.length > 0) {
    softOverlapFallback.sort((a, b) => a.maxScore - b.maxScore);
    for (const entry of softOverlapFallback) {
      if (selected.length >= 4) break;
      selected.push(entry.item);
    }
  }

  const merged: RssCandidate[] = selected.map((item, idx) => ({
    ...item,
    index: idx + 1,
  }));

  if (merged.length < 4) {
    throw new Error(
      `RSS 候選新聞不足（僅取得 ${merged.length} 則，已過濾 ${filteredDuplicateCount} 則重複），無法產出 4 則真實新聞。`,
    );
  }

  return { candidates: merged, filteredDuplicateCount };
}

const geminiPayloadSchema = z.object({
  news: z
    .array(
      z.object({
        candidate_index: z.number().int().positive(),
        title: z.string().trim().min(4).max(200),
        summary: z.string().trim().min(10).max(240),
        source_name: z.string().trim().min(1).max(120).optional(),
      }),
    )
    .length(4),
  trivia: z.object({
    title: z.string().trim().min(4).max(200),
    summary: z.string().trim().min(10).max(240),
  }),
});

export function normalizeSummaryLength(raw: string): string | null {
  const cleaned = raw.replace(/[\r\n\t]+/g, " ").replace(/\s+/g, " ").trim();
  const chars = Array.from(cleaned);

  if (chars.length >= 60 && chars.length <= 100) {
    return cleaned;
  }

  if (chars.length > 100) {
    const sliced = chars.slice(0, 100).join("");
    const lastStop = Math.max(
      sliced.lastIndexOf("。"),
      sliced.lastIndexOf("！"),
      sliced.lastIndexOf("？"),
    );
    if (lastStop >= 59) {
      return sliced.slice(0, lastStop + 1);
    }
    return `${chars.slice(0, 99).join("")}…`;
  }

  return null;
}

function normalizeGeminiModelName(model: string): string {
  return model.trim().replace(/^models\//i, "");
}

function getGeminiModelChain(): string[] {
  const customRaw = process.env.GEMINI_MODEL?.trim();
  if (!customRaw) return [...DEFAULT_GEMINI_MODELS];
  const custom = normalizeGeminiModelName(customRaw);
  if (!custom) return [...DEFAULT_GEMINI_MODELS];
  return [custom, ...DEFAULT_GEMINI_MODELS.filter((model) => model !== custom)];
}

type GeminiThinkingConfig =
  | { thinkingBudget: number }
  | { thinkingLevel: "MINIMAL" | "LOW" };

function buildThinkingConfig(model: string): GeminiThinkingConfig | undefined {
  const lower = model.toLowerCase();
  // Gemini 2.5 models disable thinking via thinkingBudget: 0.
  // Gemini 3.5 Flash-Lite and -latest aliases reject thinkingBudget: 0 with HTTP 400.
  if (lower.startsWith("gemini-2.5-")) {
    return { thinkingBudget: 0 };
  }
  if (
    lower.startsWith("gemini-3.5-flash") ||
    lower.startsWith("gemini-3.6-flash") ||
    lower.startsWith("gemini-3.1-flash-lite")
  ) {
    return { thinkingLevel: "MINIMAL" };
  }
  if (
    lower.startsWith("gemini-3.7-flash") ||
    lower.startsWith("gemini-3.8-flash") ||
    lower === "gemini-flash-latest"
  ) {
    return { thinkingLevel: "LOW" };
  }
  return undefined;
}

function isRetryableStatus(status: number): boolean {
  return status === 429 || status === 500 || status === 502 || status === 503 || status === 504;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function stripJsonCodeFence(text: string): string {
  const trimmed = text.trim();
  if (trimmed.startsWith("```")) {
    return trimmed
      .replace(/^```(?:json)?\s*/i, "")
      .replace(/\s*```$/, "")
      .trim();
  }
  return trimmed;
}

function buildGeminiPrompt(
  candidates: RssCandidate[],
  editorialFocus: string | null,
  hktDate: string,
  recentTitles: string[],
): string {
  const focusInstruction = editorialFocus
    ? `【本期編輯焦點】：請優先圍繞「${editorialFocus}」挑選最相關的香港新聞，並將原創冷知識扣連此主題。`
    : "【常規編輯原則】：請均衡涵蓋香港教育升學、親子活動與學界賽事／運動員成就。";

  const candidateLines = candidates
    .map(
      (item) =>
        `[${item.index}] (${item.topic}) 標題：${item.title}｜來源：${item.sourceName}｜時間：${item.pubDate || "近期"}`,
    )
    .join("\n");

  const dedupTitles = recentTitles.slice(0, MAX_HISTORY_TITLES_IN_PROMPT);
  const recentHistoryBlock =
    dedupTitles.length > 0
      ? [
          "",
          "【過去 14 天已收錄之快訊標題（跨日防重複清單）】：",
          "以下新聞事件或冷知識主題已於過去 14 天收錄。即使候選清單中出現不同媒體對**同一新聞事件、同一政策公布、同一比賽或同一活動**的轉載或後續報道，一律**不得重複挑選**；原創冷知識亦不得與以下既定冷知識撞題：",
          ...dedupTitles.map((title) => `- ${title}`),
        ].join("\n")
      : "";

  return [
    `你是「沐智星球親子平台 (Muse Planet)」的資深香港親子教育編輯。今天是香港時間 ${hktDate}。`,
    focusInstruction,
    "",
    "請根據以下香港 Google News RSS 候選清單，完成兩項任務並嚴格輸出純 JSON（不可加任何額外說明文字）：",
    "1. **嚴選 4 則真實新聞**（news 陣列，剛好 4 則，不可重複 `candidate_index`，且 4 則之間亦不可屬於同一事件）：",
    "   - 必須從下方候選清單中挑選對香港家長具參考價值的真實新聞（排除八卦、暴力、廣告、重複報導）。",
    "   - 必須嚴格避開「過去 14 天已收錄之快訊標題」涵蓋的相同新聞事件（即使來自不同媒體）。",
    "   - `candidate_index` 必須對應清單編號；`title` 用清晰自然的香港繁體中文呈現重點。",
    "   - `summary` 必須是 **70 至 92 個繁體中文字元**（嚴格介於 60–100 字元內，純文字無換行），客觀摘要事實，絕不可捏造原文未提及的數據或機構。",
    "2. **撰寫 1 則原創親子／教育冷知識**（trivia 物件）：",
    "   - `title` 必須包含「冷知識」字眼（例如「親子冷知識：…」或「學習冷知識：…」），溫和有趣、貼近香港家長與孩子日常，且不可與過去 14 天的冷知識撞題。",
    "   - `summary` 必須是 **70 至 92 個繁體中文字元**（嚴格介於 60–100 字元內，純文字無換行），分享具普遍教育／生活常識基礎的小知識；**嚴禁捏造具體百分比數據、虛構大學或研究機構名稱**。",
    "",
    "輸出 JSON 格式如下：",
    '{ "news": [{ "candidate_index": 1, "title": "...", "summary": "...", "source_name": "..." }], "trivia": { "title": "親子冷知識：...", "summary": "..." } }',
    recentHistoryBlock,
    "",
    "候選新聞清單：",
    candidateLines,
  ].join("\n");
}

function validateAndBuildItems(
  rawText: string,
  candidates: RssCandidate[],
): GeneratedDailyItem[] {
  const parsedJson = JSON.parse(stripJsonCodeFence(rawText)) as unknown;
  const parsed = geminiPayloadSchema.parse(parsedJson);

  const candidateByIndex = new Map(candidates.map((item) => [item.index, item]));
  const usedIndices = new Set<number>();
  const items: GeneratedDailyItem[] = [];

  for (const news of parsed.news) {
    if (usedIndices.has(news.candidate_index)) {
      throw new Error(`Gemini 回傳了重複的 candidate_index: ${news.candidate_index}`);
    }
    const candidate = candidateByIndex.get(news.candidate_index);
    if (!candidate) {
      throw new Error(`Gemini 回傳了不存在的 candidate_index: ${news.candidate_index}`);
    }

    const normalizedSummary = normalizeSummaryLength(news.summary);
    if (!normalizedSummary) {
      throw new Error(
        `新聞摘要長度不足 60 字元（目前 ${Array.from(news.summary.trim()).length} 字元）`,
      );
    }

    usedIndices.add(news.candidate_index);
    items.push({
      kind: "news",
      category: "daily_news",
      title: news.title.slice(0, 200),
      summary: normalizedSummary,
      source_name: (candidate.sourceName || news.source_name || "香港新聞媒體").slice(
        0,
        120,
      ),
      source_url: candidate.link,
    });
  }

  const triviaSummary = normalizeSummaryLength(parsed.trivia.summary);
  if (!triviaSummary) {
    throw new Error(
      `冷知識摘要長度不足 60 字元（目前 ${Array.from(parsed.trivia.summary.trim()).length} 字元）`,
    );
  }

  const triviaTitle = parsed.trivia.title.includes("冷知識")
    ? parsed.trivia.title
    : `親子冷知識：${parsed.trivia.title}`;

  items.push({
    kind: "trivia",
    category: "daily_news",
    title: triviaTitle.slice(0, 200),
    summary: triviaSummary,
    source_name: ORIGINAL_SOURCE_NAME,
    source_url: ORIGINAL_SOURCE_URL,
  });

  return items;
}

export async function runGeminiJsonWithValidation<T>(params: {
  prompt: string;
  logTag: string;
  validate: (rawText: string) => T;
}): Promise<{ data: T; modelUsed: string }> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY 尚未設定。");
  }

  const models = getGeminiModelChain();
  const attemptErrors: string[] = [];
  const deadline = Date.now() + GEMINI_TOTAL_BUDGET_MS;

  for (const model of models) {
    if (deadline - Date.now() < 3_000) {
      attemptErrors.push(`${model}: skipped (total timeout budget exhausted)`);
      break;
    }

    const thinkingConfig = buildThinkingConfig(model);

    for (let attempt = 1; attempt <= GEMINI_MAX_ATTEMPTS_PER_MODEL; attempt += 1) {
      const remainingMs = deadline - Date.now();
      if (remainingMs < 3_000) {
        attemptErrors.push(`${model} attempt ${attempt}: skipped (total timeout budget exhausted)`);
        break;
      }

      const attemptTimeoutMs = Math.min(GEMINI_TIMEOUT_MS, remainingMs);

      try {
        const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;
        const generationConfig: Record<string, unknown> = {
          temperature: 0.35,
          responseMimeType: "application/json",
        };
        if (thinkingConfig) {
          generationConfig.thinkingConfig = thinkingConfig;
        }

        const response = await fetch(endpoint, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "X-goog-api-key": apiKey,
          },
          body: JSON.stringify({
            contents: [{ parts: [{ text: params.prompt }] }],
            generationConfig,
          }),
          cache: "no-store",
          signal: AbortSignal.timeout(attemptTimeoutMs),
        });

        if (!response.ok) {
          const errorBody = await response.text().catch(() => "");
          console.error(`[${params.logTag}] Gemini API error response`, {
            model,
            attempt,
            status: response.status,
            endpoint,
            body: errorBody,
          });
          const compactBody = errorBody.replace(/\s+/g, " ").trim();
          const errorTag = compactBody
            ? `${model} attempt ${attempt}: HTTP ${response.status} - ${compactBody}`
            : `${model} attempt ${attempt}: HTTP ${response.status}`;
          attemptErrors.push(errorTag);

          if (
            isRetryableStatus(response.status) &&
            attempt < GEMINI_MAX_ATTEMPTS_PER_MODEL &&
            deadline - Date.now() > GEMINI_RETRY_DELAY_MS + 3_000
          ) {
            await sleep(GEMINI_RETRY_DELAY_MS);
            continue;
          }
          break;
        }

        const rawBody = await response.text();
        let payload: {
          candidates?: Array<{
            content?: { parts?: Array<{ text?: string }> };
          }>;
        };
        try {
          payload = JSON.parse(rawBody) as typeof payload;
        } catch {
          console.error(`[${params.logTag}] Gemini API non-JSON response`, {
            model,
            attempt,
            status: response.status,
            endpoint,
            body: rawBody,
          });
          throw new Error(`Invalid JSON response: ${rawBody}`);
        }

        const rawText = payload.candidates?.[0]?.content?.parts
          ?.map((part) => part.text ?? "")
          .join("")
          .trim();

        if (!rawText) {
          console.error(`[${params.logTag}] Gemini API empty text response`, {
            model,
            attempt,
            endpoint,
            body: rawBody,
          });
          const compactBody = rawBody.replace(/\s+/g, " ").trim();
          attemptErrors.push(
            compactBody
              ? `${model} attempt ${attempt}: empty response - ${compactBody}`
              : `${model} attempt ${attempt}: empty response`,
          );
          if (
            attempt < GEMINI_MAX_ATTEMPTS_PER_MODEL &&
            deadline - Date.now() > GEMINI_RETRY_DELAY_MS + 3_000
          ) {
            await sleep(GEMINI_RETRY_DELAY_MS);
            continue;
          }
          break;
        }

        const data = params.validate(rawText);
        return { data, modelUsed: model };
      } catch (error) {
        const message = error instanceof Error ? error.message : "unknown_error";
        const isTimeout =
          error instanceof Error &&
          (error.name === "TimeoutError" || error.name === "AbortError");
        console.error(`[${params.logTag}] Gemini API attempt failed`, {
          model,
          attempt,
          isTimeout,
          message,
        });
        attemptErrors.push(`${model} attempt ${attempt}: ${message}`);
        if (isTimeout) {
          break;
        }
        if (
          attempt < GEMINI_MAX_ATTEMPTS_PER_MODEL &&
          deadline - Date.now() > GEMINI_RETRY_DELAY_MS + 3_000
        ) {
          await sleep(GEMINI_RETRY_DELAY_MS);
          continue;
        }
      }
    }
  }

  throw new Error(`所有 Gemini 模型重試皆失敗：${attemptErrors.slice(-6).join(" | ")}`);
}

export async function generateDailyNewsItems(
  hktDate: string,
): Promise<GenerationResult> {
  const editorialFocus = process.env.EDITORIAL_FOCUS?.trim() || null;

  // Layer 1: Query past 14 days of daily_news (source_url + title) from Supabase before calling Gemini.
  const recentHistory = await fetchRecentDailyNewsHistory(DEDUP_HISTORY_DAYS);

  // Layer 2: Programmatically filter RSS candidates with duplicate URLs or heavily overlapping titles.
  const { candidates, filteredDuplicateCount } = await fetchHongKongNewsCandidates(
    editorialFocus,
    recentHistory,
  );

  // Layer 3: Inject past 14-day titles into the Gemini prompt to prevent cross-outlet event repeats.
  const prompt = buildGeminiPrompt(
    candidates,
    editorialFocus,
    hktDate,
    recentHistory.titles,
  );

  const { data: items, modelUsed } = await runGeminiJsonWithValidation({
    prompt,
    logTag: "daily-news-cron",
    validate: (rawText) => validateAndBuildItems(rawText, candidates),
  });

  return {
    items,
    modelUsed,
    rssCandidateCount: candidates.length,
    recentHistoryCount: recentHistory.titles.length,
    filteredDuplicateCount,
    editorialFocus,
  };
}

export function escapeHtml(input: string): string {
  return input
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export async function sendApprovalNotificationEmail(params: {
  hktDate: string;
  items: GeneratedDailyItem[];
  modelUsed: string;
  editorialFocus: string | null;
}): Promise<EmailNotificationResult> {
  const to = process.env.NOTIFY_EMAIL_TO?.trim() || DEFAULT_NOTIFY_EMAIL;
  const from = process.env.NOTIFY_EMAIL_FROM?.trim() || DEFAULT_FROM_EMAIL;
  const resendApiKey = process.env.RESEND_API_KEY?.trim();

  if (!resendApiKey) {
    return {
      sent: false,
      provider: "resend",
      to,
      reason: "RESEND_API_KEY 尚未設定，已跳過寄信。",
    };
  }

  const siteUrl = (
    process.env.NEXT_PUBLIC_SITE_URL?.trim() || "https://www.muse-planet.com"
  ).replace(/\/+$/, "");
  const adminUrl = `${siteUrl}/admin`;

  const listHtml = params.items
    .map(
      (item, index) => `
        <li style="margin-bottom: 12px; line-height: 1.6;">
          <strong>${index + 1}. ${escapeHtml(item.title)}</strong>
          <span style="color: #64748b; font-size: 13px;">（來源：${escapeHtml(item.source_name)}）</span><br />
          <span style="color: #334155; font-size: 14px;">${escapeHtml(item.summary)}</span>
        </li>`,
    )
    .join("");

  const focusNote = params.editorialFocus
    ? `<p style="color: #2d5a27; font-size: 14px;"><strong>本期編輯焦點：</strong>${escapeHtml(params.editorialFocus)}</p>`
    : "";

  const html = `
    <div style="font-family: 'Noto Sans TC', 'PingFang TC', sans-serif; color: #1e293b; max-width: 640px; margin: 0 auto; padding: 20px;">
      <h2 style="color: #2d5a27; margin-top: 0;">沐智星球今日快訊草稿已生成（${escapeHtml(params.hktDate)}）</h2>
      <p style="font-size: 14px; color: #475569;">
        系統已自動寫入 <strong>${params.items.length} 則</strong> <code>daily_news</code> 草稿（預設為 <code>draft</code> 且前台隱藏，24 小時後到期）。請前往後台審閱並開啟顯示：
      </p>
      ${focusNote}
      <p style="margin: 20px 0;">
        <a href="${escapeHtml(adminUrl)}" style="display: inline-block; background: #2d5a27; color: #ffffff; text-decoration: none; padding: 10px 20px; border-radius: 999px; font-weight: 600;">
          前往後台審批 (/admin)
        </a>
      </p>
      <ol style="padding-left: 20px;">${listHtml}</ol>
      <hr style="border: 0; border-top: 1px solid #e2e8f0; margin: 24px 0;" />
      <p style="font-size: 12px; color: #94a3b8;">
        由沐智星球每日快訊排程自動發送（使用模型：${escapeHtml(params.modelUsed)}）。
      </p>
    </div>
  `;

  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${resendApiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from,
        to: [to],
        subject: `【沐智星球】${params.hktDate} 今日快訊草稿已就緒（共 ${params.items.length} 則待審批）`,
        html,
      }),
      cache: "no-store",
      signal: AbortSignal.timeout(RESEND_TIMEOUT_MS),
    });

    if (!response.ok) {
      return {
        sent: false,
        provider: "resend",
        to,
        reason: `Resend API HTTP ${response.status}`,
      };
    }

    const data = (await response.json()) as { id?: string };
    return {
      sent: true,
      provider: "resend",
      to,
      id: data.id,
    };
  } catch (error) {
    return {
      sent: false,
      provider: "resend",
      to,
      reason: error instanceof Error ? error.message : "email_request_failed",
    };
  }
}
