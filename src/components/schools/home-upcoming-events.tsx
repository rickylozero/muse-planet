import Link from "next/link";
import { ArrowRight, CalendarDays, Clock3, MapPin } from "lucide-react";
import {
  getEventCountdownLabel,
  getEventTypeMeta,
  getTodayHkIsoDate,
} from "@/lib/school-events";
import type { SchoolEventPreviewItem } from "@/lib/school-events-server";

const WEEKDAYS_ZH = ["日", "一", "二", "三", "四", "五", "六"];

function parseDateParts(isoDate: string): {
  monthLabel: string;
  dayLabel: string;
  weekdayLabel: string;
} {
  const match = isoDate.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) {
    return { monthLabel: "日程", dayLabel: "--", weekdayLabel: "" };
  }
  const year = Number.parseInt(match[1], 10);
  const month = Number.parseInt(match[2], 10);
  const day = Number.parseInt(match[3], 10);
  const dt = new Date(Date.UTC(year, month - 1, day));
  const weekday = Number.isNaN(dt.getTime()) ? "" : `週${WEEKDAYS_ZH[dt.getUTCDay()]}`;

  return {
    monthLabel: `${month}月`,
    dayLabel: String(day).padStart(2, "0"),
    weekdayLabel: weekday,
  };
}

type HomeUpcomingEventsProps = {
  events: SchoolEventPreviewItem[];
};

export function HomeUpcomingEvents({ events }: HomeUpcomingEventsProps) {
  if (events.length === 0) {
    return null;
  }

  const todayIso = getTodayHkIsoDate();

  return (
    <section
      className="page-shell home-events-section"
      id="upcoming-events"
      aria-labelledby="home-events-title"
    >
      <div className="home-events-header">
        <div className="home-events-header-copy">
          <p className="eyebrow">
            <span className="section-heading-icon" aria-hidden="true">
              <CalendarDays size={14} strokeWidth={2.1} />
            </span>
            <span>UPCOMING OPEN DAYS &amp; ADMISSIONS</span>
          </p>
          <h2 className="home-events-title" id="home-events-title">
            近期開放日及升學日程
          </h2>
          <p className="home-events-subtitle">
            即將舉行的開放日、簡介會、報名截止及面試日期，點擊卡片即可查看學校檔案。
          </p>
        </div>

        <Link href="/schools/events" className="home-events-more">
          <span>查看全部時間表</span>
          <ArrowRight size={15} strokeWidth={2.1} aria-hidden="true" />
        </Link>
      </div>

      <div className="home-events-grid">
        {events.map((ev) => {
          const typeMeta = getEventTypeMeta(ev.event_type);
          const countdown = getEventCountdownLabel(ev.event_date, todayIso);
          const { monthLabel, dayLabel, weekdayLabel } = parseDateParts(
            ev.event_date,
          );
          const href = ev.school_id
            ? `/schools/${ev.school_id}`
            : "/schools/events";
          const isWarmTone =
            ev.event_type === "admission_deadline" ||
            ev.event_type === "interview";

          return (
            <Link key={ev.id} href={href} className="home-event-card">
              <div
                className={
                  isWarmTone
                    ? "home-event-date-box home-event-date-box--apricot"
                    : "home-event-date-box home-event-date-box--sage"
                }
                aria-hidden="true"
              >
                <span className="home-event-date-month">{monthLabel}</span>
                <span className="home-event-date-day">{dayLabel}</span>
                {weekdayLabel ? (
                  <span className="home-event-date-weekday">{weekdayLabel}</span>
                ) : null}
              </div>

              <div className="home-event-body">
                <div className="home-event-badges">
                  <span
                    className={`school-badge school-badge--${typeMeta.tone}`}
                  >
                    {typeMeta.shortLabel}
                  </span>
                  {countdown ? (
                    <span className="home-event-countdown">{countdown}</span>
                  ) : null}
                  {ev.district ? (
                    <span className="home-event-district">
                      <MapPin size={11} strokeWidth={2} aria-hidden="true" />
                      <span>{ev.district}</span>
                    </span>
                  ) : null}
                </div>

                <div className="home-event-school-row">
                  <h3 className="home-event-school-name">{ev.school_name}</h3>
                  <ArrowRight
                    size={15}
                    strokeWidth={2.1}
                    className="home-event-arrow"
                    aria-hidden="true"
                  />
                </div>

                <p className="home-event-title">
                  <span>{ev.title}</span>
                  {ev.event_time ? (
                    <span className="home-event-time">
                      <Clock3 size={12} strokeWidth={2} aria-hidden="true" />
                      <span>{ev.event_time}</span>
                    </span>
                  ) : null}
                </p>
              </div>
            </Link>
          );
        })}
      </div>

      <p className="home-events-disclaimer">
        日程整理自各校公開資訊，僅供參考，最終以學校官方公佈為準。
      </p>
    </section>
  );
}
