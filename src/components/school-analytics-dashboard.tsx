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
  MapPin,
  School,
} from "lucide-react";
import type { SchoolAnalyticsData } from "@/lib/school-constants";

export function SchoolAnalyticsDashboard({
  analytics,
}: {
  analytics: SchoolAnalyticsData;
}) {
  if (analytics.unavailable || analytics.total === 0) {
    return null;
  }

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
          已套用幼稚園合併規則（同校名同地址合併班制、中小學獨立），點擊任何數據卡片或圖表即可即時篩選。
        </p>
      </div>

      {/* 1. Full-HK Overview KPI Cards */}
      <div className="dashboard-kpi-grid" aria-label="全港學校分類統計">
        <Link
          href="#schools-results"
          className="dashboard-kpi-card dashboard-kpi-card--total"
        >
          <div className="dashboard-kpi-top">
            <span className="dashboard-kpi-icon dashboard-kpi-icon--sage">
              <School size={19} strokeWidth={1.9} aria-hidden="true" />
            </span>
            <span className="dashboard-kpi-tag">全港合計</span>
          </div>
          <p className="dashboard-kpi-value">
            {analytics.total.toLocaleString("zh-HK")}
          </p>
          <p className="dashboard-kpi-label">全港註冊學校總數</p>
          <p className="dashboard-kpi-sub">已合併幼稚園不同班制</p>
        </Link>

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
          <p className="dashboard-kpi-sub">含幼稚園暨幼兒中心</p>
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
          <p className="dashboard-kpi-sub">涵蓋全港 36 個小一校網</p>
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
            <span className="dashboard-kpi-tag">多元課程</span>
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

      {/* 2. Finance Type Stacked Bar */}
      {analytics.financeBreakdown.length > 0 ? (
        <div className="dashboard-panel" aria-labelledby="dashboard-finance-title">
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
                {item.percentage >= 8 ? (
                  <span>{item.percentage}%</span>
                ) : null}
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

      {/* 3. Popular Primary 1 School Nets */}
      {analytics.popularSchoolNets.length > 0 ? (
        <div className="dashboard-panel" aria-labelledby="dashboard-nets-title">
          <div className="dashboard-panel-head">
            <div className="dashboard-panel-title-wrap">
              <span className="dashboard-panel-icon dashboard-panel-icon--sage">
                <Hash size={17} strokeWidth={2} aria-hidden="true" />
              </span>
              <div>
                <h3 id="dashboard-nets-title">熱門小一校網快速入口</h3>
                <p>點選校網即時查看該網內所有官立及資助小學</p>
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
                href={`/schools?schoolNet=${encodeURIComponent(netItem.net)}`}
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
                  查看校網名單
                  <ArrowRight size={13} strokeWidth={2.2} aria-hidden="true" />
                </span>
              </Link>
            ))}
          </div>
        </div>
      ) : null}

      {/* 4. 18-District Distribution Chart Grouped by Region */}
      <div className="dashboard-panel" aria-labelledby="dashboard-districts-title">
        <div className="dashboard-panel-head">
          <div className="dashboard-panel-title-wrap">
            <span className="dashboard-panel-icon dashboard-panel-icon--ocean">
              <BarChart3 size={17} strokeWidth={2} aria-hidden="true" />
            </span>
            <div>
              <h3 id="dashboard-districts-title">全港 18 區學校分佈</h3>
              <p>按香港島、九龍、新界及離島即時聚合，點擊任一分區即刻篩選</p>
            </div>
          </div>
          <span className="dashboard-panel-badge">
            <Compass size={13} aria-hidden="true" />
            <span>點擊分區篩選</span>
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
                  return (
                    <Link
                      key={item.district}
                      href={`/schools?district=${encodeURIComponent(item.district)}`}
                      className="dashboard-district-row"
                      aria-label={`篩選${item.district}學校（共 ${item.count} 間）`}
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
    </section>
  );
}
