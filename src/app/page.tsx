import Link from "next/link";
import {
  ArrowDown,
  ArrowRight,
  ArrowUpRight,
  Baby,
  BookOpen,
  BookOpenText,
  CalendarDays,
  Compass,
  Globe2,
  GraduationCap,
  HeartHandshake,
  HeartPulse,
  Landmark,
  MapPinned,
  Newspaper,
  Orbit,
  School,
  Search,
  Sparkles,
  ShieldCheck,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { ContentCard, PastDailyNewsCard } from "@/components/content-card";
import { PlanetIllustration } from "@/components/planet-illustration";
import { HomeUpcomingEvents } from "@/components/schools/home-upcoming-events";
import { SectionHeading } from "@/components/section-heading";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { getHomeContent } from "@/lib/content";
import {
  getUpcomingSchoolEventsCount,
  getUpcomingSchoolEventsPreview,
} from "@/lib/school-events-server";
import { getSchoolDirectoryStats } from "@/lib/schools";

type Topic = {
  slug: string;
  number: string;
  label: string;
  title: string;
  description: string;
  Icon: LucideIcon;
  tone: "sage" | "clay" | "oat";
};

const topics: Topic[] = [
  {
    slug: "education-paths",
    number: "01",
    label: "EDUCATION PATHS",
    title: "升學遊學",
    description: "從教育資訊到遊學探索，替每一個成長階段多留一點從容。",
    Icon: Compass,
    tone: "sage",
  },
  {
    slug: "study-skills",
    number: "02",
    label: "LITTLE STEPS",
    title: "學習技巧",
    description: "把學習拆成可實踐的小步驟，陪孩子找到自己的節奏。",
    Icon: Sparkles,
    tone: "clay",
  },
  {
    slug: "health-tips",
    number: "03",
    label: "HEALTH TIPS",
    title: "健康 Tips",
    description: "從身心健康到親子情緒，讓照顧與成長都被好好看見。",
    Icon: HeartPulse,
    tone: "oat",
  },
];

const schoolStageShortcuts: ReadonlyArray<{
  key: string;
  label: string;
  tone: "apricot" | "sage" | "ocean" | "terracotta" | "indigo";
  Icon: LucideIcon;
}> = [
  { key: "kindergarten", label: "幼稚園", tone: "apricot", Icon: Baby },
  { key: "primary", label: "小學", tone: "sage", Icon: BookOpen },
  { key: "secondary", label: "中學", tone: "ocean", Icon: GraduationCap },
  { key: "special", label: "特殊學校", tone: "terracotta", Icon: HeartHandshake },
  { key: "international", label: "國際學校", tone: "indigo", Icon: Globe2 },
];

export const dynamic = "force-dynamic";

export default async function Home() {
  const [homeContent, schoolStats, upcomingEventsCount, upcomingEventsPreview] =
    await Promise.all([
      getHomeContent(),
      getSchoolDirectoryStats(),
      getUpcomingSchoolEventsCount(),
      getUpcomingSchoolEventsPreview(6),
    ]);

  return (
    <div className="site-frame">
      <SiteHeader />

      <main>
        <section className="page-shell hero hero--planet" aria-labelledby="hero-title">
          <div className="hero-copy">
            <p className="eyebrow">
              <span className="eyebrow-dot" aria-hidden="true" />
              香港親子升學與教育資訊平台
            </p>
            <h1 className="hero-title" id="hero-title">
              <span className="hero-brand-kicker">沐智星球 Muse Planet</span>
              <span className="hero-title-line">讓資訊有方向，</span>
              <span className="hero-title-highlight">陪孩子自在探索成長。</span>
            </h1>
            <p className="hero-description">
              沐智星球 Muse Planet 是一個香港親子升學與教育資訊平台，提供全港學校資料庫查詢、開放日及升學日程整理，以及會員個人收藏與學習工具服務。
            </p>
            <div className="hero-actions">
              <Link
                className="button-events-hero"
                href="/schools/events"
                aria-label="前往 2026-27 學校開放日及簡介會時間表"
              >
                <span className="hero-events-icon-wrap" aria-hidden="true">
                  <CalendarDays size={17} strokeWidth={2.1} />
                  <span className="hero-events-pulse-dot" />
                </span>
                <span className="hero-events-label">2026-27 學校開放日／簡介會</span>
                <span className="hero-events-pill">
                  <span>
                    {upcomingEventsCount > 0
                      ? `${upcomingEventsCount} 場近期活動`
                      : "最新時間表"}
                  </span>
                  <ArrowRight size={13} strokeWidth={2.3} aria-hidden="true" />
                </span>
              </Link>
              <Link className="button-primary" href="/schools">
                <School size={16} strokeWidth={1.9} aria-hidden="true" />
                搜尋全港學校
                <ArrowRight size={15} strokeWidth={1.9} aria-hidden="true" />
              </Link>
              <div className="hero-actions-secondary">
                <a className="button-quiet" href="#topics">
                  探索成長主題
                  <ArrowDown size={15} strokeWidth={1.8} aria-hidden="true" />
                </a>
                <a className="button-quiet" href="#promise">
                  了解平台理念
                  <ArrowUpRight size={15} strokeWidth={1.8} aria-hidden="true" />
                </a>
              </div>
            </div>
            <p className="hero-footnote">
              <Orbit size={16} strokeWidth={1.7} aria-hidden="true" />
              有來源可循，陪伴更有餘裕
            </p>
          </div>

          <div className="hero-visual">
            <PlanetIllustration className="hero-planet-illustration" />
            <div className="hero-planet-badge hero-planet-badge--news">
              <span className="hero-planet-badge-icon"><Newspaper size={17} aria-hidden="true" /></span>
              <span><strong>每日快訊</strong><small>來源清晰可追溯</small></span>
            </div>
            <div className="hero-planet-badge hero-planet-badge--official">
              <span className="hero-planet-badge-icon"><Landmark size={17} aria-hidden="true" /></span>
              <span><strong>焦點資訊</strong><small>官方與重要消息整理</small></span>
            </div>
            <span className="hero-visual-index" aria-hidden="true">
              MUSE PLANET · GROW WITH WISDOM
            </span>
          </div>
        </section>

        <HomeUpcomingEvents events={upcomingEventsPreview} />

        <section className="page-shell daily-section" id="today" aria-labelledby="daily-title">
          <SectionHeading
            headingId="daily-title"
            icon={Newspaper}
            kicker="01 · DAILY NOTES"
            title="今日教育快訊"
            description="重要消息一眼掌握，每則都看得見資料來源。"
            sideNote="給忙碌日常的一點好整理"
          />
          {homeContent.dailyNewsUnavailable ? (
            <ContentEmpty
              title="今日快訊暫時無法載入"
              description="內容服務目前未能回應，請稍後再試。"
              unavailable
            />
          ) : homeContent.dailyNews.length ? (
            <div className="content-card-list">
              {homeContent.dailyNews.map((item) => (
                <ContentCard key={item.id} item={item} label="今日快訊" inPageModal />
              ))}
              <PastDailyNewsCard items={homeContent.pastDailyNews} />
            </div>
          ) : (
            <ContentEmpty
              title="目前暫無已核實的最新快訊"
              description="此處只會呈現 24 小時內仍有效、已發布且可見的來源摘要。"
            />
          )}
        </section>

        <section
          className="page-shell edb-section"
          id="edb"
          aria-labelledby="edb-title"
        >
          <SectionHeading
            headingId="edb-title"
            icon={Landmark}
            kicker="02 · FEATURED UPDATES"
            title="焦點資訊"
            description="教育局官方公告與重要升學教育消息，清楚收在一起。"
            sideNote="重要消息 · 來源可追溯"
          />
          {homeContent.edbOfficialUnavailable ? (
            <ContentEmpty
              title="焦點資訊暫時無法載入"
              description="內容服務目前未能回應，請稍後再試。"
              unavailable
            />
          ) : homeContent.edbOfficial.length ? (
            <div className="content-card-list content-card-list--official">
              {homeContent.edbOfficial.map((item) => (
                <ContentCard key={item.id} item={item} label="焦點資訊" />
              ))}
            </div>
          ) : (
            <ContentEmpty
              title="目前未有已發布的焦點資訊"
              description="草稿與未公開內容不會出現在前台。"
            />
          )}
        </section>

        <section
          className="page-shell home-schools-section"
          id="schools"
          aria-labelledby="home-schools-title"
        >
          <div className="home-schools-card">
            <div className="home-schools-copy">
              <p className="eyebrow">
                <span className="section-heading-icon" aria-hidden="true">
                  <School size={14} strokeWidth={2} />
                </span>
                <span>03 · HK SCHOOL DIRECTORY</span>
              </p>
              <h2 className="home-schools-title" id="home-schools-title">
                全港學校搜尋大廳
              </h2>
              <p className="home-schools-desc">
                {schoolStats.total > 0
                  ? `完整收錄全港 18 區 ${schoolStats.total.toLocaleString("zh-HK")} 間幼稚園、小學、中學、特殊及國際學校，支援校名與地址搜尋、互動地圖及同區學校比較。`
                  : "一站式查閱全港 18 區幼稚園、小學、中學、特殊及國際學校檔案，支援即時篩選、互動地圖與聯絡資訊。"}
              </p>

              <form
                action="/schools"
                method="get"
                className="home-schools-search"
                role="search"
              >
                <label htmlFor="home-school-q" className="sr-only">
                  搜尋全港學校中英文校名或地址
                </label>
                <div className="home-schools-input-wrap">
                  <Search
                    size={17}
                    strokeWidth={2}
                    className="home-schools-input-icon"
                    aria-hidden="true"
                  />
                  <input
                    id="home-school-q"
                    type="search"
                    name="q"
                    placeholder="輸入校名或地區關鍵字，立即查閱學校檔案..."
                    className="home-schools-input"
                  />
                </div>
                <button type="submit" className="home-schools-submit">
                  <span>立即搜尋</span>
                  <ArrowRight size={15} strokeWidth={2} aria-hidden="true" />
                </button>
              </form>

              <div className="home-schools-shortcuts" aria-label="按學校階段快速瀏覽">
                {schoolStageShortcuts.map(({ key, label, tone, Icon }) => (
                  <Link
                    key={key}
                    href={`/schools?category=${key}`}
                    className={`school-badge school-badge--lg school-badge--interactive school-badge--${tone}`}
                  >
                    <Icon size={14} strokeWidth={2} aria-hidden="true" />
                    <span>{label}</span>
                  </Link>
                ))}
              </div>
            </div>

            <div className="home-schools-aside">
              <div className="home-schools-stat-box">
                <div className="home-schools-stat-row">
                  <span className="home-schools-stat-icon" aria-hidden="true">
                    <School size={18} strokeWidth={1.9} />
                  </span>
                  <div>
                    <strong>
                      {schoolStats.total > 0
                        ? `${schoolStats.total.toLocaleString("zh-HK")}+`
                        : "3,400+"}
                    </strong>
                    <span>全港註冊學校檔案</span>
                  </div>
                </div>
                <div className="home-schools-stat-row">
                  <span
                    className="home-schools-stat-icon home-schools-stat-icon--apricot"
                    aria-hidden="true"
                  >
                    <MapPinned size={18} strokeWidth={1.9} />
                  </span>
                  <div>
                    <strong>全港 18 區</strong>
                    <span>內嵌互動地圖與一鍵導航</span>
                  </div>
                </div>
              </div>

              <Link href="/schools" className="button-primary home-schools-cta">
                <span>進入全港學校搜尋大廳</span>
                <ArrowRight size={16} strokeWidth={2} aria-hidden="true" />
              </Link>
            </div>
          </div>
        </section>

        <section className="topics-section" id="topics" aria-labelledby="topics-title">
          <div className="page-shell">
            <SectionHeading
              headingId="topics-title"
              icon={Compass}
              kicker="04 · FIND YOUR TOPIC"
              title="每個成長階段，都有值得看的事"
              description="升學、學習與健康，挑選家庭此刻最關心的方向。"
              sideNote="挑一個此刻最關心的方向"
            />
            <div className="topic-grid">
              {topics.map(({ slug, number, label, title, description, Icon, tone }) => (
                <Link
                  className="topic-card"
                  data-tone={tone}
                  href={`/topics/${slug}`}
                  key={slug}
                  aria-label={`探索「${title}」主題文章`}
                >
                  <div className="topic-card-top">
                    <span className="topic-number">{number} / 03</span>
                    <span className="topic-icon" aria-hidden="true">
                      <Icon size={21} strokeWidth={1.7} />
                    </span>
                  </div>
                  <p className="topic-label">{label}</p>
                  <h3>{title}</h3>
                  <p className="topic-description">{description}</p>
                  <span className="topic-arrow" aria-hidden="true">
                    <ArrowUpRight size={17} strokeWidth={1.7} />
                  </span>
                </Link>
              ))}
            </div>
          </div>
        </section>

        <section className="page-shell promise-section" id="promise" aria-labelledby="promise-title">
          <div className="promise-intro">
            <p className="eyebrow">
              <span className="section-heading-icon"><ShieldCheck size={14} aria-hidden="true" /></span>
              OUR EDITORIAL PROMISE
            </p>
            <h2 id="promise-title">
              好資訊，不只是讀到；
              <span>還要知道它從哪裡來。</span>
            </h2>
          </div>
          <div className="promise-note">
            <span className="promise-icon" aria-hidden="true">
              <Orbit size={20} strokeWidth={1.6} />
            </span>
            <p>
              以來源透明、清楚易讀與尊重家庭步調為整理原則。把判斷資訊的線索交還給家長，讓陪伴回到日常。
            </p>
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}

function ContentEmpty({
  title,
  description,
  unavailable = false,
}: {
  title: string;
  description: string;
  unavailable?: boolean;
}) {
  return (
    <div
      className="content-empty"
      data-state={unavailable ? "unavailable" : "empty"}
      role={unavailable ? "alert" : "status"}
    >
      <span className="content-empty-icon" aria-hidden="true">
        <BookOpenText size={20} strokeWidth={1.6} />
      </span>
      <div>
        <h3>{title}</h3>
        <p>{description}</p>
      </div>
    </div>
  );
}
