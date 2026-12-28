import Link from "next/link";
import { ArrowUpRight, CalendarDays, Headphones, Menu, Orbit } from "lucide-react";
import { MemberNavMenu } from "@/components/member/member-nav-menu";
import { WeatherWidget } from "@/components/weather-widget";

const navigation: ReadonlyArray<{
  href: string;
  label: string;
  isEvents?: boolean;
  isLearn?: boolean;
}> = [
  { href: "/#today", label: "每日快訊" },
  { href: "/#edb", label: "焦點資訊" },
  { href: "/schools", label: "全港學校" },
  { href: "/schools/events", label: "開放日時間表", isEvents: true },
  { href: "/learn/dictation", label: "英文默書", isLearn: true },
  { href: "/#topics", label: "主題探索" },
];

export function SiteHeader() {
  return (
    <header className="site-header">
      <div className="page-shell header-inner">
        <Link href="/" className="brand" aria-label="沐智星球 Muse Planet 首頁">
          <span className="brand-mark" aria-hidden="true">
            <Orbit size={27} strokeWidth={1.8} />
            <span className="brand-metal-star brand-metal-star--one" />
            <span className="brand-metal-star brand-metal-star--two" />
            <span className="brand-metal-star brand-metal-star--three" />
          </span>
          <span className="brand-copy">
            <span className="brand-name">沐智星球 Muse Planet</span>
            <span className="brand-tagline">HK EDUCATION &amp; FAMILY PLATFORM</span>
          </span>
        </Link>

        <nav className="top-nav" aria-label="主要導覽">
          {navigation.map((item) => (
            <Link
              className={
                item.isEvents
                  ? "nav-link nav-link--events"
                  : item.isLearn
                    ? "nav-link nav-link--learn"
                    : "nav-link"
              }
              href={item.href}
              key={item.href}
            >
              {item.isEvents ? (
                <CalendarDays size={14} strokeWidth={2.1} aria-hidden="true" />
              ) : item.isLearn ? (
                <Headphones size={14} strokeWidth={2.1} aria-hidden="true" />
              ) : null}
              <span>{item.label}</span>
            </Link>
          ))}
        </nav>

        <div className="header-right-actions">
          <MemberNavMenu />
          <Link className="header-cta" href="/#today">
            今日資訊
            <ArrowUpRight size={15} strokeWidth={1.8} aria-hidden="true" />
          </Link>
        </div>

        <details className="mobile-nav">
          <summary aria-label="開啟或關閉網站選單">
            <Menu size={18} strokeWidth={2} aria-hidden="true" />
            <span>選單</span>
          </summary>
          <nav className="mobile-nav-panel" aria-label="行動版網站導覽">
            {navigation.map((item) => (
              <Link
                className={
                  item.isEvents
                    ? "mobile-nav-link mobile-nav-link--events"
                    : item.isLearn
                      ? "mobile-nav-link mobile-nav-link--learn"
                      : "mobile-nav-link"
                }
                href={item.href}
                key={item.href}
              >
                {item.isEvents ? (
                  <CalendarDays size={15} strokeWidth={2.1} aria-hidden="true" />
                ) : item.isLearn ? (
                  <Headphones size={15} strokeWidth={2.1} aria-hidden="true" />
                ) : null}
                <span>{item.label}</span>
              </Link>
            ))}
            <MemberNavMenu mobile />
          </nav>
        </details>
      </div>
      <WeatherWidget />
    </header>
  );
}
