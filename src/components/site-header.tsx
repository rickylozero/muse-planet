import Link from "next/link";
import { ArrowUpRight, Menu, Orbit } from "lucide-react";
import { WeatherWidget } from "@/components/weather-widget";

const navigation = [
  { href: "/#today", label: "每日快訊" },
  { href: "/#edb", label: "焦點資訊" },
  { href: "/#topics", label: "主題探索" },
  { href: "/#promise", label: "平台理念" },
  // 之後第三階段與會員功能上線時，取消以下註解即可顯示：
  // { href: "/schools", label: "學校資訊" },
  // { href: "/login", label: "登入 / 註冊" },
];

export function SiteHeader() {
  return (
    <header className="site-header">
      <div className="page-shell header-inner">
        <Link href="/" className="brand" aria-label="沐智星球親子平台首頁">
          <span className="brand-mark" aria-hidden="true">
            <Orbit size={27} strokeWidth={1.8} />
            <span className="brand-metal-star brand-metal-star--one" />
            <span className="brand-metal-star brand-metal-star--two" />
            <span className="brand-metal-star brand-metal-star--three" />
          </span>
          <span className="brand-copy">
            <span className="brand-name">沐智星球親子平台</span>
            <span className="brand-tagline">MUSE PLANET · WISDOM FOR FAMILIES</span>
          </span>
        </Link>

        <nav className="top-nav" aria-label="主要導覽">
          {navigation.map((item) => (
            <Link className="nav-link" href={item.href} key={item.href}>
              {item.label}
            </Link>
          ))}
        </nav>

        <Link className="header-cta" href="/#today">
          今日資訊
          <ArrowUpRight size={15} strokeWidth={1.8} aria-hidden="true" />
        </Link>
        <details className="mobile-nav">
          <summary aria-label="開啟或關閉網站選單">
            <Menu size={18} strokeWidth={2} aria-hidden="true" />
            <span>選單</span>
          </summary>
          <nav className="mobile-nav-panel" aria-label="行動版網站導覽">
            {navigation.map((item) => (
              <Link className="mobile-nav-link" href={item.href} key={item.href}>
                {item.label}
              </Link>
            ))}
          </nav>
        </details>
      </div>
      <WeatherWidget />
    </header>
  );
}
