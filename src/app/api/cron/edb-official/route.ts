import { timingSafeEqual } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { getHongKongDayRange } from "@/lib/daily-news-cron";
import {
  generateEdbOfficialItems,
  sendEdbApprovalNotificationEmail,
} from "@/lib/edb-official-cron";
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

  const existingUrls = new Set<string>();
  const existingTitles = new Set<string>();

  // Anti-duplication check (Hong Kong time + recent URLs) before calling Gemini
  if (!dryRun) {
    try {
      const supabase = createSupabaseAdminClient();
      const [todayResult, recentResult] = await Promise.all([
        supabase
          .from("contents")
          .select("id", { count: "exact", head: true })
          .eq("category", "edb_official")
          .gte("created_at", hktDay.startIso)
          .lte("created_at", hktDay.endIso),
        supabase
          .from("contents")
          .select("source_url, title")
          .eq("category", "edb_official")
          .order("created_at", { ascending: false })
          .limit(60),
      ]);

      if (todayResult.error) {
        console.error("[cron/edb-official] Duplicate check failed", {
          code: todayResult.error.code,
        });
        return json(
          { error: "database_query_failed", message: "檢查焦點資訊記錄時發生錯誤。" },
          503,
        );
      }

      if ((todayResult.count ?? 0) > 0) {
        return json({
          ok: true,
          skipped: true,
          reason: "already_generated_today",
          hktDate: hktDay.dateStr,
          existingCount: todayResult.count,
          durationMs: Date.now() - startedAt,
        });
      }

      if (!recentResult.error && Array.isArray(recentResult.data)) {
        for (const row of recentResult.data) {
          if (typeof row.source_url === "string" && row.source_url) {
            existingUrls.add(row.source_url);
          }
          if (typeof row.title === "string" && row.title) {
            existingTitles.add(row.title.toLocaleLowerCase("zh-HK"));
          }
        }
      }
    } catch {
      console.error("[cron/edb-official] Supabase duplicate check threw");
      return json(
        { error: "database_unavailable", message: "無法連線至內容資料庫。" },
        503,
      );
    }
  }

  let generation;
  try {
    generation = await generateEdbOfficialItems(hktDay.dateStr, {
      existingUrls,
      existingTitles,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "焦點資訊生成失敗";
    console.error("[cron/edb-official] Generation failed:", message);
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

  if (generation.items.length === 0) {
    return json({
      ok: true,
      skipped: true,
      reason: "no_new_announcements",
      dryRun,
      hktDate: hktDay.dateStr,
      rssCandidateCount: generation.rssCandidateCount,
      durationMs: Date.now() - startedAt,
    });
  }

  if (dryRun) {
    return json({
      ok: true,
      dryRun: true,
      hktDate: hktDay.dateStr,
      modelUsed: generation.modelUsed,
      rssCandidateCount: generation.rssCandidateCount,
      itemCount: generation.items.length,
      items: generation.items,
      durationMs: Date.now() - startedAt,
    });
  }

  const rowsToInsert = generation.items.map((item) => ({
    category: item.category,
    title: item.title,
    summary: item.summary,
    source_name: item.source_name,
    source_url: item.source_url,
    status: "draft" as const,
    is_visible: false,
    expires_at: null,
  }));

  let insertedRows: Array<{ id: string; title: string; source_name: string }> = [];
  try {
    const supabase = createSupabaseAdminClient();
    const { data, error } = await supabase
      .from("contents")
      .insert(rowsToInsert)
      .select("id, title, source_name");

    if (error || !data) {
      console.error("[cron/edb-official] Supabase insert failed", {
        code: error?.code ?? "no_rows_returned",
      });
      return json(
        { error: "database_write_failed", message: "寫入焦點資訊草稿失敗。" },
        502,
      );
    }

    insertedRows = data;
  } catch {
    console.error("[cron/edb-official] Supabase insert threw");
    return json(
      { error: "database_unavailable", message: "無法寫入內容資料庫。" },
      503,
    );
  }

  const emailNotification = await sendEdbApprovalNotificationEmail({
    hktDate: hktDay.dateStr,
    items: generation.items,
    modelUsed: generation.modelUsed ?? "unknown",
  });

  return json(
    {
      ok: true,
      skipped: false,
      hktDate: hktDay.dateStr,
      modelUsed: generation.modelUsed,
      rssCandidateCount: generation.rssCandidateCount,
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
