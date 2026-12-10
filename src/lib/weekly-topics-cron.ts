import "server-only";

import { z } from "zod";
import {
  DEFAULT_FROM_EMAIL,
  DEFAULT_NOTIFY_EMAIL,
  escapeHtml,
  isTitleHighlyOverlapping,
  normalizeSummaryLength,
  ORIGINAL_SOURCE_NAME,
  RESEND_TIMEOUT_MS,
  runGeminiJsonWithValidation,
  stripJsonCodeFence,
  type EmailNotificationResult,
} from "@/lib/daily-news-cron";
import {
  createSupabaseAdminClient,
  isSupabaseAdminConfigured,
} from "@/lib/supabase/admin";
import { TOPICS } from "@/lib/topics";

export type WeeklyTopicCategory = "weekly_topic" | "study_skill" | "health_tip";

export type GeneratedWeeklyTopicItem = {
  category: WeeklyTopicCategory;
  topicTitle: string;
  title: string;
  summary: string;
  source_name: string;
  source_url: string;
};

export type WeeklyTopicsGenerationResult = {
  items: GeneratedWeeklyTopicItem[];
  modelUsed: string;
  recentPublishedCount: number;
};

type TopicTrackSpec = {
  category: WeeklyTopicCategory;
  topicTitle: string;
  slug: "education-paths" | "study-skills" | "health-tips";
  guidance: string;
};

const TOPIC_TRACKS: readonly TopicTrackSpec[] = [
  {
    category: "weekly_topic",
    topicTitle: "升學遊學",
    slug: "education-paths",
    guidance:
      "聚焦香港幼稚園／小一／升中／DSE 選科規劃、校園開放日觀察、面試準備或暑期／海外遊學評估建議；提醒實際安排以教育局及學校最新公布為準。",
  },
  {
    category: "study_skill",
    topicTitle: "學習技巧",
    slug: "study-skills",
    guidance:
      "聚焦具體可落地的兒童學習策略（例如專注力管理、筆記整理、中英文閱讀／寫作／默書方法、時間規劃或考前減壓複習）。",
  },
  {
    category: "health_tip",
    topicTitle: "健康 Tips",
    slug: "health-tips",
    guidance:
      "聚焦香港學童身心健康、護眼、睡眠作息、均衡飲食、運動習慣或親子情緒溝通；僅提供一般日常保健與生活參考，絕不作醫療診斷或處方建議。",
  },
] as const;

const RECENT_TOPIC_CATEGORIES = [
  "weekly_topic",
  "study_skill",
  "health_tip",
  "parenting_eq",
] as const;

const DEDUP_TOPIC_DAYS = 30;
const MAX_RECENT_TITLES_IN_PROMPT = 60;

const weeklyTopicsPayloadSchema = z.object({
  articles: z
    .array(
      z.object({
        category: z.enum(["weekly_topic", "study_skill", "health_tip"]),
        title: z.string().trim().min(6).max(200),
        summary: z.string().trim().min(20).max(260),
      }),
    )
    .length(3),
});

export async function fetchRecentPublishedTopicTitles(
  days = DEDUP_TOPIC_DAYS,
): Promise<string[]> {
  const titles: string[] = [];
  const seen = new Set<string>();

  const pushUnique = (raw: string) => {
    const clean = raw.trim();
    if (!clean) return;
    const key = clean.toLocaleLowerCase("zh-HK");
    if (!seen.has(key)) {
      seen.add(key);
      titles.push(clean);
    }
  };

  if (isSupabaseAdminConfigured()) {
    try {
      const supabase = createSupabaseAdminClient();
      const sinceIso = new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString();
      const { data, error } = await supabase
        .from("contents")
        .select("title")
        .in("category", [...RECENT_TOPIC_CATEGORIES])
        .eq("status", "published")
        .gte("created_at", sinceIso)
        .order("created_at", { ascending: false })
        .limit(120);

      if (error) {
        console.error("[weekly-topics-cron] Failed to query 30-day published topic titles", {
          code: error.code,
        });
      } else {
        for (const row of data ?? []) {
          if (typeof row.title === "string") {
            pushUnique(row.title);
          }
        }
      }
    } catch (error) {
      console.error("[weekly-topics-cron] Exception querying 30-day published topic titles", {
        message: error instanceof Error ? error.message : "unknown_error",
      });
    }
  }

  return titles;
}

function getStaticTopicGuideTitles(): string[] {
  return TOPICS.flatMap((topic) => topic.articles.map((article) => article.title));
}

function buildWeeklyTopicsPrompt(
  hktDate: string,
  avoidTitles: string[],
): string {
  const trackLines = TOPIC_TRACKS.map(
    (track, index) =>
      `${index + 1}. \`category\`: "${track.category}"（板塊：${track.topicTitle}）— ${track.guidance}`,
  ).join("\n");

  const dedupTitles = avoidTitles.slice(0, MAX_RECENT_TITLES_IN_PROMPT);
  const avoidBlock =
    dedupTitles.length > 0
      ? [
          "",
          "【既有與過去 30 天已發布之專題標題（嚴禁重複或換字重寫相同主題）】：",
          ...dedupTitles.map((title) => `- ${title}`),
        ].join("\n")
      : "";

  return [
    `你是「沐智星球親子平台 (Muse Planet)」的資深香港親子教育專欄主編。今天是香港時間 ${hktDate}。`,
    "",
    "請為本週的三大主題板塊各撰寫 **恰好 1 篇** 原創、務實、貼近香港家庭日常的精選文章（共 3 篇），並嚴格輸出純 JSON（不可加任何額外說明文字）：",
    trackLines,
    "",
    "撰寫規範：",
    "- 所有文字必須使用自然流暢的香港繁體中文（書面語，語氣溫和、踏實、有同理心，不製造焦慮）。",
    "- 每篇 `title` 清晰吸引，長度約 14 至 36 字，且必須避開下方既有與過去 30 天已發布之主題。",
    "- 每篇 `summary` 必須是 **70 至 92 個繁體中文字元**（嚴格介於 60–100 字元內，純文字無換行），精準交代核心做法與家長可即時嘗試的一小步。",
    "- **嚴禁捏造具體百分比數據、虛構大學／研究機構名稱或特定年份的未確認官方政策日期**。",
    "- 「健康 Tips」文章必須維持一般生活保健與親子溝通角度，不可作醫療診斷。",
    "",
    "輸出 JSON 格式如下：",
    '{ "articles": [{ "category": "weekly_topic", "title": "...", "summary": "..." }, { "category": "study_skill", "title": "...", "summary": "..." }, { "category": "health_tip", "title": "...", "summary": "..." }] }',
    avoidBlock,
  ].join("\n");
}

function validateAndBuildWeeklyItems(
  rawText: string,
  avoidTitles: string[],
): GeneratedWeeklyTopicItem[] {
  const parsedJson = JSON.parse(stripJsonCodeFence(rawText)) as unknown;
  const parsed = weeklyTopicsPayloadSchema.parse(parsedJson);

  const siteOrigin = (
    process.env.NEXT_PUBLIC_SITE_URL?.trim() || "https://www.muse-planet.com"
  ).replace(/\/+$/, "");

  const byCategory = new Map<WeeklyTopicCategory, (typeof parsed.articles)[number]>();
  for (const article of parsed.articles) {
    if (byCategory.has(article.category)) {
      throw new Error(`Gemini 回傳了重複的專題分類：${article.category}`);
    }
    byCategory.set(article.category, article);
  }

  const items: GeneratedWeeklyTopicItem[] = [];
  for (const track of TOPIC_TRACKS) {
    const article = byCategory.get(track.category);
    if (!article) {
      throw new Error(`Gemini 缺少主題分類：${track.category}`);
    }

    if (avoidTitles.some((existing) => isTitleHighlyOverlapping(article.title, existing))) {
      throw new Error(`Gemini 生成的「${track.topicTitle}」標題與既有專題高度重疊：${article.title}`);
    }

    const normalizedSummary = normalizeSummaryLength(article.summary);
    if (!normalizedSummary) {
      throw new Error(
        `「${track.topicTitle}」摘要長度不足 60 字元（目前 ${Array.from(article.summary.trim()).length} 字元）`,
      );
    }

    items.push({
      category: track.category,
      topicTitle: track.topicTitle,
      title: article.title.slice(0, 200),
      summary: normalizedSummary,
      source_name: ORIGINAL_SOURCE_NAME,
      source_url: `${siteOrigin}/topics/${track.slug}`,
    });
  }

  return items;
}

export async function generateWeeklyTopicItems(
  hktDate: string,
): Promise<WeeklyTopicsGenerationResult> {
  const recentPublishedTitles = await fetchRecentPublishedTopicTitles(DEDUP_TOPIC_DAYS);
  const avoidTitles = Array.from(
    new Set([...recentPublishedTitles, ...getStaticTopicGuideTitles()]),
  );

  const prompt = buildWeeklyTopicsPrompt(hktDate, avoidTitles);
  const { data: items, modelUsed } = await runGeminiJsonWithValidation({
    prompt,
    logTag: "weekly-topics-cron",
    validate: (rawText) => validateAndBuildWeeklyItems(rawText, avoidTitles),
  });

  return {
    items,
    modelUsed,
    recentPublishedCount: recentPublishedTitles.length,
  };
}

export async function sendWeeklyTopicsApprovalEmail(params: {
  hktDate: string;
  items: GeneratedWeeklyTopicItem[];
  modelUsed: string;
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
        <li style="margin-bottom: 14px; line-height: 1.65;">
          <span style="display: inline-block; background: #eaf4ec; color: #2d5a27; font-size: 12px; font-weight: 700; padding: 2px 8px; border-radius: 999px; margin-right: 6px;">
            ${escapeHtml(item.topicTitle)}
          </span>
          <strong>${index + 1}. ${escapeHtml(item.title)}</strong><br />
          <span style="color: #334155; font-size: 14px;">${escapeHtml(item.summary)}</span>
        </li>`,
    )
    .join("");

  const html = `
    <div style="font-family: 'Noto Sans TC', 'PingFang TC', sans-serif; color: #1e293b; max-width: 640px; margin: 0 auto; padding: 20px;">
      <h2 style="color: #2d5a27; margin-top: 0;">沐智星球每週三大主題草稿已生成（${escapeHtml(params.hktDate)}）</h2>
      <p style="font-size: 14px; color: #475569;">
        系統已為「升學遊學」、「學習技巧」與「健康 Tips」各自動生成 1 篇原創實用文章（共 <strong>${params.items.length} 篇</strong>，預設為 <code>draft</code> 且前台隱藏）。請前往後台審閱並一鍵發布：
      </p>
      <p style="margin: 20px 0;">
        <a href="${escapeHtml(adminUrl)}" style="display: inline-block; background: #2d5a27; color: #ffffff; text-decoration: none; padding: 10px 20px; border-radius: 999px; font-weight: 600;">
          前往後台審批 (/admin)
        </a>
      </p>
      <ol style="padding-left: 20px;">${listHtml}</ol>
      <hr style="border: 0; border-top: 1px solid #e2e8f0; margin: 24px 0;" />
      <p style="font-size: 12px; color: #94a3b8;">
        由沐智星球每週主題自動更新排程發送（使用模型：${escapeHtml(params.modelUsed)}）。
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
        subject: `【沐智星球】${params.hktDate} 每週三大主題草稿已就緒（共 ${params.items.length} 篇待審批）`,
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
