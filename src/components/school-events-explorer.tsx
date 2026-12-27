"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Calendar,
  CalendarPlus,
  Clock3,
  ExternalLink,
  History,
  Info,
  MapPin,
  RotateCcw,
  Search,
  Sparkles,
} from "lucide-react";
import { ALL_HK_DISTRICTS, getStageTone } from "@/lib/school-constants";
import {
  buildGoogleCalendarUrl,
  formatEventDateZh,
  formatEventMonthKey,
  formatEventMonthLabel,
  getEventCountdownLabel,
  getEventTypeMeta,
  type SchoolEventRecord,
  type SchoolEventType,
} from "@/lib/school-events";

const STAGE_OPTIONS = [
  { key: "all", label: "全部階段" },
  { key: "kindergarten", label: "幼稚園" },
  { key: "primary", label: "小學" },
  { key: "secondary", label: "中學" },
  { key: "international", label: "國際學校" },
  { key: "special", label: "特殊學校" },
] as const;

const TYPE_OPTIONS: ReadonlyArray<{
  key: "all" | SchoolEventType;
  label: string;
}> = [
  { key: "all", label: "全部類型" },
  { key: "open_day", label: "開放日" },
  { key: "info_session", label: "簡介會" },
  { key: "admission_deadline", label: "報名截止" },
  { key: "interview", label: "面試" },
];

export function SchoolEventsExplorer({
  events,
  pastEvents = [],
  todayIso,
}: {
  events: SchoolEventRecord[];
  pastEvents?: SchoolEventRecord[];
  todayIso: string;
}) {
  const [showPast, setShowPast] = useState<boolean>(false);
  const [month, setMonth] = useState<string>("all");
  const [district, setDistrict] = useState<string>("all");
  const [stage, setStage] = useState<string>("all");
  const [eventType, setEventType] = useState<"all" | SchoolEventType>("all");
  const [keyword, setKeyword] = useState<string>("");

  const activePool = useMemo(
    () => (showPast ? [...events, ...pastEvents] : events),
    [events, pastEvents, showPast],
  );

  const monthOptions = useMemo(() => {
    const set = new Set<string>();
    for (const ev of activePool) {
      const m = formatEventMonthKey(ev.eventDate);
      if (m) set.add(m);
    }
    return Array.from(set).sort();
  }, [activePool]);

  const filtered = useMemo(() => {
    const q = keyword.trim().toLowerCase();
    return activePool.filter((ev) => {
      if (month !== "all" && formatEventMonthKey(ev.eventDate) !== month) {
        return false;
      }
      if (district !== "all" && ev.district !== district) {
        return false;
      }
      if (stage !== "all" && ev.stageKey !== stage) {
        return false;
      }
      if (eventType !== "all" && ev.eventType !== eventType) {
        return false;
      }
      if (q) {
        const hay = [
          ev.schoolNameZh,
          ev.schoolNameEn ?? "",
          ev.title,
          ev.district ?? "",
          ev.summary ?? "",
        ]
          .join(" ")
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [activePool, month, district, stage, eventType, keyword]);

  const hasFilters =
    month !== "all" ||
    district !== "all" ||
    stage !== "all" ||
    eventType !== "all" ||
    keyword.trim() !== "";

  const resetAll = () => {
    setMonth("all");
    setDistrict("all");
    setStage("all");
    setEventType("all");
    setKeyword("");
  };

  return (
    <div className="landing-explorer">
      <div className="landing-filter-panel">
        <div className="landing-net-filters">
          {/* Event Type Chips */}
          <div className="landing-chip-group" aria-label="活動類型篩選">
            <span className="landing-chip-label">活動類型：</span>
            {TYPE_OPTIONS.map((opt) => (
              <button
                key={opt.key}
                type="button"
                className={`landing-filter-chip${eventType === opt.key ? " is-active" : ""}`}
                aria-pressed={eventType === opt.key}
                onClick={() => setEventType(opt.key)}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {/* Stage Chips */}
          <div className="landing-chip-group" aria-label="學校階段篩選">
            <span className="landing-chip-label">學校階段：</span>
            {STAGE_OPTIONS.map((opt) => (
              <button
                key={opt.key}
                type="button"
                className={`landing-filter-chip${stage === opt.key ? " is-active" : ""}`}
                aria-pressed={stage === opt.key}
                onClick={() => setStage(opt.key)}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {/* Month + District + Search */}
          <div className="events-select-row">
            <label className="events-select-field">
              <span>月份</span>
              <select
                value={month}
                onChange={(e) => setMonth(e.target.value)}
                aria-label="按月份篩選"
              >
                <option value="all">全部月份</option>
                {monthOptions.map((m) => (
                  <option key={m} value={m}>
                    {formatEventMonthLabel(m)}
                  </option>
                ))}
              </select>
            </label>

            <label className="events-select-field">
              <span>地區</span>
              <select
                value={district}
                onChange={(e) => setDistrict(e.target.value)}
                aria-label="按 18 區篩選"
              >
                <option value="all">全港 18 區</option>
                {ALL_HK_DISTRICTS.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </label>

            <div className="landing-inline-search events-search-input">
              <Search size={15} strokeWidth={2} aria-hidden="true" />
              <input
                type="search"
                value={keyword}
                onChange={(e) => setKeyword(e.target.value)}
                placeholder="搜尋校名、開放日或簡介會標題…"
                aria-label="搜尋學校活動"
              />
            </div>
          </div>
        </div>

        <div className="landing-result-bar">
          <p>
            找到 <strong>{filtered.length}</strong> 項
            {showPast ? "本學年（含已舉行）" : "即將舉行"}學校活動
            {hasFilters ? `（共 ${activePool.length} 項）` : ""}
          </p>

          <div className="landing-result-actions">
            <button
              type="button"
              className={`events-past-toggle${showPast ? " is-active" : ""}`}
              aria-pressed={showPast}
              onClick={() => setShowPast((prev) => !prev)}
            >
              <History size={13} strokeWidth={2.1} aria-hidden="true" />
              <span>
                顯示本學年已舉行紀錄
                {pastEvents.length > 0 ? `（${pastEvents.length}）` : ""}
              </span>
            </button>

            {hasFilters ? (
              <button
                type="button"
                className="landing-reset-btn"
                onClick={resetAll}
              >
                <RotateCcw size={13} strokeWidth={2} aria-hidden="true" />
                <span>重設篩選</span>
              </button>
            ) : null}
          </div>
        </div>
      </div>

      <p className="events-top-notice-bar" role="note">
        <Info size={15} strokeWidth={2.1} aria-hidden="true" />
        <span>
          活動日期、時間、報名截止及面試安排或會隨時變動，出發或報名前請先向學校官網核實，最終以學校官方公佈為準。
        </span>
      </p>

      {filtered.length > 0 ? (
        <div className="events-timeline-grid">
          {filtered.map((ev) => {
            const isPast = Boolean(ev.eventDate && ev.eventDate < todayIso);
            const typeMeta = getEventTypeMeta(ev.eventType);
            const countdown = isPast
              ? null
              : getEventCountdownLabel(ev.eventDate, todayIso);
            const dateDisplay = formatEventDateZh(ev.eventDate);
            const deadlineDisplay = formatEventDateZh(ev.registrationDeadline);
            const gcalUrl = isPast ? null : buildGoogleCalendarUrl(ev);
            const officialUrl = ev.registrationUrl ?? ev.sourceUrl;
            const stageTone = ev.stageKey ? getStageTone(ev.stageKey) : "neutral";

            return (
              <article
                key={ev.id}
                className={`event-card${isPast ? " event-card--past" : ""}`}
              >
                <div className="event-card-top">
                  <div className="event-card-badges">
                    <span
                      className={`school-badge school-badge--${typeMeta.tone}`}
                    >
                      {typeMeta.label}
                    </span>
                    {ev.stageLabel ? (
                      <span
                        className={`school-badge school-badge--soft school-badge--${stageTone}`}
                      >
                        {ev.stageLabel}
                      </span>
                    ) : null}
                    {ev.district ? (
                      <span className="school-district-chip">
                        <MapPin size={11} strokeWidth={2} aria-hidden="true" />
                        <span>{ev.district}</span>
                      </span>
                    ) : null}
                  </div>

                  {isPast ? (
                    <span className="event-past-badge">已舉行（參考）</span>
                  ) : countdown ? (
                    <span className="event-countdown-pill">
                      <Sparkles size={11} strokeWidth={2.2} aria-hidden="true" />
                      <span>{countdown}</span>
                    </span>
                  ) : null}
                </div>

                <div className="event-card-header">
                  {ev.schoolId ? (
                    <Link
                      href={`/schools/${ev.schoolId}`}
                      className="event-school-link"
                    >
                      {ev.schoolNameZh}
                    </Link>
                  ) : (
                    <span className="event-school-name">{ev.schoolNameZh}</span>
                  )}
                  <h3 className="event-card-title">{ev.title}</h3>
                </div>

                <div className="event-meta-list">
                  {dateDisplay ? (
                    <div className="event-meta-item">
                      <Calendar size={14} strokeWidth={2} aria-hidden="true" />
                      <span>
                        <strong>活動日期：</strong>
                        {dateDisplay}
                        {ev.eventTime ? ` · ${ev.eventTime}` : ""}
                      </span>
                    </div>
                  ) : null}

                  {deadlineDisplay ? (
                    <div className="event-meta-item event-meta-item--deadline">
                      <Clock3 size={14} strokeWidth={2} aria-hidden="true" />
                      <span>
                        <strong>報名截止：</strong>
                        {deadlineDisplay}
                      </span>
                    </div>
                  ) : null}

                  {ev.addressZh ? (
                    <div className="event-meta-item">
                      <MapPin size={14} strokeWidth={2} aria-hidden="true" />
                      <span>{ev.addressZh}</span>
                    </div>
                  ) : null}
                </div>

                {ev.summary ? (
                  <p className="event-card-summary">{ev.summary}</p>
                ) : null}

                <div className="event-card-actions">
                  {gcalUrl ? (
                    <a
                      href={gcalUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="event-btn event-btn--calendar"
                    >
                      <CalendarPlus size={14} strokeWidth={2} aria-hidden="true" />
                      <span>加入 Google 日曆</span>
                    </a>
                  ) : null}

                  {officialUrl ? (
                    <a
                      href={officialUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="event-btn event-btn--official"
                    >
                      <span>官方詳情</span>
                      <ExternalLink size={13} strokeWidth={2} aria-hidden="true" />
                    </a>
                  ) : null}

                  {ev.schoolId ? (
                    <Link
                      href={`/schools/${ev.schoolId}`}
                      className="event-btn event-btn--profile"
                    >
                      <span>學校檔案</span>
                      <ArrowRight size={13} strokeWidth={2} aria-hidden="true" />
                    </Link>
                  ) : null}
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        <div className="landing-empty-state">
          <p>
            {activePool.length === 0
              ? "目前暫未有即將舉行的學校開放日或簡介會紀錄，歡迎稍後再回來查閱。"
              : "暫時沒有符合上述篩選條件的開放日或簡介會活動。"}
          </p>
          {hasFilters ? (
            <button
              type="button"
              className="landing-reset-btn"
              onClick={resetAll}
            >
              <RotateCcw size={14} strokeWidth={2} aria-hidden="true" />
              <span>顯示全部活動</span>
            </button>
          ) : null}
        </div>
      )}
    </div>
  );
}
