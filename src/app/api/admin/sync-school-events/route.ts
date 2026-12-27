import { timingSafeEqual } from "node:crypto";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import {
  createSupabaseAdminClient,
  isSupabaseAdminConfigured,
} from "@/lib/supabase/admin";
import type { SchoolEventType } from "@/lib/school-events";

export const runtime = "nodejs";

const MAX_BODY_BYTES = 512 * 1024;

const inputRowSchema = z.object({
  schoolName: z.string().trim().min(1).max(160),
  englishName: z.string().trim().max(200).optional().nullable(),
  openDayDateRaw: z.string().trim().max(400).optional().nullable(),
  timeDetail: z.string().trim().max(400).optional().nullable(),
  status: z.string().trim().max(500).optional().nullable(),
  notes: z.string().trim().max(2000).optional().nullable(),
  websiteUrl: z.string().trim().max(1000).optional().nullable(),
  eventUrl: z.string().trim().max(1000).optional().nullable(),
  lastUpdated: z.string().trim().max(100).optional().nullable(),
});

const payloadSchema = z.union([
  z.array(inputRowSchema).min(1).max(500),
  z.object({ events: z.array(inputRowSchema).min(1).max(500) }),
]);

type SheetEventInput = z.infer<typeof inputRowSchema>;

type SchoolLookupRow = {
  school_id: string;
  name_zh: string | null;
  name_en: string | null;
  category: string | null;
  aliases: string[] | null;
  metadata: Record<string, unknown> | null;
};

type UpsertEventRow = {
  school_id: string | null;
  school_name_raw: string;
  title: string;
  event_type: SchoolEventType;
  event_date: string | null;
  event_time: string | null;
  registration_deadline: string | null;
  registration_url: string | null;
  source_url: string | null;
  summary: string | null;
};

function jsonResponse(body: unknown, status: number): Response {
  return Response.json(body, {
    status,
    headers: {
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

function verifyBearerSecret(authHeader: string | null, expected: string): boolean {
  if (!authHeader || !expected) return false;
  const match = authHeader.match(/^Bearer\s+(.+)$/i);
  if (!match) return false;
  const provided = Buffer.from(match[1].trim(), "utf8");
  const secret = Buffer.from(expected.trim(), "utf8");
  return (
    provided.byteLength === secret.byteLength &&
    timingSafeEqual(provided, secret)
  );
}

function normalizeNameKey(raw: string | null | undefined): string {
  if (!raw) return "";
  return raw
    .replace(/（/g, "(")
    .replace(/）/g, ")")
    .replace(/[·・．.\-—–'"’‘\s]/g, "")
    .trim()
    .toLowerCase();
}

function cleanHttpUrl(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const urlMatch = trimmed.match(/https?:\/\/[^\s"'<>]+/i);
  const candidate = urlMatch
    ? urlMatch[0]
    : /^www\./i.test(trimmed)
      ? `https://${trimmed}`
      : null;
  if (!candidate) return null;
  try {
    const parsed = new URL(candidate);
    if (
      (parsed.protocol !== "http:" && parsed.protocol !== "https:") ||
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

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

function isValidIsoDate(year: number, month: number, day: number): boolean {
  if (year < 2024 || year > 2035 || month < 1 || month > 12 || day < 1 || day > 31) {
    return false;
  }
  const dt = new Date(Date.UTC(year, month - 1, day));
  return (
    dt.getUTCFullYear() === year &&
    dt.getUTCMonth() === month - 1 &&
    dt.getUTCDate() === day
  );
}

/**
 * Extracts ordered ISO dates (YYYY-MM-DD) from Chinese/English date strings,
 * supporting full dates (2026-12-12, 2027/01/04, 2027年2月20日) as well as
 * chained partial dates (e.g., "2027-01-04 至 01-20" or "2026年12月12日及13日").
 */
function extractIsoDates(text: string, fallbackYear?: number): string[] {
  if (!text) return [];
  const results: string[] = [];
  let lastYear: number | undefined = fallbackYear;
  let lastMonth: number | undefined;

  const tokenRe =
    /(202\d)\s*[-/.年]\s*(\d{1,2})\s*[-/.月]\s*(\d{1,2})\s*日?|(?:至|及|、|,|，|和|-|~|–)\s*(\d{1,2})\s*[-/.月]\s*(\d{1,2})\s*日?|(?:至|及|、|,|，|和)\s*(\d{1,2})\s*日/g;

  let m: RegExpExecArray | null;
  while ((m = tokenRe.exec(text)) !== null) {
    let y: number | undefined;
    let mo: number | undefined;
    let d: number | undefined;

    if (m[1] && m[2] && m[3]) {
      y = Number.parseInt(m[1], 10);
      mo = Number.parseInt(m[2], 10);
      d = Number.parseInt(m[3], 10);
    } else if (m[4] && m[5] && lastYear) {
      mo = Number.parseInt(m[4], 10);
      d = Number.parseInt(m[5], 10);
      // Roll over Dec -> Jan if chained across year boundary
      y = lastMonth && lastMonth >= 11 && mo <= 2 ? lastYear + 1 : lastYear;
    } else if (m[6] && lastYear && lastMonth) {
      y = lastYear;
      mo = lastMonth;
      d = Number.parseInt(m[6], 10);
    }

    if (y && mo && d && isValidIsoDate(y, mo, d)) {
      lastYear = y;
      lastMonth = mo;
      const iso = `${y}-${pad2(mo)}-${pad2(d)}`;
      if (!results.includes(iso)) results.push(iso);
    }
  }

  return results;
}

function splitClauses(text: string): string[] {
  return text
    .split(/[\n\r。；;]+/)
    .map((c) => c.trim())
    .filter(Boolean);
}

function inferAcademicYearLabel(dates: string[]): string {
  const first = dates[0];
  if (!first) return "2026-2027 年度";
  const [y, m] = first.split("-").map((n) => Number.parseInt(n, 10));
  if (m >= 9) return `${y}-${y + 1} 年度`;
  return `${y - 1}-${y} 年度`;
}

function buildEventsFromSheetRow(
  row: SheetEventInput,
  schoolId: string | null,
): UpsertEventRow[] {
  const events: UpsertEventRow[] = [];
  const registrationUrl =
    cleanHttpUrl(row.eventUrl) ?? cleanHttpUrl(row.websiteUrl);
  const sourceUrl = cleanHttpUrl(row.eventUrl) ?? cleanHttpUrl(row.websiteUrl);

  const openDayRaw = row.openDayDateRaw?.trim() ?? "";
  const timeDetail = row.timeDetail?.trim() ?? "";
  const statusText = row.status?.trim() ?? "";
  const notesText = row.notes?.trim() ?? "";
  const combinedExtra = [statusText, notesText].filter(Boolean).join("；");

  // 1. Open Day / Info Session event(s) from openDayDateRaw
  const openDayDates = extractIsoDates(openDayRaw);
  if (openDayDates.length > 0) {
    const contextText = `${openDayRaw} ${timeDetail} ${notesText}`;
    const hasOpenDayWord = /開放日|資訊日|體驗日|open\s*day/i.test(contextText);
    const hasInfoWord = /簡介會|講座|說明會|briefing|info\s*session/i.test(
      contextText,
    );
    const eventType: SchoolEventType =
      hasInfoWord && !hasOpenDayWord ? "info_session" : "open_day";
    const yearLabel = inferAcademicYearLabel(openDayDates);
    const baseTitle =
      eventType === "info_session"
        ? `${yearLabel}中一入學簡介會`
        : hasInfoWord
          ? `${yearLabel}學校開放日暨中一入學簡介會`
          : `${yearLabel}學校開放日`;

    const summaryParts = [
      statusText ? `狀態：${statusText}` : null,
      notesText || null,
    ].filter(Boolean);

    for (const date of openDayDates) {
      events.push({
        school_id: schoolId,
        school_name_raw: row.schoolName,
        title: baseTitle,
        event_type: eventType,
        event_date: date,
        event_time: timeDetail || null,
        registration_deadline: null,
        registration_url: registrationUrl,
        source_url: sourceUrl,
        summary:
          summaryParts.length > 0
            ? summaryParts.join("。").slice(0, 500)
            : null,
      });
    }
  }

  // 2. Extract Admission Deadlines & S1 Interviews from status + notes
  const clauses = splitClauses(combinedExtra);
  const fallbackYear = openDayDates[0]
    ? Number.parseInt(openDayDates[0].slice(0, 4), 10)
    : 2027;

  const deadlineDatesSeen = new Set<string>();
  const interviewDatesSeen = new Set<string>();

  for (const clause of clauses) {
    const isInterviewClause = /面試|面見|interview/i.test(clause);
    const isDeadlineClause =
      /截止|遞交申請|遞表|報名期|申請期|申請日期|自行分配學位.*(?:報名|遞交|申請)/i.test(
        clause,
      );

    if (!isInterviewClause && !isDeadlineClause) continue;

    // If a single clause mentions BOTH deadline and interview (e.g., "2027-01-20 截止，面試：2027-03-06"),
    // split around the interview keyword so each date gets the right event_type.
    const subParts: Array<{ kind: "deadline" | "interview"; text: string }> = [];
    if (isInterviewClause && isDeadlineClause) {
      const idx = clause.search(/面試|面見|interview/i);
      if (idx > 0) {
        subParts.push({ kind: "deadline", text: clause.slice(0, idx) });
        subParts.push({ kind: "interview", text: clause.slice(idx) });
      } else {
        subParts.push({ kind: "interview", text: clause });
      }
    } else if (isInterviewClause) {
      subParts.push({ kind: "interview", text: clause });
    } else {
      subParts.push({ kind: "deadline", text: clause });
    }

    for (const part of subParts) {
      const dates = extractIsoDates(part.text, fallbackYear);
      if (dates.length === 0) continue;

      if (part.kind === "deadline") {
        // For a window like "2027-01-04 至 01-20 遞交申請表", use the closing date (last date) as deadline.
        const isRange = /至|~|-|–/.test(part.text) && dates.length >= 2;
        const targetDate = isRange ? dates[dates.length - 1] : dates[0];
        if (deadlineDatesSeen.has(targetDate)) continue;
        deadlineDatesSeen.add(targetDate);

        const yearLabel = inferAcademicYearLabel([targetDate]);
        const title = /中一|自行分配/.test(combinedExtra)
          ? `${yearLabel}中一入學申請截止`
          : `${yearLabel}入學申請截止`;

        events.push({
          school_id: schoolId,
          school_name_raw: row.schoolName,
          title,
          event_type: "admission_deadline",
          event_date: targetDate,
          event_time: null,
          registration_deadline: targetDate,
          registration_url: registrationUrl,
          source_url: sourceUrl,
          summary: clause.slice(0, 400),
        });
      } else {
        for (const interviewDate of dates) {
          if (interviewDatesSeen.has(interviewDate)) continue;
          interviewDatesSeen.add(interviewDate);

          const yearLabel = inferAcademicYearLabel([interviewDate]);
          const title = `${yearLabel}中一自行分配學位面試`;
          events.push({
            school_id: schoolId,
            school_name_raw: row.schoolName,
            title,
            event_type: "interview",
            event_date: interviewDate,
            event_time: null,
            registration_deadline: null,
            registration_url: registrationUrl,
            source_url: sourceUrl,
            summary: clause.slice(0, 400),
          });
        }
      }
    }
  }

  return events;
}

function pickBestCandidate(
  candidates: SchoolLookupRow[] | undefined,
  preferSecondary: boolean,
): SchoolLookupRow | null {
  if (!candidates || candidates.length === 0) return null;
  if (preferSecondary) {
    const sec = candidates.find((c) => c.category === "中學");
    if (sec) return sec;
  }
  const fullDay = candidates.find((c) => c.metadata?.session === "全日");
  return fullDay ?? candidates[0];
}

export async function POST(request: Request) {
  const expectedSecret = process.env.EVENTS_SYNC_SECRET;
  if (!expectedSecret) {
    return jsonResponse(
      { error: "EVENTS_SYNC_SECRET is not configured on the server." },
      503,
    );
  }

  if (!verifyBearerSecret(request.headers.get("authorization"), expectedSecret)) {
    return jsonResponse({ error: "Unauthorized" }, 401);
  }

  if (!isSupabaseAdminConfigured()) {
    return jsonResponse(
      { error: "Supabase admin client is not configured." },
      503,
    );
  }

  let rawBody = "";
  try {
    rawBody = await request.text();
    if (Buffer.byteLength(rawBody, "utf8") > MAX_BODY_BYTES) {
      return jsonResponse({ error: "Payload too large" }, 413);
    }
  } catch {
    return jsonResponse({ error: "Failed to read request body" }, 400);
  }

  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(rawBody);
  } catch {
    return jsonResponse({ error: "Invalid JSON payload" }, 400);
  }

  const validation = payloadSchema.safeParse(parsedJson);
  if (!validation.success) {
    return jsonResponse(
      {
        error: "Invalid payload schema",
        details: validation.error.issues.slice(0, 5),
      },
      400,
    );
  }

  const rows: SheetEventInput[] = Array.isArray(validation.data)
    ? validation.data
    : validation.data.events;

  const supabase = createSupabaseAdminClient();

  // Load active schools for fast in-memory matching (name_zh -> name_en -> aliases)
  const schoolRows: SchoolLookupRow[] = [];
  const chunkSize = 1000;
  for (let offset = 0; offset < 5000; offset += chunkSize) {
    const { data, error } = await supabase
      .from("schools")
      .select("school_id,name_zh,name_en,category,aliases,metadata")
      .eq("is_active", true)
      .neq("edb_reg_no", "0")
      .order("school_id", { ascending: true })
      .range(offset, offset + chunkSize - 1);

    if (error) {
      console.error("[sync-school-events] Failed to load schools", error);
      return jsonResponse({ error: "Database lookup failed" }, 500);
    }

    const batch = (data ?? []) as SchoolLookupRow[];
    schoolRows.push(...batch);
    if (batch.length < chunkSize) break;
  }

  const byZh = new Map<string, SchoolLookupRow[]>();
  const byEn = new Map<string, SchoolLookupRow[]>();
  const byAlias = new Map<string, SchoolLookupRow[]>();

  for (const s of schoolRows) {
    const zhKey = normalizeNameKey(s.name_zh);
    if (zhKey) {
      const list = byZh.get(zhKey) ?? [];
      list.push(s);
      byZh.set(zhKey, list);
    }
    const enKey = normalizeNameKey(s.name_en);
    if (enKey) {
      const list = byEn.get(enKey) ?? [];
      list.push(s);
      byEn.set(enKey, list);
    }
    for (const alias of s.aliases ?? []) {
      const aKey = normalizeNameKey(alias);
      if (aKey.length >= 2) {
        const list = byAlias.get(aKey) ?? [];
        list.push(s);
        byAlias.set(aKey, list);
      }
    }
  }

  let matchedSchools = 0;
  const unmatchedSchools: string[] = [];
  const dedupedEvents = new Map<string, UpsertEventRow>();

  for (const item of rows) {
    const preferSecondary =
      /中學|書院|中一/.test(
        `${item.schoolName} ${item.openDayDateRaw ?? ""} ${item.notes ?? ""}`,
      );

    const zhKey = normalizeNameKey(item.schoolName);
    const enKey = normalizeNameKey(item.englishName);

    const matchedSchool =
      pickBestCandidate(byZh.get(zhKey), preferSecondary) ??
      (enKey ? pickBestCandidate(byEn.get(enKey), preferSecondary) : null) ??
      pickBestCandidate(byAlias.get(zhKey), preferSecondary) ??
      (enKey ? pickBestCandidate(byAlias.get(enKey), preferSecondary) : null);

    if (matchedSchool) {
      matchedSchools += 1;
    } else {
      unmatchedSchools.push(item.schoolName);
    }

    const extracted = buildEventsFromSheetRow(
      item,
      matchedSchool?.school_id ?? null,
    );

    for (const ev of extracted) {
      const conflictKey = `${ev.school_id ?? ev.school_name_raw}::${ev.title}::${ev.event_date ?? "null"}`;
      dedupedEvents.set(conflictKey, ev);
    }
  }

  const eventsToUpsert = Array.from(dedupedEvents.values());
  const matchedEvents = eventsToUpsert.filter((ev) => Boolean(ev.school_id));

  if (matchedEvents.length > 0) {
    const { error } = await supabase
      .from("school_events")
      .upsert(matchedEvents, {
        onConflict: "school_id,title,event_date",
      });

    if (error) {
      console.error("[sync-school-events] Upsert failed", error);
      return jsonResponse(
        { error: "Failed to upsert school events", details: error.message },
        500,
      );
    }
  }

  // Revalidate /schools/events so newly synced events appear right away
  try {
    revalidatePath("/schools/events");
    revalidatePath("/schools");
  } catch {
    // Ignore revalidate errors outside full Next runtime
  }

  const breakdown = {
    open_day: matchedEvents.filter((e) => e.event_type === "open_day").length,
    info_session: matchedEvents.filter((e) => e.event_type === "info_session")
      .length,
    admission_deadline: matchedEvents.filter(
      (e) => e.event_type === "admission_deadline",
    ).length,
    interview: matchedEvents.filter((e) => e.event_type === "interview").length,
  };

  return jsonResponse(
    {
      ok: true,
      receivedRows: rows.length,
      matchedSchools,
      unmatchedSchools,
      upsertedEvents: matchedEvents.length,
      skippedUnmatchedEvents: eventsToUpsert.length - matchedEvents.length,
      breakdown,
    },
    200,
  );
}
