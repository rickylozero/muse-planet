"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import {
  ArrowRight,
  BookOpen,
  Calendar,
  CalendarPlus,
  Check,
  Clock3,
  ExternalLink,
  Heart,
  LogOut,
  MapPin,
  NotebookPen,
  PlayCircle,
  Save,
  School,
  SlidersHorizontal,
  Sparkles,
  Trash2,
} from "lucide-react";
import { useMember } from "@/components/member/member-provider";
import { HK_DISTRICTS, HK_SCHOOL_NETS } from "@/lib/hk-regions";
import {
  buildGoogleCalendarUrl,
  formatEventDateZh,
  getEventCountdownLabel,
  getEventTypeMeta,
  getTodayHkIsoDate,
  type SchoolEventRecord,
} from "@/lib/school-events";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";

export type ChildStageValue =
  | "kindergarten"
  | "lower_primary"
  | "upper_primary"
  | "secondary"
  | "other";

export type MemberProfileData = {
  id: string;
  email: string | null;
  displayName: string;
  avatarUrl: string | null;
  childStage: ChildStageValue | null;
  targetDistrict: string | null;
  targetSchoolNet: string | null;
};

export type SavedSchoolEntry = {
  id: string;
  schoolId: string;
  note: string;
  createdAt: string;
  nameZh: string;
  nameEn: string | null;
  district: string | null;
  schoolNet: string | null;
  financeType: string | null;
  category: string | null;
};

type MemberDashboardProps = {
  initialProfile: MemberProfileData;
  initialSavedSchools: SavedSchoolEntry[];
  upcomingEvents: SchoolEventRecord[];
};

const CHILD_STAGE_OPTIONS: ReadonlyArray<{
  value: ChildStageValue;
  label: string;
}> = [
  { value: "kindergarten", label: "幼稚園（K1–K3）" },
  { value: "lower_primary", label: "初小（P1–P3）" },
  { value: "upper_primary", label: "高小（P4–P6）" },
  { value: "secondary", label: "中學（S1–S6）" },
  { value: "other", label: "其他／學前準備" },
];

export function MemberDashboard({
  initialProfile,
  initialSavedSchools,
  upcomingEvents,
}: MemberDashboardProps) {
  const { signOut } = useMember();
  const [savedSchools, setSavedSchools] =
    useState<SavedSchoolEntry[]>(initialSavedSchools);
  const [notes, setNotes] = useState<Record<string, string>>(() => {
    const map: Record<string, string> = {};
    for (const item of initialSavedSchools) {
      map[item.schoolId] = item.note;
    }
    return map;
  });
  const [noteStatus, setNoteStatus] = useState<
    Record<string, "idle" | "saving" | "saved" | "error">
  >({});
  const [removingId, setRemovingId] = useState<string | null>(null);

  const [childStage, setChildStage] = useState<string>(
    initialProfile.childStage ?? "",
  );
  const [targetDistrict, setTargetDistrict] = useState<string>(
    initialProfile.targetDistrict ?? "",
  );
  const [targetSchoolNet, setTargetSchoolNet] = useState<string>(
    initialProfile.targetSchoolNet ?? "",
  );
  const [profileStatus, setProfileStatus] = useState<
    "idle" | "saving" | "saved" | "error"
  >("idle");

  const todayIso = getTodayHkIsoDate();
  const activeSavedIdSet = new Set(savedSchools.map((s) => s.schoolId));
  const filteredUpcomingEvents = upcomingEvents.filter(
    (ev) => ev.schoolId && activeSavedIdSet.has(ev.schoolId),
  );

  const handleSaveNote = async (schoolId: string) => {
    const supabase = createSupabaseBrowserClient();
    if (!supabase) return;

    setNoteStatus((prev) => ({ ...prev, [schoolId]: "saving" }));
    const nextNote = notes[schoolId] ?? "";

    try {
      const { error } = await supabase
        .from("user_saved_schools")
        .update({ note: nextNote })
        .eq("user_id", initialProfile.id)
        .eq("school_id", schoolId);

      if (error) throw error;

      setSavedSchools((prev) =>
        prev.map((item) =>
          item.schoolId === schoolId ? { ...item, note: nextNote } : item,
        ),
      );
      setNoteStatus((prev) => ({ ...prev, [schoolId]: "saved" }));
      window.setTimeout(() => {
        setNoteStatus((prev) =>
          prev[schoolId] === "saved" ? { ...prev, [schoolId]: "idle" } : prev,
        );
      }, 2200);
    } catch (err) {
      console.error("[member] save note failed", err);
      setNoteStatus((prev) => ({ ...prev, [schoolId]: "error" }));
    }
  };

  const handleRemoveSaved = async (schoolId: string) => {
    const supabase = createSupabaseBrowserClient();
    if (!supabase) return;

    setRemovingId(schoolId);
    const snapshot = savedSchools;
    setSavedSchools((prev) => prev.filter((item) => item.schoolId !== schoolId));

    try {
      const { error } = await supabase
        .from("user_saved_schools")
        .delete()
        .eq("user_id", initialProfile.id)
        .eq("school_id", schoolId);
      if (error) throw error;
    } catch (err) {
      console.error("[member] remove saved school failed", err);
      setSavedSchools(snapshot);
    } finally {
      setRemovingId(null);
    }
  };

  const handleSavePreferences = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const supabase = createSupabaseBrowserClient();
    if (!supabase) return;

    setProfileStatus("saving");
    try {
      const { error } = await supabase.from("profiles").upsert(
        {
          id: initialProfile.id,
          display_name: initialProfile.displayName,
          avatar_url: initialProfile.avatarUrl,
          child_stage: (childStage || null) as ChildStageValue | null,
          target_district: targetDistrict || null,
          target_school_net: targetSchoolNet || null,
        },
        { onConflict: "id" },
      );

      if (error) throw error;
      setProfileStatus("saved");
      window.setTimeout(() => {
        setProfileStatus((prev) => (prev === "saved" ? "idle" : prev));
      }, 2500);
    } catch (err) {
      console.error("[member] save profile preferences failed", err);
      setProfileStatus("error");
    }
  };

  const initialLetter = initialProfile.displayName.slice(0, 1).toUpperCase();

  return (
    <div className="page-shell member-dashboard">
      {/* Top Member Hero */}
      <header className="member-hero-card">
        <div className="member-hero-identity">
          {initialProfile.avatarUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={initialProfile.avatarUrl}
              alt={initialProfile.displayName}
              className="member-hero-avatar"
              referrerPolicy="no-referrer"
            />
          ) : (
            <span className="member-hero-avatar-fallback" aria-hidden="true">
              {initialLetter}
            </span>
          )}
          <div>
            <p className="member-hero-kicker">MUSE PLANET MEMBER CENTER</p>
            <h1 className="member-hero-title">
              歡迎回來，{initialProfile.displayName}
            </h1>
            {initialProfile.email ? (
              <p className="member-hero-email">{initialProfile.email}</p>
            ) : null}
          </div>
        </div>

        <div className="member-hero-actions">
          <div className="member-hero-stats" aria-label="會員摘要數據">
            <div className="member-hero-stat">
              <strong>{savedSchools.length}</strong>
              <span>已收藏學校</span>
            </div>
            <div className="member-hero-stat">
              <strong>{filteredUpcomingEvents.length}</strong>
              <span>即將舉行日程</span>
            </div>
          </div>

          <button
            type="button"
            className="member-signout-btn"
            onClick={() => void signOut()}
          >
            <LogOut size={15} strokeWidth={2} aria-hidden="true" />
            <span>登出</span>
          </button>
        </div>
      </header>

      {/* Section A: Saved Schools & Private Notes */}
      <section
        id="saved-schools"
        className="member-section"
        aria-labelledby="member-saved-heading"
      >
        <div className="member-section-head">
          <div className="member-section-title-group">
            <span className="school-section-icon school-section-icon--sage">
              <Heart size={18} strokeWidth={2} aria-hidden="true" />
            </span>
            <div>
              <p className="school-section-kicker">SAVED SCHOOLS &amp; NOTES</p>
              <h2 id="member-saved-heading">心儀學校收藏夾 ＋ 私人筆記</h2>
            </div>
          </div>

          <Link href="/schools" className="school-related-more">
            <span>瀏覽全港學校</span>
            <ArrowRight size={15} strokeWidth={2} aria-hidden="true" />
          </Link>
        </div>

        {savedSchools.length === 0 ? (
          <div className="member-empty-card">
            <School size={28} strokeWidth={1.7} aria-hidden="true" />
            <h3>尚未收藏任何學校</h3>
            <p>
              在全港學校搜尋大廳、18 區或小一校網頁面點擊心形圖示，即可將心儀學校加入這裡並寫下私人備忘錄。
            </p>
            <Link href="/schools" className="button-primary">
              <span>前往全港學校搜尋大廳</span>
              <ArrowRight size={15} strokeWidth={2} aria-hidden="true" />
            </Link>
          </div>
        ) : (
          <div className="member-saved-grid">
            {savedSchools.map((school) => {
              const currentNote = notes[school.schoolId] ?? "";
              const isDirty = currentNote !== school.note;
              const status = noteStatus[school.schoolId] ?? "idle";

              return (
                <article key={school.schoolId} className="member-saved-card">
                  <div className="member-saved-top">
                    <div className="member-saved-badges">
                      {school.category ? (
                        <span className="school-badge school-badge--sage">
                          {school.category}
                        </span>
                      ) : null}
                      {school.financeType ? (
                        <span className="school-badge school-badge--neutral">
                          {school.financeType}
                        </span>
                      ) : null}
                      {school.district ? (
                        <span className="school-badge school-badge--apricot">
                          <MapPin size={11} strokeWidth={2} aria-hidden="true" />
                          <span>{school.district}</span>
                        </span>
                      ) : null}
                      {school.schoolNet ? (
                        <span className="school-badge school-badge--ocean">
                          {school.schoolNet} 校網
                        </span>
                      ) : null}
                    </div>

                    <button
                      type="button"
                      className="member-remove-btn"
                      disabled={removingId === school.schoolId}
                      onClick={() => void handleRemoveSaved(school.schoolId)}
                      aria-label={`移除收藏 ${school.nameZh}`}
                      title="移除收藏"
                    >
                      <Trash2 size={14} strokeWidth={2} aria-hidden="true" />
                      <span>移除</span>
                    </button>
                  </div>

                  <Link
                    href={`/schools/${school.schoolId}`}
                    className="member-saved-school-link"
                  >
                    <h3>{school.nameZh}</h3>
                    <ArrowRight size={16} strokeWidth={2} aria-hidden="true" />
                  </Link>
                  {school.nameEn ? (
                    <p className="member-saved-school-en">{school.nameEn}</p>
                  ) : null}

                  <div className="member-note-box">
                    <label
                      htmlFor={`note-${school.schoolId}`}
                      className="member-note-label"
                    >
                      <NotebookPen size={13} strokeWidth={2} aria-hidden="true" />
                      <span>私人備忘錄（僅自己可見）</span>
                    </label>
                    <textarea
                      id={`note-${school.schoolId}`}
                      rows={2}
                      value={currentNote}
                      onChange={(e) =>
                        setNotes((prev) => ({
                          ...prev,
                          [school.schoolId]: e.target.value,
                        }))
                      }
                      placeholder="例如：宗教分 5 分、首選志願、面試著重英文閱讀…"
                      className="member-note-textarea"
                    />
                    <div className="member-note-footer">
                      <span className="member-note-status" role="status">
                        {status === "saved" ? (
                          <>
                            <Check size={13} strokeWidth={2.2} aria-hidden="true" />
                            <span>已儲存筆記</span>
                          </>
                        ) : status === "error" ? (
                          <span className="is-error">儲存失敗，請重試</span>
                        ) : isDirty ? (
                          <span>有未儲存變更</span>
                        ) : null}
                      </span>

                      <button
                        type="button"
                        className="member-note-save-btn"
                        disabled={status === "saving" || !isDirty}
                        onClick={() => void handleSaveNote(school.schoolId)}
                      >
                        <Save size={13} strokeWidth={2} aria-hidden="true" />
                        <span>{status === "saving" ? "儲存中…" : "儲存筆記"}</span>
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Section B: Personalized Upcoming Events */}
      <section
        id="my-events"
        className="member-section"
        aria-labelledby="member-events-heading"
      >
        <div className="member-section-head">
          <div className="member-section-title-group">
            <span className="school-section-icon school-section-icon--apricot">
              <Calendar size={18} strokeWidth={2} aria-hidden="true" />
            </span>
            <div>
              <p className="school-section-kicker">MY ADMISSION TIMELINE</p>
              <h2 id="member-events-heading">我的專屬升學日程</h2>
            </div>
          </div>

          <Link href="/schools/events" className="school-related-more">
            <span>全港開放日時間表</span>
            <ArrowRight size={15} strokeWidth={2} aria-hidden="true" />
          </Link>
        </div>

        {filteredUpcomingEvents.length === 0 ? (
          <div className="member-empty-card member-empty-card--soft">
            <Calendar size={26} strokeWidth={1.7} aria-hidden="true" />
            <h3>已收藏學校暫無即將舉行的公開日程</h3>
            <p>
              您可前往「全港開放日時間表」瀏覽最新各校開放日、簡介會與面試日期，或收藏更多心儀學校以便自動追蹤。
            </p>
            <Link href="/schools/events" className="home-events-more">
              <span>前往全港開放日時間表</span>
              <ArrowRight size={15} strokeWidth={2} aria-hidden="true" />
            </Link>
          </div>
        ) : (
          <div className="member-events-list">
            {filteredUpcomingEvents.map((ev) => {
              const typeMeta = getEventTypeMeta(ev.eventType);
              const countdown = getEventCountdownLabel(ev.eventDate, todayIso);
              const dateDisplay = formatEventDateZh(ev.eventDate);
              const gcalUrl = buildGoogleCalendarUrl(ev);
              const officialUrl = ev.registrationUrl ?? ev.sourceUrl;

              return (
                <article key={ev.id} className="member-event-card">
                  <div className="member-event-main">
                    <div className="event-card-badges">
                      <span
                        className={`school-badge school-badge--${typeMeta.tone}`}
                      >
                        {typeMeta.label}
                      </span>
                      {countdown ? (
                        <span className="event-countdown-pill">
                          <Sparkles size={11} strokeWidth={2.2} aria-hidden="true" />
                          <span>{countdown}</span>
                        </span>
                      ) : null}
                      {ev.district ? (
                        <span className="school-badge school-badge--neutral">
                          {ev.district}
                        </span>
                      ) : null}
                    </div>

                    <div className="member-event-school">
                      {ev.schoolId ? (
                        <Link href={`/schools/${ev.schoolId}`}>
                          {ev.schoolNameZh}
                        </Link>
                      ) : (
                        <span>{ev.schoolNameZh}</span>
                      )}
                    </div>

                    <h3 className="member-event-title">{ev.title}</h3>

                    <div className="member-event-meta">
                      {dateDisplay ? (
                        <span>
                          <Calendar size={13} strokeWidth={2} aria-hidden="true" />
                          {dateDisplay}
                          {ev.eventTime ? ` · ${ev.eventTime}` : ""}
                        </span>
                      ) : null}
                      {ev.registrationDeadline ? (
                        <span className="member-event-deadline">
                          <Clock3 size={13} strokeWidth={2} aria-hidden="true" />
                          報名截止：{formatEventDateZh(ev.registrationDeadline)}
                        </span>
                      ) : null}
                    </div>
                  </div>

                  <div className="member-event-actions">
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
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Section C: Child Stage & Target School Net Preferences */}
      <section
        id="preferences"
        className="member-section"
        aria-labelledby="member-prefs-heading"
      >
        <div className="member-section-head">
          <div className="member-section-title-group">
            <span className="school-section-icon school-section-icon--sage">
              <SlidersHorizontal size={18} strokeWidth={2} aria-hidden="true" />
            </span>
            <div>
              <p className="school-section-kicker">PERSONALIZATION (OPTIONAL)</p>
              <h2 id="member-prefs-heading">子女階段與目標校網設定（選填）</h2>
            </div>
          </div>
        </div>

        <form onSubmit={handleSavePreferences} className="member-prefs-card">
          <div className="member-prefs-grid">
            <div className="member-pref-field member-pref-field--full">
              <span className="member-pref-label">子女目前就讀階段</span>
              <div className="member-stage-pills" role="radiogroup" aria-label="子女就讀階段">
                {CHILD_STAGE_OPTIONS.map((opt) => {
                  const active = childStage === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      onClick={() =>
                        setChildStage((prev) =>
                          prev === opt.value ? "" : opt.value,
                        )
                      }
                      className={
                        active
                          ? "member-stage-pill is-active"
                          : "member-stage-pill"
                      }
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="member-pref-field">
              <label htmlFor="pref-district" className="member-pref-label">
                目標地區
              </label>
              <select
                id="pref-district"
                value={targetDistrict}
                onChange={(e) => setTargetDistrict(e.target.value)}
                className="member-pref-select"
              >
                <option value="">未設定</option>
                {HK_DISTRICTS.map((d) => (
                  <option key={d.slug} value={d.name}>
                    {d.region} · {d.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="member-pref-field">
              <label htmlFor="pref-net" className="member-pref-label">
                目標小一校網
              </label>
              <select
                id="pref-net"
                value={targetSchoolNet}
                onChange={(e) => setTargetSchoolNet(e.target.value)}
                className="member-pref-select"
              >
                <option value="">未設定</option>
                {HK_SCHOOL_NETS.map((net) => (
                  <option key={net.code} value={net.code}>
                    {net.code} 校網（{net.district} · {net.areaLabel}）
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="member-prefs-footer">
            <span className="member-note-status" role="status">
              {profileStatus === "saved" ? (
                <>
                  <Check size={14} strokeWidth={2.2} aria-hidden="true" />
                  <span>設定已儲存</span>
                </>
              ) : profileStatus === "error" ? (
                <span className="is-error">儲存失敗，請稍後再試</span>
              ) : (
                <span>僅供日後為您個人化推薦升學資訊與學校日程。</span>
              )}
            </span>

            <button
              type="submit"
              disabled={profileStatus === "saving"}
              className="button-primary"
            >
              <Save size={15} strokeWidth={2} aria-hidden="true" />
              <span>{profileStatus === "saving" ? "儲存中…" : "儲存設定"}</span>
            </button>
          </div>
        </form>
      </section>

      {/* Section D: Interactive Learning Modules */}
      <section
        className="member-section"
        aria-labelledby="member-phase2-heading"
      >
        <div className="member-section-head">
          <div className="member-section-title-group">
            <span className="school-section-icon school-section-icon--apricot">
              <Sparkles size={18} strokeWidth={2} aria-hidden="true" />
            </span>
            <div>
              <p className="school-section-kicker">INTERACTIVE LEARNING</p>
              <h2 id="member-phase2-heading">互動親子學習模組</h2>
            </div>
          </div>
        </div>

        <div className="member-coming-grid">
          <Link
            href="/learn/dictation"
            className="member-coming-card member-coming-card--live"
          >
            <div className="member-coming-head">
              <span className="member-coming-icon member-coming-icon--sage">
                <BookOpen size={18} strokeWidth={2} aria-hidden="true" />
              </span>
              <span className="member-coming-badge member-coming-badge--live">
                已推出 · 立即使用
              </span>
            </div>
            <h3>互動英文學習與默書溫習室</h3>
            <p>
              內置免費英式／美式語音朗讀，提供呈分試 Verb Table、作文搶分升級字、串字陷阱、面試金句、錯題重溫本及會員自訂默書庫。
            </p>
            <span className="member-live-cta">
              <span>進入默書溫習室</span>
              <ArrowRight size={15} strokeWidth={2.1} aria-hidden="true" />
            </span>
          </Link>

          <div className="member-coming-card">
            <div className="member-coming-head">
              <span className="member-coming-icon member-coming-icon--apricot">
                <PlayCircle size={18} strokeWidth={2} aria-hidden="true" />
              </span>
              <span className="member-coming-badge">即將推出</span>
            </div>
            <h3>互動翻頁電子書與親子影片館</h3>
            <p>
              精選繪本翻頁閱讀、升學面試模擬故事與粵英雙語親子短片，配合子女年齡階段持續更新。
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
