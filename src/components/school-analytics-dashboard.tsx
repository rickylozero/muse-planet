import Link from "next/link";
import {
  ArrowRight,
  Baby,
  BarChart3,
  BookOpen,
  Compass,
  Globe2,
  GraduationCap,
  Hash,
  HeartHandshake,
  Landmark,
  Languages,
  Link2,
  MapPin,
  Sparkles,
  Wallet,
} from "lucide-react";
import { getHkDistrictByName, HK_SCHOOL_NETS } from "@/lib/hk-regions";
import type { SchoolAnalyticsData } from "@/lib/school-constants";

export function SchoolAnalyticsDashboard({
  analytics,
}: {
  analytics: SchoolAnalyticsData;
}) {
  if (analytics.unavailable || analytics.total === 0) {
    return null;
  }

  const quickShortcuts = [
    {
      key: "through-train",
      title: "一條龍學校",
      subtitle: "中小學銜接升學路線",
      count: analytics.quickShortcuts.throughTrain,
      href: "/schools?tag=through-train",
      tone: "sage" as const,
      Icon: Link2,
    },
    {
      key: "dss",
      title: "直資學校",
      subtitle: "直接資助計劃中小學",
      count: analytics.quickShortcuts.dss,
      href: "/schools?finance=%E7%9B%B4%E6%8E%A5%E8%B3%87%E5%8A%A9%E8%A8%88%E5%8A%83",
      tone: "apricot" as const,
      Icon: Landmark,
    },
    {
      key: "emi",
      title: "英文中學",
      subtitle: "以英語為主要教學語言",
      count: analytics.quickShortcuts.emi,
      href: "/schools?category=secondary&tag=emi",
      tone: "ocean" as const,
      Icon: Languages,
    },
    {
      key: "free-kg",
      title: "免費幼稚園",
      subtitle: "參加幼稚園教育計劃",
      count: analytics.quickShortcuts.freeKg,
      href: "/schools?category=kindergarten&tag=free-kg",
      tone: "terracotta" as const,
      Icon: Wallet,
    },
  ];

  return (
    <section
      className="schools-dashboard"
      aria-labelledby="schools-dashboard-title"
    >
      <div className="schools-dashboard-header">
        <div>
          <p className="school-section-kicker">
            INTERACTIVE HONG KONG SCHOOL INSIGHTS
          </p>
          <h2 id="schools-dashboard-title">香港學校即時數據一覽</h2>
        </div>
        <p className="schools-dashboard-note">
          全港合共 <strong>{analytics.total.toLocaleString("zh-HK")}</strong>{" "}
          間學校（已合併幼稚園不同班制及特殊學校中小學部），點擊任一數據或捷徑即刻開始瀏覽。
        </p>
      </div>

      {/* 1. Full-HK 4-Stage Overview KPI Cards */}
      <div
        className="dashboard-kpi-grid dashboard-kpi-grid--four"
        aria-label="全港 4 階段學校統計"
      >
        <Link
          href="/schools?category=kindergarten"
          className="dashboard-kpi-card"
          data-tone="apricot"
        >
          <div className="dashboard-kpi-top">
            <span className="dashboard-kpi-icon dashboard-kpi-icon--apricot">
              <Baby size={19} strokeWidth={1.9} aria-hidden="true" />
            </span>
            <ArrowRight
              size={15}
              strokeWidth={2}
              className="dashboard-kpi-arrow"
              aria-hidden="true"
            />
          </div>
          <p className="dashboard-kpi-value">
            {analytics.kindergarten.toLocaleString("zh-HK")}
          </p>
          <p className="dashboard-kpi-label">幼稚園</p>
          <p className="dashboard-kpi-sub">已合併同校上下午及全日班</p>
        </Link>

        <Link
          href="/schools?category=primary"
          className="dashboard-kpi-card"
          data-tone="sage"
        >
          <div className="dashboard-kpi-top">
            <span className="dashboard-kpi-icon dashboard-kpi-icon--sage">
              <BookOpen size={19} strokeWidth={1.9} aria-hidden="true" />
            </span>
            <ArrowRight
              size={15}
              strokeWidth={2}
              className="dashboard-kpi-arrow"
              aria-hidden="true"
            />
          </div>
          <p className="dashboard-kpi-value">
            {analytics.primary.toLocaleString("zh-HK")}
          </p>
          <p className="dashboard-kpi-label">小學</p>
          <p className="dashboard-kpi-sub">
            涵蓋全港 {analytics.availableSchoolNets.length} 個小一校網
          </p>
        </Link>

        <Link
          href="/schools?category=secondary"
          className="dashboard-kpi-card"
          data-tone="ocean"
        >
          <div className="dashboard-kpi-top">
            <span className="dashboard-kpi-icon dashboard-kpi-icon--ocean">
              <GraduationCap size={19} strokeWidth={1.9} aria-hidden="true" />
            </span>
            <ArrowRight
              size={15}
              strokeWidth={2}
              className="dashboard-kpi-arrow"
              aria-hidden="true"
            />
          </div>
          <p className="dashboard-kpi-value">
            {analytics.secondary.toLocaleString("zh-HK")}
          </p>
          <p className="dashboard-kpi-label">中學</p>
          <p className="dashboard-kpi-sub">官津、直資及私立中學</p>
        </Link>

        <div className="dashboard-kpi-card dashboard-kpi-card--split">
          <div className="dashboard-kpi-top">
            <span className="dashboard-kpi-icon dashboard-kpi-icon--indigo">
              <Globe2 size={19} strokeWidth={1.9} aria-hidden="true" />
            </span>
            <span className="dashboard-kpi-tag">多元選擇</span>
          </div>
          <p className="dashboard-kpi-value">
            {analytics.internationalAndSpecial.toLocaleString("zh-HK")}
          </p>
          <p className="dashboard-kpi-label">國際／特殊學校</p>
          <div className="dashboard-kpi-split-links">
            <Link
              href="/schools?category=international"
              className="school-badge school-badge--indigo school-badge--interactive"
            >
              <Globe2 size={11} aria-hidden="true" />
              <span>國際 {analytics.international}</span>
            </Link>
            <Link
              href="/schools?category=special"
              className="school-badge school-badge--terracotta school-badge--interactive"
            >
              <HeartHandshake size={11} aria-hidden="true" />
              <span>特殊 {analytics.special}</span>
            </Link>
          </div>
        </div>
      </div>

      {/* 2. Quick Shortcuts: Through-Train / DSS / EMI / Free KG */}
      <div
        className="dashboard-panel"
        aria-labelledby="dashboard-shortcuts-title"
      >
        <div className="dashboard-panel-head">
          <div className="dashboard-panel-title-wrap">
            <span className="dashboard-panel-icon dashboard-panel-icon--apricot">
              <Sparkles size={17} strokeWidth={2} aria-hidden="true" />
            </span>
            <div>
              <h3 id="dashboard-shortcuts-title">家長常用快速捷徑</h3>
              <p>一鍵探索一條龍、直資、英文中學及免費幼稚園名單</p>
            </div>
          </div>
        </div>

        <div className="dashboard-shortcuts-grid">
          {quickShortcuts.map(({ key, title, subtitle, count, href, tone, Icon }) => (
            <Link
              key={key}
              href={href}
              className="dashboard-shortcut-card"
              data-tone={tone}
            >
              <span
                className={`dashboard-shortcut-icon school-stat-icon--${tone}`}
                aria-hidden="true"
              >
                <Icon size={18} strokeWidth={2} />
              </span>
              <div className="dashboard-shortcut-body">
                <div className="dashboard-shortcut-head">
                  <strong>{title}</strong>
                  {count > 0 ? (
                    <span className="dashboard-shortcut-count">
                      {count.toLocaleString("zh-HK")} 間
                    </span>
                  ) : null}
                </div>
                <p>{subtitle}</p>
              </div>
              <ArrowRight
                size={15}
                strokeWidth={2}
                className="dashboard-shortcut-arrow"
                aria-hidden="true"
              />
            </Link>
          ))}
        </div>
      </div>

      {/* 3. Popular Primary 1 School Nets */}
      {analytics.popularSchoolNets.length > 0 ? (
        <div className="dashboard-panel" aria-labelledby="dashboard-nets-title">
          <div className="dashboard-panel-head">
            <div className="dashboard-panel-title-wrap">
              <span className="dashboard-panel-icon dashboard-panel-icon--sage">
                <Hash size={17} strokeWidth={2} aria-hidden="true" />
              </span>
              <div>
                <h3 id="dashboard-nets-title">熱門小一校網快選</h3>
                <p>點選校網直接切換至小學階段並列出該校網所有官津小學</p>
              </div>
            </div>
            <span className="dashboard-panel-badge">
              共收錄 {analytics.availableSchoolNets.length} 個校網
            </span>
          </div>

          <div className="dashboard-nets-grid">
            {analytics.popularSchoolNets.map((netItem) => (
              <Link
                key={netItem.net}
                href={`/schools/net/${encodeURIComponent(netItem.net)}`}
                className="dashboard-net-card"
              >
                <div className="dashboard-net-top">
                  <span className="dashboard-net-code">{netItem.net} 網</span>
                  <span className="dashboard-net-count">
                    {netItem.count} 間小學
                  </span>
                </div>
                <p className="dashboard-net-area">{netItem.areaLabel}</p>
                <span className="dashboard-net-cta">
                  進入校網專頁
                  <ArrowRight size={13} strokeWidth={2.2} aria-hidden="true" />
                </span>
              </Link>
            ))}
          </div>

          <div
            className="dashboard-all-nets-strip"
            aria-label="全港 36 個小一校網快速入口"
          >
            <span className="dashboard-all-nets-label">全港 36 個小一校網：</span>
            <div className="dashboard-all-nets-pills">
              {HK_SCHOOL_NETS.map((net) => (
                <Link
                  key={net.code}
                  href={`/schools/net/${net.code}`}
                  className="dashboard-net-mini-pill"
                  title={`${net.code} 校網（${net.areaLabel}）`}
                >
                  {net.code} 網
                </Link>
              ))}
            </div>
          </div>
        </div>
      ) : null}

      {/* 4. 18-District Distribution Chart Grouped by Region */}
      <div
        className="dashboard-panel"
        aria-labelledby="dashboard-districts-title"
      >
        <div className="dashboard-panel-head">
          <div className="dashboard-panel-title-wrap">
            <span className="dashboard-panel-icon dashboard-panel-icon--ocean">
              <BarChart3 size={17} strokeWidth={2} aria-hidden="true" />
            </span>
            <div>
              <h3 id="dashboard-districts-title">全港 18 區學校分佈</h3>
              <p>按香港島、九龍、新界及離島即時統計，點擊任一分區進入專屬地區學校頁</p>
            </div>
          </div>
          <span className="dashboard-panel-badge">
            <Compass size={13} aria-hidden="true" />
            <span>進入 18 區專頁</span>
          </span>
        </div>

        <div className="dashboard-regions-grid">
          {analytics.districtsByRegion.map((regionGroup) => (
            <div
              key={regionGroup.region}
              className="dashboard-region-card"
              data-tone={regionGroup.tone}
            >
              <div className="dashboard-region-head">
                <h4>
                  <MapPin size={14} strokeWidth={2.1} aria-hidden="true" />
                  <span>{regionGroup.region}</span>
                </h4>
                <span className="dashboard-region-total">
                  {regionGroup.total.toLocaleString("zh-HK")} 間
                </span>
              </div>

              <div className="dashboard-district-bars">
                {regionGroup.districts.map((item) => {
                  const pct =
                    analytics.maxDistrictCount > 0
                      ? Math.max(
                          Math.round(
                            (item.count / analytics.maxDistrictCount) * 100,
                          ),
                          6,
                        )
                      : 0;
                  const districtInfo = getHkDistrictByName(item.district);
                  const districtHref = districtInfo
                    ? `/schools/district/${districtInfo.slug}`
                    : `/schools?district=${encodeURIComponent(item.district)}`;
                  return (
                    <Link
                      key={item.district}
                      href={districtHref}
                      className="dashboard-district-row"
                      aria-label={`查看${item.district}學校專頁（共 ${item.count} 間）`}
                    >
                      <span className="dashboard-district-name">
                        {item.district}
                      </span>
                      <span
                        className="dashboard-district-track"
                        aria-hidden="true"
                      >
                        <span
                          className={`dashboard-district-fill dashboard-district-fill--${regionGroup.tone}`}
                          style={{ width: `${pct}%` }}
                        />
                      </span>
                      <strong className="dashboard-district-count">
                        {item.count}
                      </strong>
                    </Link>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* 5. Finance Type Stacked Bar */}
      {analytics.financeBreakdown.length > 0 ? (
        <div
          className="dashboard-panel"
          aria-labelledby="dashboard-finance-title"
        >
          <div className="dashboard-panel-head">
            <div className="dashboard-panel-title-wrap">
              <span className="dashboard-panel-icon dashboard-panel-icon--apricot">
                <Landmark size={17} strokeWidth={2} aria-hidden="true" />
              </span>
              <div>
                <h3 id="dashboard-finance-title">資助類別比例分佈</h3>
                <p>點擊色塊或下方圖例即可篩選對應辦學類型</p>
              </div>
            </div>
            <span className="dashboard-panel-badge">
              總計 {analytics.total.toLocaleString("zh-HK")} 間
            </span>
          </div>

          <div
            className="dashboard-stacked-bar"
            role="group"
            aria-label="全港學校資助類別比例條"
          >
            {analytics.financeBreakdown.map((item) => (
              <Link
                key={item.key}
                href={`/schools?finance=${encodeURIComponent(item.filterValue)}`}
                className={`dashboard-stacked-segment dashboard-stacked-segment--${item.tone}`}
                style={{ width: `${Math.max(item.percentage, 1.5)}%` }}
                title={`${item.label}：${item.count.toLocaleString("zh-HK")} 間 (${item.percentage}%)`}
                aria-label={`篩選${item.label}學校（${item.count} 間，佔 ${item.percentage}%）`}
              >
                {item.percentage >= 8 ? <span>{item.percentage}%</span> : null}
              </Link>
            ))}
          </div>

          <div className="dashboard-finance-legend">
            {analytics.financeBreakdown.map((item) => (
              <Link
                key={item.key}
                href={`/schools?finance=${encodeURIComponent(item.filterValue)}`}
                className="dashboard-legend-chip"
              >
                <span
                  className={`dashboard-legend-dot dashboard-legend-dot--${item.tone}`}
                  aria-hidden="true"
                />
                <span className="dashboard-legend-name">{item.label}</span>
                <strong className="dashboard-legend-count">
                  {item.count.toLocaleString("zh-HK")} 間
                </strong>
                <span className="dashboard-legend-pct">{item.percentage}%</span>
              </Link>
            ))}
          </div>
        </div>
      ) : null}
    </section>
  );
}
