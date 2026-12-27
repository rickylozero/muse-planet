import type { SchoolBadgeTone, SchoolRecord } from "@/lib/school-constants";

export type SchoolEventType =
  | "open_day"
  | "info_session"
  | "admission_deadline"
  | "interview"
  | "other";

export type SchoolEventRecord = {
  id: string;
  schoolId: string | null;
  schoolNameRaw: string;
  title: string;
  eventType: SchoolEventType;
  eventDate: string | null;
  eventTime: string | null;
  registrationDeadline: string | null;
  registrationUrl: string | null;
  sourceUrl: string | null;
  summary: string | null;
  // Optional enriched school metadata
  schoolNameZh: string;
  schoolNameEn: string | null;
  district: string | null;
  schoolNet: string | null;
  stageKey: SchoolRecord["stageKey"] | null;
  stageLabel: string | null;
  financeType: string | null;
  addressZh: string | null;
};

export const SCHOOL_EVENT_TYPE_META: Record<
  SchoolEventType,
  { label: string; shortLabel: string; tone: SchoolBadgeTone }
> = {
  open_day: { label: "開放日", shortLabel: "開放日", tone: "sage" },
  info_session: { label: "入學簡介會", shortLabel: "簡介會", tone: "ocean" },
  admission_deadline: {
    label: "報名截止",
    shortLabel: "報名截止",
    tone: "apricot",
  },
  interview: { label: "入學面試", shortLabel: "面試", tone: "indigo" },
  other: { label: "學校活動", shortLabel: "活動", tone: "neutral" },
};

export function getEventTypeMeta(type: SchoolEventType) {
  return SCHOOL_EVENT_TYPE_META[type] ?? SCHOOL_EVENT_TYPE_META.other;
}

export function getTodayHkIsoDate(): string {
  const formatter = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Hong_Kong",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  return formatter.format(new Date());
}

export function getEventDaysRemaining(
  eventDate: string | null,
  todayIso = getTodayHkIsoDate(),
): number | null {
  if (!eventDate || !/^\d{4}-\d{2}-\d{2}$/.test(eventDate)) return null;
  const target = Date.parse(`${eventDate}T00:00:00Z`);
  const today = Date.parse(`${todayIso}T00:00:00Z`);
  if (!Number.isFinite(target) || !Number.isFinite(today)) return null;
  return Math.round((target - today) / (24 * 60 * 60 * 1000));
}

export function getEventCountdownLabel(
  eventDate: string | null,
  todayIso = getTodayHkIsoDate(),
): string | null {
  const days = getEventDaysRemaining(eventDate, todayIso);
  if (days === null || days < 0) return null;
  if (days === 0) return "今日舉行";
  if (days === 1) return "明日舉行";
  return `尚餘 ${days} 天`;
}

const WEEKDAYS_ZH = ["日", "一", "二", "三", "四", "五", "六"];

export function formatEventDateZh(isoDate: string | null): string | null {
  if (!isoDate || !/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return null;
  const [y, m, d] = isoDate.split("-").map((n) => Number.parseInt(n, 10));
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (Number.isNaN(dt.getTime())) return isoDate;
  const weekday = WEEKDAYS_ZH[dt.getUTCDay()];
  return `${y} 年 ${m} 月 ${d} 日（${weekday}）`;
}

export function formatEventMonthKey(isoDate: string | null): string | null {
  if (!isoDate || !/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return null;
  return isoDate.slice(0, 7);
}

export function formatEventMonthLabel(monthKey: string): string {
  const [y, m] = monthKey.split("-").map((n) => Number.parseInt(n, 10));
  if (!Number.isFinite(y) || !Number.isFinite(m)) return monthKey;
  return `${y} 年 ${m} 月`;
}

function addOneDayCompact(isoDate: string): string {
  const [y, m, d] = isoDate.split("-").map((n) => Number.parseInt(n, 10));
  const dt = new Date(Date.UTC(y, m - 1, d + 1));
  const ny = dt.getUTCFullYear();
  const nm = String(dt.getUTCMonth() + 1).padStart(2, "0");
  const nd = String(dt.getUTCDate()).padStart(2, "0");
  return `${ny}${nm}${nd}`;
}

/**
 * Pure frontend/SSR Google Calendar template URL generator (no auth or API needed).
 */
export function buildGoogleCalendarUrl(event: SchoolEventRecord): string | null {
  if (!event.eventDate || !/^\d{4}-\d{2}-\d{2}$/.test(event.eventDate)) {
    return null;
  }

  const compactDate = event.eventDate.replace(/-/g, "");
  let datesParam = `${compactDate}/${addOneDayCompact(event.eventDate)}`;

  if (event.eventTime) {
    const timeMatch = event.eventTime.match(
      /(\d{1,2}):(\d{2})\s*[-–—~至]\s*(\d{1,2}):(\d{2})/,
    );
    if (timeMatch) {
      const sh = timeMatch[1].padStart(2, "0");
      const sm = timeMatch[2].padStart(2, "0");
      const eh = timeMatch[3].padStart(2, "0");
      const em = timeMatch[4].padStart(2, "0");
      datesParam = `${compactDate}T${sh}${sm}00/${compactDate}T${eh}${em}00`;
    }
  }

  const detailLines = [
    event.summary,
    event.registrationDeadline
      ? `報名截止日期：${event.registrationDeadline}`
      : null,
    event.registrationUrl ? `官方報名／詳情：${event.registrationUrl}` : null,
    event.schoolId
      ? `沐智星球學校檔案：https://www.muse-planet.com/schools/${event.schoolId}`
      : null,
  ].filter(Boolean);

  const params = new URLSearchParams({
    action: "TEMPLATE",
    text: `${event.schoolNameZh}｜${event.title}`,
    dates: datesParam,
    ctz: "Asia/Hong_Kong",
    details: detailLines.join("\n"),
    location: event.addressZh ?? event.schoolNameZh,
  });

  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}
