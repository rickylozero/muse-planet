import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  Baby,
  BookOpen,
  ChevronRight,
  Compass,
  Globe2,
  GraduationCap,
  Hash,
  HeartHandshake,
  Landmark,
  MapPin,
  School,
} from "lucide-react";
import { DistrictSchoolExplorer } from "@/components/district-school-explorer";
import { SchoolDisclaimer } from "@/components/schools/school-disclaimer";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import {
  getHkDistrictBySlug,
  getNetsForDistrict,
  getSiblingDistricts,
} from "@/lib/hk-regions";
import { getUpcomingEventSchoolIdSet } from "@/lib/school-events-server";
import { getSchoolsByDistrict } from "@/lib/schools";
import { getCanonicalSiteUrl } from "@/lib/site-url";

export const dynamic = "force-dynamic";

type PageProps = {
  params: Promise<{ slug: string }>;
};

export async function generateMetadata({
  params,
}: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const district = getHkDistrictBySlug(slug);

  if (!district) {
    return {
      title: { absolute: "找不到地區學校資料｜全港學校資訊｜沐智星球" },
      robots: { index: false, follow: false },
    };
  }

  const schools = await getSchoolsByDistrict(district.name);
  const nets = getNetsForDistrict(district.name);
  const primaryCount = schools.filter((s) => s.stageKey === "primary").length;
  const secondaryCount = schools.filter((s) => s.stageKey === "secondary").length;
  const kgCount = schools.filter((s) => s.stageKey === "kindergarten").length;

  const netSummary =
    nets.length > 0
      ? `，涵蓋小一 ${nets.map((n) => `${n.code} 網`).join("、")}`
      : "";
  const titleText = `${district.name}學校名單（中學・小學・幼稚園）｜全港 18 區學校資訊｜沐智星球`;
  const description = `收錄香港${district.name}共 ${schools.length} 間學校最新教育局官方檔案（中學 ${secondaryCount} 間、小學 ${primaryCount} 間、幼稚園 ${kgCount} 間）${netSummary}，支援按階段及資助類別即時篩選與並排比較。`;

  return {
    title: { absolute: titleText },
    description,
    keywords: [
      `${district.name}學校`,
      `${district.name}小學`,
      `${district.name}中學`,
      `${district.name}幼稚園`,
      ...nets.map((n) => `${n.code}校網`),
      district.region,
      "香港學校名單",
      "沐智星球",
    ],
    alternates: { canonical: `/schools/district/${district.slug}` },
    openGraph: {
      type: "website",
      locale: "zh_HK",
      title: titleText,
      description,
      url: `/schools/district/${district.slug}`,
    },
    twitter: {
      card: "summary_large_image",
      title: titleText,
      description,
    },
  };
}

export default async function DistrictSchoolsPage({ params }: PageProps) {
  const { slug } = await params;
  const district = getHkDistrictBySlug(slug);

  if (!district) {
    notFound();
  }

  const [schools, upcomingEventSchoolIdSet] = await Promise.all([
    getSchoolsByDistrict(district.name),
    getUpcomingEventSchoolIdSet(),
  ]);
  const upcomingEventSchoolIds = Array.from(upcomingEventSchoolIdSet);
  const districtNets = getNetsForDistrict(district.name);
  const siblingDistricts = getSiblingDistricts(district.slug);

  const stageCounts = {
    total: schools.length,
    secondary: schools.filter((s) => s.stageKey === "secondary").length,
    primary: schools.filter((s) => s.stageKey === "primary").length,
    kindergarten: schools.filter((s) => s.stageKey === "kindergarten").length,
    special: schools.filter((s) => s.stageKey === "special").length,
    international: schools.filter((s) => s.stageKey === "international").length,
  };

  const financeMap = new Map<string, number>();
  for (const s of schools) {
    const key =
      s.financeType === "官立" ||
      s.financeType === "資助" ||
      s.financeType === "直接資助計劃" ||
      s.financeType === "私立"
        ? s.financeType
        : "其他";
    financeMap.set(key, (financeMap.get(key) ?? 0) + 1);
  }

  const financeSegments = [
    {
      key: "官立",
      label: "官立",
      count: financeMap.get("官立") ?? 0,
      tone: "ocean" as const,
    },
    {
      key: "資助",
      label: "資助",
      count: financeMap.get("資助") ?? 0,
      tone: "sage" as const,
    },
    {
      key: "直接資助計劃",
      label: "直資",
      count: financeMap.get("直接資助計劃") ?? 0,
      tone: "apricot" as const,
    },
    {
      key: "私立",
      label: "私立",
      count: financeMap.get("私立") ?? 0,
      tone: "terracotta" as const,
    },
    {
      key: "其他",
      label: "其他",
      count: financeMap.get("其他") ?? 0,
      tone: "indigo" as const,
    },
  ].filter((item) => item.count > 0);

  const siteOrigin = (
    getCanonicalSiteUrl() ?? new URL("https://www.muse-planet.com")
  ).origin;
  const pageUrl = `${siteOrigin}/schools/district/${district.slug}`;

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
        name: `${district.name}學校`,
        item: pageUrl,
      },
    ],
  };

  const collectionJsonLd = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: `${district.name}學校名單`,
    description: district.description,
    url: pageUrl,
    mainEntity: {
      "@type": "ItemList",
      numberOfItems: schools.length,
      itemListElement: schools.slice(0, 40).map((s, idx) => ({
        "@type": "ListItem",
        position: idx + 1,
        name: s.nameZh,
        url: `${siteOrigin}/schools/${s.schoolId}`,
      })),
    },
  };

  return (
    <div className="site-frame">
      <SiteHeader />

      <main className="school-detail-main">
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbJsonLd) }}
        />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(collectionJsonLd) }}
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
              <span aria-current="page">{district.name}</span>
            </nav>
          </div>

          <header className="landing-hero-card" data-tone={district.tone}>
            <div className="landing-hero-top">
              <span className={`school-badge school-badge--lg school-badge--${district.tone}`}>
                <MapPin size={13} strokeWidth={2.1} aria-hidden="true" />
                <span>{district.region} · 18 區學校專頁</span>
              </span>

              {districtNets.length > 0 ? (
                <div className="landing-hero-nets" aria-label="區內小一校網">
                  {districtNets.map((net) => (
                    <Link
                      key={net.code}
                      href={`/schools/net/${net.code}`}
                      className="school-badge school-badge--interactive school-badge--sage"
                    >
                      <Hash size={11} aria-hidden="true" />
                      <span>{net.code} 校網</span>
                    </Link>
                  ))}
                </div>
              ) : null}
            </div>

            <h1 className="landing-hero-title">
              {district.name}學校一覽
            </h1>
            <p className="landing-hero-desc">{district.description}</p>

            {/* KPI Summary Cards */}
            <div className="landing-kpi-grid" aria-label={`${district.name}學校階段統計`}>
              <div className="landing-kpi-card landing-kpi-card--highlight">
                <span className="landing-kpi-icon school-stat-icon--sage">
                  <School size={18} strokeWidth={2} aria-hidden="true" />
                </span>
                <div>
                  <p className="landing-kpi-value">
                    {stageCounts.total.toLocaleString("zh-HK")}
                  </p>
                  <p className="landing-kpi-label">{district.name}總學校數</p>
                </div>
              </div>

              <div className="landing-kpi-card">
                <span className="landing-kpi-icon school-stat-icon--ocean">
                  <GraduationCap size={18} strokeWidth={2} aria-hidden="true" />
                </span>
                <div>
                  <p className="landing-kpi-value">{stageCounts.secondary}</p>
                  <p className="landing-kpi-label">中學</p>
                </div>
              </div>

              <div className="landing-kpi-card">
                <span className="landing-kpi-icon school-stat-icon--sage">
                  <BookOpen size={18} strokeWidth={2} aria-hidden="true" />
                </span>
                <div>
                  <p className="landing-kpi-value">{stageCounts.primary}</p>
                  <p className="landing-kpi-label">小學</p>
                </div>
              </div>

              <div className="landing-kpi-card">
                <span className="landing-kpi-icon school-stat-icon--apricot">
                  <Baby size={18} strokeWidth={2} aria-hidden="true" />
                </span>
                <div>
                  <p className="landing-kpi-value">{stageCounts.kindergarten}</p>
                  <p className="landing-kpi-label">幼稚園</p>
                </div>
              </div>

              {stageCounts.international > 0 || stageCounts.special > 0 ? (
                <div className="landing-kpi-card">
                  <span className="landing-kpi-icon school-stat-icon--indigo">
                    {stageCounts.international >= stageCounts.special ? (
                      <Globe2 size={18} strokeWidth={2} aria-hidden="true" />
                    ) : (
                      <HeartHandshake size={18} strokeWidth={2} aria-hidden="true" />
                    )}
                  </span>
                  <div>
                    <p className="landing-kpi-value">
                      {stageCounts.international + stageCounts.special}
                    </p>
                    <p className="landing-kpi-label">
                      國際 {stageCounts.international} · 特殊 {stageCounts.special}
                    </p>
                  </div>
                </div>
              ) : null}
            </div>

            {/* Finance Type Distribution Strip */}
            {financeSegments.length > 0 && stageCounts.total > 0 ? (
              <div className="landing-finance-strip" aria-label="資助類別統計">
                <div className="landing-finance-head">
                  <span className="landing-finance-title">
                    <Landmark size={14} strokeWidth={2} aria-hidden="true" />
                    <span>資助類別分佈</span>
                  </span>
                  <div className="landing-finance-pills">
                    {financeSegments.map((seg) => (
                      <span key={seg.key} className="landing-finance-pill">
                        <span
                          className={`school-bar-dot school-bar-dot--${seg.tone}`}
                          aria-hidden="true"
                        />
                        <span>
                          {seg.label} <strong>{seg.count}</strong>
                        </span>
                      </span>
                    ))}
                  </div>
                </div>
                <div className="school-stacked-bar" aria-hidden="true">
                  {financeSegments.map((seg) => (
                    <div
                      key={seg.key}
                      className={`school-stacked-seg school-stacked-seg--${seg.tone}`}
                      style={{
                        width: `${Math.max((seg.count / stageCounts.total) * 100, 2)}%`,
                      }}
                      title={`${seg.label}：${seg.count} 間`}
                    />
                  ))}
                </div>
              </div>
            ) : null}
          </header>
        </section>

        {/* Interactive Explorer */}
        <section
          className="page-shell school-detail-section"
          aria-labelledby="district-schools-list-heading"
        >
          <div className="school-section-header">
            <span
              className="school-section-icon school-section-icon--sage"
              aria-hidden="true"
            >
              <School size={18} strokeWidth={2} />
            </span>
            <div>
              <p className="school-section-kicker">
                {district.nameEn.toUpperCase()} SCHOOLS DIRECTORY
              </p>
              <h2 id="district-schools-list-heading">
                {district.name}全階段學校名單
              </h2>
            </div>
          </div>

          <DistrictSchoolExplorer
            districtName={district.name}
            schools={schools}
            upcomingEventSchoolIds={upcomingEventSchoolIds}
          />
        </section>

        {/* Bottom Related Navigation: District's Primary Nets + Sibling Districts */}
        <section
          className="page-shell school-detail-section"
          aria-labelledby="district-related-nav-heading"
        >
          <div className="school-section-header">
            <span
              className="school-section-icon school-section-icon--apricot"
              aria-hidden="true"
            >
              <Compass size={18} strokeWidth={2} />
            </span>
            <div>
              <p className="school-section-kicker">EXPLORE RELATED AREAS</p>
              <h2 id="district-related-nav-heading">
                {district.name}所屬校網與鄰近地區
              </h2>
            </div>
          </div>

          <div className="landing-crosslink-grid">
            {districtNets.length > 0 ? (
              <div className="landing-crosslink-card">
                <h3>
                  <Hash size={15} strokeWidth={2.1} aria-hidden="true" />
                  <span>{district.name}所屬小一校網</span>
                </h3>
                <div className="landing-net-link-list">
                  {districtNets.map((net) => (
                    <Link
                      key={net.code}
                      href={`/schools/net/${net.code}`}
                      className="landing-net-link-item"
                    >
                      <div>
                        <strong>{net.code} 校網</strong>
                        <span>{net.areaLabel}</span>
                      </div>
                      <ArrowRight size={15} strokeWidth={2} aria-hidden="true" />
                    </Link>
                  ))}
                </div>
              </div>
            ) : null}

            {siblingDistricts.length > 0 ? (
              <div className="landing-crosslink-card">
                <h3>
                  <MapPin size={15} strokeWidth={2.1} aria-hidden="true" />
                  <span>{district.region}其他地區學校</span>
                </h3>
                <div className="landing-district-pill-grid">
                  {siblingDistricts.map((item) => (
                    <Link
                      key={item.slug}
                      href={`/schools/district/${item.slug}`}
                      className="landing-district-pill"
                    >
                      <span>{item.name}</span>
                      <ArrowRight size={13} strokeWidth={2} aria-hidden="true" />
                    </Link>
                  ))}
                </div>
              </div>
            ) : null}
          </div>
        </section>

        <div className="page-shell school-disclaimer-wrap">
          <SchoolDisclaimer variant="school" />
        </div>
      </main>

      <SiteFooter />
    </div>
  );
}
