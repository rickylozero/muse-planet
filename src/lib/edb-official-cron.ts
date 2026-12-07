import "server-only";

import { z } from "zod";
import {
  buildGoogleNewsRssUrl,
  DEFAULT_FROM_EMAIL,
  DEFAULT_NOTIFY_EMAIL,
  escapeHtml,
  normalizeSummaryLength,
  parseRssItems,
  RESEND_TIMEOUT_MS,
  RSS_TIMEOUT_MS,
  runGeminiJsonWithValidation,
  stripJsonCodeFence,
  type EmailNotificationResult,
  type RssCandidate,
} from "@/lib/daily-news-cron";

const MAX_EDB_CANDIDATES = 24;
const MAX_EDB_ITEMS_PER_RUN = 3;

export type GeneratedEdbItem = {
  category: "edb_official";
  title: string;
  summary: string;
  source_name: string;
  source_url: string;
};

export type EdbGenerationResult = {
  items: GeneratedEdbItem[];
  modelUsed: string | null;
  rssCandidateCount: number;
};

type EdbFeedSource = {
  topic: string;
  url: string;
  defaultSourceName?: string;
  baseUrl?: string;
  limit: number;
};

export async function fetchEdbOfficialCandidates(options?: {
  existingUrls?: Set<string>;
  existingTitles?: Set<string>;
}): Promise<RssCandidate[]> {
  const feeds: EdbFeedSource[] = [
    {
      topic: "香港教育局最新消息",
      url: "https://www.edb.gov.hk/tc/whats_new_rss.xml",
      defaultSourceName: "香港教育局",
      baseUrl: "https://www.edb.gov.hk",
      limit: 10,
    },
    {
      topic: "香港教育局新聞公報",
      url: "https://www.edb.gov.hk/tc/press_release_rss.xml",
      defaultSourceName: "香港教育局新聞公報",
      baseUrl: "https://www.edb.gov.hk",
      limit: 10,
    },
    {
      topic: "教育局及升學官方公告",
      url: buildGoogleNewsRssUrl(
        "香港 (教育局 OR 考評局 OR 小一入學 OR 中一派位 OR 幼稚園收生 OR 升學資訊) when:7d",
      ),
      limit: 8,
    },
    {
      topic: "重要教育政策與資助通告",
      url: buildGoogleNewsRssUrl(
        "香港 (教育政策 OR 學校通告 OR 學生津貼 OR 資助計劃 OR DSE OR 聯招) when:7d",
      ),
      limit: 8,
    },
  ];

  const results = await Promise.allSettled(
    feeds.map(async (feed) => {
      const response = await fetch(feed.url, {
        headers: {
          "User-Agent": "MusePlanetEdbBot/1.0 (+https://www.muse-planet.com)",
          Accept: "application/rss+xml, application/xml, text/xml",
        },
        cache: "no-store",
        signal: AbortSignal.timeout(RSS_TIMEOUT_MS),
      });

      if (!response.ok) {
        throw new Error(`RSS HTTP ${response.status} for ${feed.topic}`);
      }

      const xml = await response.text();
      return parseRssItems(xml, feed.topic, {
        defaultSourceName: feed.defaultSourceName,
        baseUrl: feed.baseUrl,
      }).slice(0, feed.limit);
    }),
  );

  const seenLinks = new Set<string>(options?.existingUrls ?? []);
  const seenTitles = new Set<string>(options?.existingTitles ?? []);
  const merged: RssCandidate[] = [];

  for (const result of results) {
    if (result.status !== "fulfilled") continue;
    for (const item of result.value) {
      const normalizedTitle = item.title.toLocaleLowerCase("zh-HK");
      if (seenLinks.has(item.link) || seenTitles.has(normalizedTitle)) {
        continue;
      }
      seenLinks.add(item.link);
      seenTitles.add(normalizedTitle);
      merged.push({
        ...item,
        index: merged.length + 1,
      });
      if (merged.length >= MAX_EDB_CANDIDATES) break;
    }
    if (merged.length >= MAX_EDB_CANDIDATES) break;
  }

  return merged;
}

const edbPayloadSchema = z.object({
  items: z
    .array(
      z.object({
        candidate_index: z.number().int().positive(),
        title: z.string().trim().min(4).max(200),
        summary: z.string().trim().min(10).max(240),
        source_name: z.string().trim().min(1).max(120).optional(),
      }),
    )
    .min(1)
    .max(MAX_EDB_ITEMS_PER_RUN),
});

function buildEdbGeminiPrompt(
  candidates: RssCandidate[],
  hktDate: string,
  maxItems: number,
): string {
  const candidateLines = candidates
    .map(
      (item) =>
        `[${item.index}] (${item.topic}) 標題：${item.title}｜來源：${item.sourceName}｜時間：${item.pubDate || "近期"}`,
    )
    .join("\n");

  return [
    `你是「沐智星球親子平台 (Muse Planet)」的香港教育政策與升學資訊編輯。今天是香港時間 ${hktDate}。`,
    "",
    `請從以下香港教育局官方 RSS 及升學教育公告候選清單中，挑選 1 至 ${maxItems} 則對香港家長最具實質參考價值的官方公告或重要升學消息，並嚴格輸出純 JSON（不可加任何額外說明文字）：`,
    "- 優先挑選「香港教育局」官方發布、小一／中一／幼稚園收生安排、DSE／聯招日程、學生津貼或資助、學校重要通告等。",
    "- 排除廣告、八卦、重複報導、純人事變動或與家長無關的招標公告。",
    "- `candidate_index` 必須對應清單編號且不可重複；`title` 以清晰自然的香港繁體中文呈現重點。",
    "- `summary` 必須是 **70 至 92 個繁體中文字元**（嚴格介於 60–100 字元內，純文字無換行），簡明扼要交代公告重點，並在句尾附上一句實用家長提醒／貼士（例如留意截止日期或備妥文件）；絕不可捏造原文未提及的日期、金額或機構。",
    "",
    "輸出 JSON 格式如下：",
    '{ "items": [{ "candidate_index": 1, "title": "...", "summary": "...", "source_name": "香港教育局" }] }',
    "",
    "候選公告清單：",
    candidateLines,
  ].join("\n");
}

function validateAndBuildEdbItems(
  rawText: string,
  candidates: RssCandidate[],
): GeneratedEdbItem[] {
  const parsedJson = JSON.parse(stripJsonCodeFence(rawText)) as unknown;
  const parsed = edbPayloadSchema.parse(parsedJson);

  const candidateByIndex = new Map(candidates.map((item) => [item.index, item]));
  const usedIndices = new Set<number>();
  const items: GeneratedEdbItem[] = [];

  for (const entry of parsed.items) {
    if (usedIndices.has(entry.candidate_index)) {
      throw new Error(`Gemini 回傳了重複的 candidate_index: ${entry.candidate_index}`);
    }
    const candidate = candidateByIndex.get(entry.candidate_index);
    if (!candidate) {
      throw new Error(`Gemini 回傳了不存在的 candidate_index: ${entry.candidate_index}`);
    }

    const normalizedSummary = normalizeSummaryLength(entry.summary);
    if (!normalizedSummary) {
      throw new Error(
        `焦點資訊摘要長度不足 60 字元（目前 ${Array.from(entry.summary.trim()).length} 字元）`,
      );
    }

    usedIndices.add(entry.candidate_index);
    items.push({
      category: "edb_official",
      title: entry.title.slice(0, 200),
      summary: normalizedSummary,
      source_name: (candidate.sourceName || entry.source_name || "香港教育局").slice(
        0,
        120,
      ),
      source_url: candidate.link,
    });
  }

  return items;
}

export async function generateEdbOfficialItems(
  hktDate: string,
  options?: {
    existingUrls?: Set<string>;
    existingTitles?: Set<string>;
  },
): Promise<EdbGenerationResult> {
  const candidates = await fetchEdbOfficialCandidates(options);
  if (candidates.length === 0) {
    return {
      items: [],
      modelUsed: null,
      rssCandidateCount: 0,
    };
  }

  const maxItems = Math.min(MAX_EDB_ITEMS_PER_RUN, candidates.length);
  const prompt = buildEdbGeminiPrompt(candidates, hktDate, maxItems);

  const { data: items, modelUsed } = await runGeminiJsonWithValidation({
    prompt,
    logTag: "edb-official-cron",
    validate: (rawText) => validateAndBuildEdbItems(rawText, candidates),
  });

  return {
    items,
    modelUsed,
    rssCandidateCount: candidates.length,
  };
}

export async function sendEdbApprovalNotificationEmail(params: {
  hktDate: string;
  items: GeneratedEdbItem[];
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
        <li style="margin-bottom: 12px; line-height: 1.6;">
          <strong>${index + 1}. ${escapeHtml(item.title)}</strong>
          <span style="color: #64748b; font-size: 13px;">（來源：${escapeHtml(item.source_name)}）</span><br />
          <span style="color: #334155; font-size: 14px;">${escapeHtml(item.summary)}</span>
        </li>`,
    )
    .join("");

  const html = `
    <div style="font-family: 'Noto Sans TC', 'PingFang TC', sans-serif; color: #1e293b; max-width: 640px; margin: 0 auto; padding: 20px;">
      <h2 style="color: #2d5a27; margin-top: 0;">沐智星球「焦點資訊」草稿已生成（${escapeHtml(params.hktDate)}）</h2>
      <p style="font-size: 14px; color: #475569;">
        系統已自動寫入 <strong>${params.items.length} 則</strong> <code>edb_official</code> 焦點資訊草稿（預設為 <code>draft</code> 且前台隱藏）。請前往後台核准發布並開啟顯示：
      </p>
      <p style="margin: 20px 0;">
        <a href="${escapeHtml(adminUrl)}" style="display: inline-block; background: #2d5a27; color: #ffffff; text-decoration: none; padding: 10px 20px; border-radius: 999px; font-weight: 600;">
          前往後台審批 (/admin)
        </a>
      </p>
      <ol style="padding-left: 20px;">${listHtml}</ol>
      <hr style="border: 0; border-top: 1px solid #e2e8f0; margin: 24px 0;" />
      <p style="font-size: 12px; color: #94a3b8;">
        由沐智星球焦點資訊排程自動發送（使用模型：${escapeHtml(params.modelUsed)}）。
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
        subject: `【沐智星球】${params.hktDate} 焦點資訊草稿已就緒（共 ${params.items.length} 則待審批）`,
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
