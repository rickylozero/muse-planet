import { timingSafeEqual } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import {
  generateDailyNewsItems,
  getHongKongDayRange,
  sendApprovalNotificationEmail,
} from "@/lib/daily-news-cron";
import {
  createSupabaseAdminClient,
  isSupabaseAdminConfigured,
} from "@/lib/supabase/admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

function json(body: unknown, status = 200): NextResponse {
  return NextResponse.json(body, {
    status,
    headers: {
      "Cache-Control": "no-store, max-age=0",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

function isAuthorizedCronRequest(request: NextRequest, expectedSecret: string): boolean {
  const authHeader = request.headers.get("authorization");
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return false;
  }

  const providedToken = authHeader.slice("Bearer ".length).trim();
  if (!providedToken) return false;

  const providedBuf = Buffer.from(providedToken, "utf8");
  const expectedBuf = Buffer.from(expectedSecret, "utf8");

  return (
    providedBuf.byteLength === expectedBuf.byteLength &&
    timingSafeEqual(providedBuf, expectedBuf)
  );
}

async function handleCronRequest(request: NextRequest): Promise<NextResponse> {
  const startedAt = Date.now();
  const cronSecret = process.env.CRON_SECRET?.trim();
  if (!cronSecret) {
    return json(
      { error: "cron_not_configured", message: "CRON_SECRET 尚未設定。" },
      503,
    );
  }

  if (!isAuthorizedCronRequest(request, cronSecret)) {
    return json(
      { error: "unauthorized", message: "無效的 CRON_SECRET 授權標頭。" },
      401,
    );
  }

  const dryRun = request.nextUrl.searchParams.get("dryRun") === "true";
  const hktDay = getHongKongDayRange();

  if (!dryRun && !isSupabaseAdminConfigured()) {
    return json(
      {
        error: "database_not_configured",
        message: "SUPABASE_URL 或 SUPABASE_SECRET_KEY 尚未設定。",
      },
      503,
    );
  }

  // Anti-duplication check (Hong Kong time) before calling Gemini
  if (!dryRun) {
    try {
      const supabase = createSupabaseAdminClient();
      const { count, error } = await supabase
        .from("contents")
        .select("id", { count: "exact", head: true })
        .eq("category", "daily_news")
        .gte("created_at", hktDay.startIso)
        .lte("created_at", hktDay.endIso);

      if (error) {
        console.error("[cron/daily-news] Duplicate check failed", { code: error.code });
        return json(
          { error: "database_query_failed", message: "檢查今日快訊記錄時發生錯誤。" },
          503,
        );
      }

      if ((count ?? 0) > 0) {
        return json({
          ok: true,
          skipped: true,
          reason: "already_generated_today",
          hktDate: hktDay.dateStr,
          existingCount: count,
          durationMs: Date.now() - startedAt,
        });
      }
    } catch {
      console.error("[cron/daily-news] Supabase duplicate check threw");
      return json(
        { error: "database_unavailable", message: "無法連線至內容資料庫。" },
        503,
      );
    }
  }

  let generation;
  try {
    generation = await generateDailyNewsItems(hktDay.dateStr);
  } catch (error) {
    const message = error instanceof Error ? error.message : "內容生成失敗";
    console.error("[cron/daily-news] Generation failed:", message);
    return json(
      {
        error: "generation_failed",
        message,
        dryRun,
        hktDate: hktDay.dateStr,
        durationMs: Date.now() - startedAt,
      },
      502,
    );
  }

  if (dryRun) {
    return json({
      ok: true,
      dryRun: true,
      hktDate: hktDay.dateStr,
      modelUsed: generation.modelUsed,
      rssCandidateCount: generation.rssCandidateCount,
      recentHistoryCount: generation.recentHistoryCount,
      filteredDuplicateCount: generation.filteredDuplicateCount,
      editorialFocus: generation.editorialFocus,
      itemCount: generation.items.length,
      items: generation.items,
      durationMs: Date.now() - startedAt,
    });
  }

  const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
  const rowsToInsert = generation.items.map((item) => ({
    category: item.category,
    title: item.title,
    summary: item.summary,
    source_name: item.source_name,
    source_url: item.source_url,
    status: "draft" as const,
    is_visible: false,
    expires_at: expiresAt,
  }));

  let insertedRows: Array<{ id: string; title: string; source_name: string }> = [];
  try {
    const supabase = createSupabaseAdminClient();
    const { data, error } = await supabase
      .from("contents")
      .insert(rowsToInsert)
      .select("id, title, source_name");

    if (error || !data) {
      console.error("[cron/daily-news] Supabase insert failed", {
        code: error?.code ?? "no_rows_returned",
      });
      return json(
        { error: "database_write_failed", message: "寫入每日快訊草稿失敗。" },
        502,
      );
    }

    insertedRows = data;
  } catch {
    console.error("[cron/daily-news] Supabase insert threw");
    return json(
      { error: "database_unavailable", message: "無法寫入內容資料庫。" },
      503,
    );
  }

  const emailNotification = await sendApprovalNotificationEmail({
    hktDate: hktDay.dateStr,
    items: generation.items,
    modelUsed: generation.modelUsed,
    editorialFocus: generation.editorialFocus,
  });

  return json(
    {
      ok: true,
      skipped: false,
      hktDate: hktDay.dateStr,
      modelUsed: generation.modelUsed,
      rssCandidateCount: generation.rssCandidateCount,
      recentHistoryCount: generation.recentHistoryCount,
      filteredDuplicateCount: generation.filteredDuplicateCount,
      editorialFocus: generation.editorialFocus,
      insertedCount: insertedRows.length,
      insertedIds: insertedRows.map((row) => row.id),
      emailNotification,
      durationMs: Date.now() - startedAt,
    },
    201,
  );
}

export async function GET(request: NextRequest): Promise<NextResponse> {
  return handleCronRequest(request);
}

export async function POST(request: NextRequest): Promise<NextResponse> {
  return handleCronRequest(request);
}
