import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowLeft,
  Calendar,
  CalendarClock,
  ChevronRight,
  Clock3,
  Megaphone,
  Sparkles,
} from "lucide-react";
import { SchoolEventsExplorer } from "@/components/school-events-explorer";
import { SchoolDisclaimer } from "@/components/schools/school-disclaimer";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { getTodayHkIsoDate } from "@/lib/school-events";
import {
  getAllAcademicYearSchoolEvents,
  getAllUpcomingSchoolEvents,
} from "@/lib/school-events-server";
import { getCanonicalSiteUrl } from "@/lib/site-url";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const events = await getAllUpcomingSchoolEvents();
  const titleText =
    "2026-2027 全港學校開放日及簡介會時間表｜幼稚園・小學・中學｜沐智星球";
  const description = `即時整理全港 18 區幼稚園、小學及中學最新開放日、入學簡介會、報名截止及面試時間表（目前收錄 ${events.length} 項即將舉行活動），支援按月份、地區、學校階段篩選及一鍵加入 Google 日曆。`;

  return {
    title: { absolute: titleText },
    description,
    keywords: [
      "香港學校開放日",
      "中一入學簡介會",
      "小一入學簡介會",
      "幼稚園開放日",
      "2026-2027 開放日時間表",
      "香港升學日程",
      "沐智星球",
    ],
    alternates: { canonical: "/schools/events" },
    openGraph: {
      type: "website",
      locale: "zh_HK",
      title: titleText,
      description,
      url: "/schools/events",
    },
    twitter: {
      card: "summary_large_image",
      title: titleText,
      description,
    },
  };
}

export default async function SchoolEventsPage() {
  const { upcoming: events, past: pastEvents } =
    await getAllAcademicYearSchoolEvents();
  const todayIso = getTodayHkIsoDate();

  const openDayCount = events.filter((e) => e.eventType === "open_day").length;
  const infoSessionCount = events.filter(
    (e) => e.eventType === "info_session",
  ).length;
  const deadlineOrInterviewCount = events.filter(
    (e) => e.eventType === "admission_deadline" || e.eventType === "interview",
  ).length;

  const siteOrigin = (
    getCanonicalSiteUrl() ?? new URL("https://www.muse-planet.com")
  ).origin;
  const pageUrl = `${siteOrigin}/schools/events`;

  const breadcrumbJsonLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "首頁", item: `${siteOrigin}/` },
      {
        "@type": "ListItem",
        position: 2,
        name: "全港學校",
        item: `${siteOrigin}/schools`,
      },
      {
        "@type": "ListItem",
        position: 3,
        name: "開放日及簡介會時間表",
        item: pageUrl,
      },
    ],
  };

  return (
    <div className="site-frame">
      <SiteHeader />

      <main className="school-detail-main">
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbJsonLd) }}
        />

        {/* Breadcrumb & Hero */}
        <section className="page-shell school-detail-top">
          <div className="school-breadcrumb-bar">
            <Link href="/schools" className="school-back-pill">
              <ArrowLeft size={15} strokeWidth={2} aria-hidden="true" />
              <span>返回全港學校大廳</span>
            </Link>

            <nav className="school-breadcrumb" aria-label="頁面路徑">
              <Link href="/">首頁</Link>
              <ChevronRight size={13} aria-hidden="true" />
              <Link href="/schools">全港學校</Link>
              <ChevronRight size={13} aria-hidden="true" />
              <span aria-current="page">開放日及簡介會時間表</span>
            </nav>
          </div>

          <header className="landing-hero-card">
            <div className="landing-hero-top">
              <span className="school-badge school-badge--lg school-badge--apricot">
                <Calendar size={13} strokeWidth={2.2} aria-hidden="true" />
                <span>2026-2027 香港學校升學活動日程</span>
              </span>
            </div>

            <h1 className="landing-hero-title">
              全港學校開放日及簡介會時間表
            </h1>
            <p className="landing-hero-desc">
              按日期由近至遠彙整香港幼稚園、小學及中學開放日、入學簡介會、報名截止及面試日程。支援即時篩選月份、18 區與階段，並可切換查閱本學年已舉行紀錄作來年參考。
            </p>

            <div className="landing-kpi-grid" aria-label="近期活動統計">
              <div className="landing-kpi-card landing-kpi-card--highlight">
                <span className="landing-kpi-icon school-stat-icon--sage">
                  <CalendarClock size={18} strokeWidth={2} aria-hidden="true" />
                </span>
                <div>
                  <p className="landing-kpi-value">{events.length}</p>
                  <p className="landing-kpi-label">即將舉行活動總數</p>
                </div>
              </div>

              <div className="landing-kpi-card">
                <span className="landing-kpi-icon school-stat-icon--sage">
                  <Sparkles size={18} strokeWidth={2} aria-hidden="true" />
                </span>
                <div>
                  <p className="landing-kpi-value">{openDayCount}</p>
                  <p className="landing-kpi-label">校園開放日</p>
                </div>
              </div>

              <div className="landing-kpi-card">
                <span className="landing-kpi-icon school-stat-icon--ocean">
                  <Megaphone size={18} strokeWidth={2} aria-hidden="true" />
                </span>
                <div>
                  <p className="landing-kpi-value">{infoSessionCount}</p>
                  <p className="landing-kpi-label">入學簡介會</p>
                </div>
              </div>

              <div className="landing-kpi-card">
                <span className="landing-kpi-icon school-stat-icon--apricot">
                  <Clock3 size={18} strokeWidth={2} aria-hidden="true" />
                </span>
                <div>
                  <p className="landing-kpi-value">{deadlineOrInterviewCount}</p>
                  <p className="landing-kpi-label">報名截止／面試提醒</p>
                </div>
              </div>
            </div>
          </header>
        </section>

        {/* Interactive Timetable */}
        <section
          className="page-shell school-detail-section"
          aria-labelledby="events-timetable-heading"
        >
          <div className="school-section-header">
            <span
              className="school-section-icon school-section-icon--apricot"
              aria-hidden="true"
            >
              <Calendar size={18} strokeWidth={2} />
            </span>
            <div>
              <p className="school-section-kicker">
                UPCOMING OPEN DAYS &amp; INFO SESSIONS
              </p>
              <h2 id="events-timetable-heading">即將舉行學校活動一覽</h2>
            </div>
          </div>

          <SchoolEventsExplorer
            events={events}
            pastEvents={pastEvents}
            todayIso={todayIso}
          />
        </section>

        <div className="page-shell school-disclaimer-wrap">
          <SchoolDisclaimer variant="events" />
        </div>
      </main>

      <SiteFooter />
    </div>
  );
}
