import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  ChevronRight,
  Compass,
  Hash,
  Landmark,
  Link2,
  MapPin,
  School,
} from "lucide-react";
import { SchoolNetExplorer } from "@/components/school-net-explorer";
import { SchoolDisclaimer } from "@/components/schools/school-disclaimer";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import {
  getHkSchoolNetByCode,
  getNearbySchoolNets,
} from "@/lib/hk-regions";
import { getUpcomingEventSchoolIdSet } from "@/lib/school-events-server";
import { getSchoolsBySchoolNet } from "@/lib/schools";
import { getCanonicalSiteUrl } from "@/lib/site-url";

export const dynamic = "force-dynamic";

type PageProps = {
  params: Promise<{ code: string }>;
};

function countLinkedPrimarySchools(
  schools: Awaited<ReturnType<typeof getSchoolsBySchoolNet>>,
) {
  let linkedCount = 0;
  for (const s of schools) {
    const hasLink =
      (s.profileData?.linked_schools?.through_train?.length ?? 0) > 0 ||
      (s.profileData?.linked_schools?.direct?.length ?? 0) > 0 ||
      (s.profileData?.linked_schools?.nominated?.length ?? 0) > 0 ||
      s.progressionSecondary.length > 0;
    if (hasLink) linkedCount += 1;
  }
  return linkedCount;
}

export async function generateMetadata({
  params,
}: PageProps): Promise<Metadata> {
  const { code } = await params;
  const net = getHkSchoolNetByCode(code);

  if (!net) {
    return {
      title: { absolute: "找不到校網資料｜香港小一校網｜沐智星球" },
      robots: { index: false, follow: false },
    };
  }

  const schools = await getSchoolsBySchoolNet(net.code);
  const govCount = schools.filter((s) => s.financeType === "官立").length;
  const aidedCount = schools.filter((s) => s.financeType === "資助").length;
  const linkedCount = countLinkedPrimarySchools(schools);

  const titleText = `${net.code}校網小學名單（${net.areaLabel}）｜${net.district}小一派位｜沐智星球`;
  const description = `香港小一 ${net.code} 校網涵蓋${net.estates}，共收錄 ${schools.length} 間官津小學（官立 ${govCount} 間、資助 ${aidedCount} 間${linkedCount > 0 ? `，其中 ${linkedCount} 間設有聯繫／直屬／一條龍中學` : ""}），支援按宗教、性別、資助類型與升中聯繫即時篩選。`;

  return {
    title: { absolute: titleText },
    description,
    keywords: [
      `${net.code}校網`,
      `小一${net.code}校網`,
      `${net.code}網小學`,
      `${net.district}小學`,
      net.areaLabel,
      "香港小一派位",
      "沐智星球",
    ],
    alternates: { canonical: `/schools/net/${net.code}` },
    openGraph: {
      type: "website",
      locale: "zh_HK",
      title: titleText,
      description,
      url: `/schools/net/${net.code}`,
    },
    twitter: {
      card: "summary_large_image",
      title: titleText,
      description,
    },
  };
}

export default async function SchoolNetPage({ params }: PageProps) {
  const { code } = await params;
  const net = getHkSchoolNetByCode(code);

  if (!net) {
    notFound();
  }

  const [schools, upcomingEventSchoolIdSet] = await Promise.all([
    getSchoolsBySchoolNet(net.code),
    getUpcomingEventSchoolIdSet(),
  ]);
  const upcomingEventSchoolIds = Array.from(upcomingEventSchoolIdSet);
  const nearbyNets = getNearbySchoolNets(net.code);

  const totalCount = schools.length;
  const govCount = schools.filter((s) => s.financeType === "官立").length;
  const aidedCount = schools.filter((s) => s.financeType === "資助").length;
  const linkedCount = countLinkedPrimarySchools(schools);
  const govPct =
    totalCount > 0 ? Math.round((govCount / totalCount) * 100) : 0;
  const aidedPct =
    totalCount > 0 ? Math.round((aidedCount / totalCount) * 100) : 0;

  const siteOrigin = (
    getCanonicalSiteUrl() ?? new URL("https://www.muse-planet.com")
  ).origin;
  const pageUrl = `${siteOrigin}/schools/net/${net.code}`;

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
        name: net.district,
        item: `${siteOrigin}/schools/district/${net.districtSlug}`,
      },
      {
        "@type": "ListItem",
        position: 4,
        name: `${net.code} 校網`,
        item: pageUrl,
      },
    ],
  };

  const collectionJsonLd = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: `${net.code} 校網小學名單（${net.areaLabel}）`,
    description: `${net.description} 涵蓋範圍：${net.estates}。`,
    url: pageUrl,
    mainEntity: {
      "@type": "ItemList",
      numberOfItems: totalCount,
      itemListElement: schools.map((s, idx) => ({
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
              <Link href={`/schools/district/${net.districtSlug}`}>
                {net.district}
              </Link>
              <ChevronRight size={13} aria-hidden="true" />
              <span aria-current="page">{net.code} 校網</span>
            </nav>
          </div>

          <header className="landing-hero-card" data-tone={net.tone}>
            <div className="landing-hero-top">
              <span className="school-badge school-badge--lg school-badge--sage">
                <Hash size={13} strokeWidth={2.2} aria-hidden="true" />
                <span>香港小一入學統籌辦法校網</span>
              </span>

              <Link
                href={`/schools/district/${net.districtSlug}`}
                className={`school-badge school-badge--lg school-badge--interactive school-badge--${net.tone}`}
              >
                <MapPin size={13} strokeWidth={2.1} aria-hidden="true" />
                <span>{net.district}全部學校</span>
              </Link>
            </div>

            <h1 className="landing-hero-title">
              {net.code} 校網：{net.areaLabel}
            </h1>
            <p className="landing-hero-desc">{net.description}</p>
            <p className="landing-net-estates">
              <strong>主要涵蓋屋苑及地段：</strong>
              {net.estates}
            </p>

            {/* KPI Summary Cards */}
            <div
              className="landing-kpi-grid landing-kpi-grid--net"
              aria-label={`${net.code} 校網核心數據`}
            >
              <div className="landing-kpi-card landing-kpi-card--highlight">
                <span className="landing-kpi-icon school-stat-icon--sage">
                  <BookOpen size={18} strokeWidth={2} aria-hidden="true" />
                </span>
                <div>
                  <p className="landing-kpi-value">{totalCount}</p>
                  <p className="landing-kpi-label">網內官津小學總數</p>
                </div>
              </div>

              <div className="landing-kpi-card">
                <span className="landing-kpi-icon school-stat-icon--ocean">
                  <Landmark size={18} strokeWidth={2} aria-hidden="true" />
                </span>
                <div>
                  <p className="landing-kpi-value">
                    官立 {govCount} · 資助 {aidedCount}
                  </p>
                  <p className="landing-kpi-label">
                    官立 {govPct}% ／ 資助 {aidedPct}%
                  </p>
                </div>
              </div>

              <div className="landing-kpi-card">
                <span className="landing-kpi-icon school-stat-icon--apricot">
                  <Link2 size={18} strokeWidth={2} aria-hidden="true" />
                </span>
                <div>
                  <p className="landing-kpi-value">{linkedCount} 間</p>
                  <p className="landing-kpi-label">
                    設有聯繫／直屬／一條龍中學
                  </p>
                </div>
              </div>
            </div>

            {/* Gov vs Aided Proportion Bar */}
            {totalCount > 0 ? (
              <div className="landing-finance-strip" aria-label="官立及資助比例">
                <div className="landing-finance-head">
                  <span className="landing-finance-title">
                    <Landmark size={14} strokeWidth={2} aria-hidden="true" />
                    <span>網內官立／資助小學比例</span>
                  </span>
                  <div className="landing-finance-pills">
                    {govCount > 0 ? (
                      <span className="landing-finance-pill">
                        <span
                          className="school-bar-dot school-bar-dot--ocean"
                          aria-hidden="true"
                        />
                        <span>
                          官立 <strong>{govCount}</strong> 間 ({govPct}%)
                        </span>
                      </span>
                    ) : null}
                    {aidedCount > 0 ? (
                      <span className="landing-finance-pill">
                        <span
                          className="school-bar-dot school-bar-dot--sage"
                          aria-hidden="true"
                        />
                        <span>
                          資助 <strong>{aidedCount}</strong> 間 ({aidedPct}%)
                        </span>
                      </span>
                    ) : null}
                  </div>
                </div>
                <div className="school-stacked-bar" aria-hidden="true">
                  {govCount > 0 ? (
                    <div
                      className="school-stacked-seg school-stacked-seg--ocean"
                      style={{ width: `${Math.max(govPct, 4)}%` }}
                    />
                  ) : null}
                  {aidedCount > 0 ? (
                    <div
                      className="school-stacked-seg school-stacked-seg--sage"
                      style={{ width: `${Math.max(aidedPct, 4)}%` }}
                    />
                  ) : null}
                </div>
              </div>
            ) : null}
          </header>
        </section>

        {/* Interactive Net Primary School Explorer */}
        <section
          className="page-shell school-detail-section"
          aria-labelledby="net-schools-list-heading"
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
                PRIMARY ONE ADMISSION NET {net.code}
              </p>
              <h2 id="net-schools-list-heading">
                {net.code} 校網小學完整名單
              </h2>
            </div>
          </div>

          <SchoolNetExplorer
            netCode={net.code}
            schools={schools}
            upcomingEventSchoolIds={upcomingEventSchoolIds}
          />
        </section>

        {/* Bottom Related Navigation: Parent District + Nearby Nets */}
        <section
          className="page-shell school-detail-section"
          aria-labelledby="net-related-nav-heading"
        >
          <div className="school-section-header">
            <span
              className="school-section-icon school-section-icon--apricot"
              aria-hidden="true"
            >
              <Compass size={18} strokeWidth={2} />
            </span>
            <div>
              <p className="school-section-kicker">RELATED DISTRICT &amp; NETS</p>
              <h2 id="net-related-nav-heading">所屬地區與鄰近熱門校網</h2>
            </div>
          </div>

          <div className="landing-crosslink-grid">
            <div className="landing-crosslink-card">
              <h3>
                <MapPin size={15} strokeWidth={2.1} aria-hidden="true" />
                <span>探索{net.district}全部學校</span>
              </h3>
              <p className="landing-crosslink-desc">
                一次查看{net.district}所有中學、小學、幼稚園、直資、私立及國際學校檔案。
              </p>
              <Link
                href={`/schools/district/${net.districtSlug}`}
                className="landing-net-link-item"
              >
                <div>
                  <strong>{net.district}學校專頁</strong>
                  <span>涵蓋中學・小學・幼稚園全階段</span>
                </div>
                <ArrowRight size={15} strokeWidth={2} aria-hidden="true" />
              </Link>
            </div>

            {nearbyNets.length > 0 ? (
              <div className="landing-crosslink-card">
                <h3>
                  <Hash size={15} strokeWidth={2.1} aria-hidden="true" />
                  <span>鄰近及熱門小一校網</span>
                </h3>
                <div className="landing-net-link-list">
                  {nearbyNets.map((item) => (
                    <Link
                      key={item.code}
                      href={`/schools/net/${item.code}`}
                      className="landing-net-link-item"
                    >
                      <div>
                        <strong>{item.code} 校網</strong>
                        <span>
                          {item.district} · {item.areaLabel}
                        </span>
                      </div>
                      <ArrowRight size={15} strokeWidth={2} aria-hidden="true" />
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
