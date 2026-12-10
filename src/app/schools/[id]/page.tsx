import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Award,
  BadgeCheck,
  Building2,
  CalendarClock,
  CalendarDays,
  ChevronRight,
  Clock3,
  Compass,
  ExternalLink,
  Globe,
  GraduationCap,
  HeartHandshake,
  Landmark,
  Languages,
  MapPin,
  MapPinned,
  Navigation,
  PhoneCall,
  School,
  Sparkles,
  UserCheck,
  Users,
  Wallet,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { CopyAddressButton } from "@/components/copy-address-button";
import { SchoolCard } from "@/components/school-card";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import {
  formatHkPhone,
  formatSchoolUpdatedDate,
  getDialablePhone,
  getFinanceTone,
  getStageTone,
  getWebsiteDisplayHost,
  type SchoolBadgeTone,
  type SchoolRecord,
} from "@/lib/school-constants";
import { getRelatedSchools, getSchoolById } from "@/lib/schools";

export const dynamic = "force-dynamic";

type PageProps = {
  params: Promise<{ id: string }>;
};

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { id } = await params;
  const school = await getSchoolById(id);

  if (!school) {
    return {
      title: { absolute: "找不到學校資料｜全港學校資訊｜沐智星球" },
      robots: { index: false, follow: false },
    };
  }

  const descriptorParts = [
    school.district,
    school.fullCategory ?? school.stageLabel,
    school.financeType &&
    !(school.fullCategory ?? "").includes(school.financeType)
      ? school.financeType
      : null,
  ].filter(Boolean);

  const descriptionParts = [
    `${school.nameZh}${school.nameEn ? ` (${school.nameEn})` : ""}`,
    descriptorParts.length > 0 ? `屬${descriptorParts.join("・")}` : null,
    school.addressZh ? `地址：${school.addressZh}` : null,
    school.phone ? `電話：${formatHkPhone(school.phone)}` : null,
    "在沐智星球查閱互動地圖、校網分區、聯絡方式及同區學校比較。",
  ].filter(Boolean);

  return {
    title: {
      absolute: `${school.nameZh}｜全港學校資訊｜沐智星球`,
    },
    description: descriptionParts.join("。"),
    alternates: { canonical: `/schools/${school.schoolId}` },
    openGraph: {
      title: `${school.nameZh}｜全港學校資訊｜沐智星球`,
      description: descriptionParts.join("。"),
      url: `/schools/${school.schoolId}`,
    },
  };
}

type StatMetricCard = {
  key: string;
  label: string;
  value: string;
  sublabel?: string | null;
  icon: LucideIcon;
  tone: SchoolBadgeTone;
};

function buildStatMetrics(school: SchoolRecord): StatMetricCard[] {
  const cards: StatMetricCard[] = [];

  if (school.financeType) {
    cards.push({
      key: "finance",
      label: "資助類型",
      value: school.financeType,
      sublabel: school.fullCategory ?? school.stageLabel,
      icon: Landmark,
      tone: getFinanceTone(school.financeType),
    });
  }

  if (school.district || school.schoolNet) {
    cards.push({
      key: "district",
      label: school.schoolNet ? "所屬分區／校網" : "所屬分區",
      value: school.district ?? `校網 ${school.schoolNet}`,
      sublabel: school.schoolNet
        ? `小一／升中校網：${school.schoolNet}`
        : "香港十八區行政分區",
      icon: MapPinned,
      tone: "sage",
    });
  }

  if (school.moi) {
    cards.push({
      key: "moi",
      label: "主要教學語言",
      value: school.moi,
      sublabel: school.session ? `授課時段：${school.session}` : null,
      icon: Languages,
      tone: "ocean",
    });
  } else if (school.session) {
    cards.push({
      key: "session",
      label: "授課時段",
      value: school.session,
      sublabel: school.category ?? null,
      icon: Clock3,
      tone: "apricot",
    });
  }

  if (school.tuitionFee) {
    cards.push({
      key: "tuition",
      label: "學費參考",
      value: school.tuitionFee,
      sublabel: school.banding ? `組別參考：${school.banding}` : null,
      icon: Wallet,
      tone: "apricot",
    });
  } else if (school.gender) {
    cards.push({
      key: "gender",
      label: "學生性別",
      value: school.gender === "男女" ? "男女校" : `${school.gender}校`,
      sublabel: school.religion ? `宗教背景：${school.religion}` : null,
      icon: Users,
      tone: "ocean",
    });
  } else if (school.religion) {
    cards.push({
      key: "religion",
      label: "宗教背景",
      value: school.religion,
      icon: Sparkles,
      tone: "terracotta",
    });
  }

  if (cards.length < 4 && school.religion && !cards.some((c) => c.key === "religion" || c.sublabel?.includes(school.religion!))) {
    cards.push({
      key: "religion",
      label: "宗教背景",
      value: school.religion,
      icon: Sparkles,
      tone: "terracotta",
    });
  }

  return cards.slice(0, 4);
}

export default async function SchoolDetailPage({ params }: PageProps) {
  const { id } = await params;
  const school = await getSchoolById(id);

  if (!school) {
    notFound();
  }

  const relatedSchools = await getRelatedSchools(school, 4);
  const stageTone = getStageTone(school.stageKey);
  const financeTone = getFinanceTone(school.financeType);
  const statMetrics = buildStatMetrics(school);
  const updatedLabel = formatSchoolUpdatedDate(school.lastUpdated);

  const hasMap = Boolean(
    school.coordinates || school.addressZh || school.addressEn,
  );
  const mapQuery = school.coordinates
    ? `${school.coordinates.lat},${school.coordinates.lng}`
    : (school.addressZh ?? school.addressEn ?? school.nameZh);
  const mapEmbedUrl = `https://maps.google.com/maps?q=${encodeURIComponent(mapQuery)}&z=16&output=embed`;
  const mapNavUrl = school.coordinates
    ? `https://www.google.com/maps/search/?api=1&query=${school.coordinates.lat},${school.coordinates.lng}`
    : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
        school.addressZh ?? school.addressEn ?? school.nameZh,
      )}`;

  const copyableAddress = [school.addressZh, school.addressEn]
    .filter(Boolean)
    .join("\n");

  const hasProgressionSection = Boolean(
    school.progressionPrimary.length > 0 ||
      school.progressionSecondary.length > 0 ||
      school.progressionUni.length > 0 ||
      school.appEndDate,
  );

  const heroBadges: Array<{
    key: string;
    label: string;
    tone: SchoolBadgeTone;
  }> = [
    {
      key: "stage",
      label: school.fullCategory ?? school.stageLabel,
      tone: stageTone,
    },
    ...(school.financeType &&
    !(school.fullCategory ?? "").includes(school.financeType)
      ? [
          {
            key: "finance",
            label: school.financeType,
            tone: financeTone,
          },
        ]
      : []),
    ...(school.district
      ? [
          {
            key: "district",
            label: school.district,
            tone: "sage" as const,
          },
        ]
      : []),
    ...(school.schoolNet
      ? [
          {
            key: "schoolNet",
            label: `校網 ${school.schoolNet}`,
            tone: "apricot" as const,
          },
        ]
      : []),
    ...(school.moi
      ? [
          {
            key: "moi",
            label: `教學語言：${school.moi}`,
            tone: "ocean" as const,
          },
        ]
      : []),
    ...(school.banding
      ? [
          {
            key: "banding",
            label: school.banding,
            tone: "indigo" as const,
          },
        ]
      : []),
    ...(school.admissionStatus
      ? [
          {
            key: "admission",
            label: school.admissionStatus,
            tone: "terracotta" as const,
          },
        ]
      : []),
    ...(school.session
      ? [
          {
            key: "session",
            label: `${school.session}制`,
            tone: "neutral" as const,
          },
        ]
      : []),
    ...(school.gender
      ? [
          {
            key: "gender",
            label: school.gender === "男女" ? "男女校" : `${school.gender}校`,
            tone: "neutral" as const,
          },
        ]
      : []),
    ...(school.religion
      ? [
          {
            key: "religion",
            label: school.religion,
            tone: "apricot" as const,
          },
        ]
      : []),
  ];

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "School",
    name: school.nameZh,
    ...(school.nameEn ? { alternateName: school.nameEn } : {}),
    ...(school.addressZh
      ? {
          address: {
            "@type": "PostalAddress",
            streetAddress: school.addressZh,
            addressLocality: school.district ?? "香港",
            addressCountry: "HK",
          },
        }
      : {}),
    ...(school.phone ? { telephone: `+852-${school.phone}` } : {}),
    ...(school.website ? { url: school.website } : {}),
    ...(school.coordinates
      ? {
          geo: {
            "@type": "GeoCoordinates",
            latitude: school.coordinates.lat,
            longitude: school.coordinates.lng,
          },
        }
      : {}),
  };

  return (
    <div className="site-frame">
      <SiteHeader />

      <main className="school-detail-main">
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />

        {/* Breadcrumb & Top Hero */}
        <section className="page-shell school-detail-top">
          <div className="school-breadcrumb-bar">
            <Link href="/schools" className="school-back-pill">
              <ArrowLeft size={15} strokeWidth={2} aria-hidden="true" />
              <span>返回全港學校搜尋</span>
            </Link>

            <nav className="school-breadcrumb" aria-label="頁面路徑">
              <Link href="/">首頁</Link>
              <ChevronRight size={13} aria-hidden="true" />
              <Link href="/schools">全港學校</Link>
              {school.district ? (
                <>
                  <ChevronRight size={13} aria-hidden="true" />
                  <Link
                    href={`/schools?district=${encodeURIComponent(school.district)}`}
                  >
                    {school.district}
                  </Link>
                </>
              ) : null}
              <ChevronRight size={13} aria-hidden="true" />
              <span aria-current="page">{school.nameZh}</span>
            </nav>
          </div>

          <header className="school-hero-card" data-stage={school.stageKey}>
            <div className="school-hero-eyebrow-row">
              <span className="school-hero-eyebrow">
                <School size={14} strokeWidth={2} aria-hidden="true" />
                <span>香港學校官方檔案</span>
              </span>
              {school.edbRegNo ? (
                <span className="school-edb-chip">
                  <BadgeCheck size={14} strokeWidth={2} aria-hidden="true" />
                  <span>EDB 註冊編號：{school.edbRegNo}</span>
                </span>
              ) : null}
            </div>

            <h1 className="school-detail-title">{school.nameZh}</h1>
            {school.nameEn ? (
              <p className="school-detail-en" lang="en">
                {school.nameEn}
              </p>
            ) : null}

            <div className="school-hero-badges" aria-label="學校屬性標籤">
              {heroBadges.map((badge) => (
                <span
                  key={badge.key}
                  className={`school-badge school-badge--lg school-badge--${badge.tone}`}
                >
                  {badge.label}
                </span>
              ))}
            </div>
          </header>
        </section>

        {/* Core Stat Metrics Grid */}
        {statMetrics.length > 0 ? (
          <section
            className="page-shell school-stats-section"
            aria-label="學校核心指標"
          >
            <div
              className="school-stat-grid"
              data-count={statMetrics.length}
            >
              {statMetrics.map((metric) => {
                const Icon = metric.icon;
                return (
                  <div className="school-stat-card" key={metric.key}>
                    <span
                      className={`school-stat-icon school-stat-icon--${metric.tone}`}
                      aria-hidden="true"
                    >
                      <Icon size={20} strokeWidth={1.9} />
                    </span>
                    <div className="school-stat-body">
                      <p className="school-stat-label">{metric.label}</p>
                      <p className="school-stat-value">{metric.value}</p>
                      {metric.sublabel ? (
                        <p className="school-stat-sublabel">{metric.sublabel}</p>
                      ) : null}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        ) : null}

        {/* Interactive Map & Location Card */}
        {hasMap ? (
          <section
            className="page-shell school-detail-section"
            aria-labelledby="school-map-heading"
          >
            <div className="school-section-header">
              <span className="school-section-icon" aria-hidden="true">
                <MapPin size={18} strokeWidth={2} />
              </span>
              <div>
                <p className="school-section-kicker">LOCATION &amp; MAP</p>
                <h2 id="school-map-heading">校園位置與互動地圖</h2>
              </div>
            </div>

            <div className="school-map-card">
              <div className="school-map-frame-wrap">
                <iframe
                  title={`${school.nameZh} 地圖位置`}
                  src={mapEmbedUrl}
                  className="school-map-iframe"
                  loading="lazy"
                  referrerPolicy="no-referrer-when-downgrade"
                  allowFullScreen
                />
              </div>

              <div className="school-map-info">
                <div className="school-address-block">
                  <span className="school-address-badge">
                    <MapPinned size={14} strokeWidth={2} aria-hidden="true" />
                    <span>{school.district ?? "香港地址"}</span>
                  </span>

                  {school.addressZh ? (
                    <div className="school-address-group">
                      <p className="school-field-caption">中文地址</p>
                      <p className="school-address-zh">{school.addressZh}</p>
                    </div>
                  ) : null}

                  {school.addressEn ? (
                    <div className="school-address-group">
                      <p className="school-field-caption">英文地址</p>
                      <p className="school-address-en" lang="en">
                        {school.addressEn}
                      </p>
                    </div>
                  ) : null}

                  {school.coordinates ? (
                    <p className="school-coords-chip">
                      <Compass size={13} strokeWidth={2} aria-hidden="true" />
                      <span>
                        {school.coordinates.lat.toFixed(4)}° N,{" "}
                        {school.coordinates.lng.toFixed(4)}° E
                      </span>
                    </p>
                  ) : null}
                </div>

                <div className="school-map-actions">
                  {copyableAddress ? (
                    <CopyAddressButton address={copyableAddress} />
                  ) : null}
                  <a
                    href={mapNavUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="school-action-btn school-action-btn--primary"
                  >
                    <Navigation size={16} strokeWidth={2} aria-hidden="true" />
                    <span>在 Google Maps 開啟導航</span>
                    <ArrowUpRight size={15} strokeWidth={2} aria-hidden="true" />
                  </a>
                </div>
              </div>
            </div>
          </section>
        ) : null}

        {/* Contact & Admin Info Card */}
        <section
          className="page-shell school-detail-section"
          aria-labelledby="school-contact-heading"
        >
          <div className="school-section-header">
            <span
              className="school-section-icon school-section-icon--apricot"
              aria-hidden="true"
            >
              <Building2 size={18} strokeWidth={2} />
            </span>
            <div>
              <p className="school-section-kicker">CONTACT &amp; ADMINISTRATION</p>
              <h2 id="school-contact-heading">聯絡與行政資訊</h2>
            </div>
          </div>

          <div className="school-contact-grid">
            {school.phone ? (
              <div className="school-contact-tile">
                <div className="school-contact-tile-head">
                  <span
                    className="school-contact-icon school-contact-icon--sage"
                    aria-hidden="true"
                  >
                    <PhoneCall size={19} strokeWidth={1.9} />
                  </span>
                  <div>
                    <p className="school-field-caption">學校聯絡電話</p>
                    <p className="school-contact-value">
                      {formatHkPhone(school.phone)}
                    </p>
                  </div>
                </div>
                <a
                  href={`tel:${getDialablePhone(school.phone)}`}
                  className="school-tile-action"
                >
                  <PhoneCall size={14} strokeWidth={2} aria-hidden="true" />
                  <span>一鍵撥號</span>
                </a>
              </div>
            ) : null}

            {school.website ? (
              <div className="school-contact-tile">
                <div className="school-contact-tile-head">
                  <span
                    className="school-contact-icon school-contact-icon--ocean"
                    aria-hidden="true"
                  >
                    <Globe size={19} strokeWidth={1.9} />
                  </span>
                  <div className="school-contact-url-wrap">
                    <p className="school-field-caption">學校官方網站</p>
                    <p className="school-contact-value school-contact-host" lang="en">
                      {getWebsiteDisplayHost(school.website)}
                    </p>
                  </div>
                </div>
                <a
                  href={school.website}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="school-tile-action school-tile-action--accent"
                >
                  <span>前往學校官網</span>
                  <ExternalLink size={14} strokeWidth={2} aria-hidden="true" />
                </a>
              </div>
            ) : null}

            {school.principalName ? (
              <div className="school-contact-tile">
                <div className="school-contact-tile-head">
                  <span
                    className="school-contact-icon school-contact-icon--apricot"
                    aria-hidden="true"
                  >
                    <UserCheck size={19} strokeWidth={1.9} />
                  </span>
                  <div>
                    <p className="school-field-caption">校長</p>
                    <p className="school-contact-value">{school.principalName}</p>
                  </div>
                </div>
              </div>
            ) : null}

            <div className="school-contact-tile">
              <div className="school-contact-tile-head">
                <span
                  className="school-contact-icon school-contact-icon--neutral"
                  aria-hidden="true"
                >
                  <CalendarClock size={19} strokeWidth={1.9} />
                </span>
                <div>
                  <p className="school-field-caption">檔案核對與更新</p>
                  <p className="school-contact-value">
                    {updatedLabel ?? "已與教育局資料同步"}
                  </p>
                  {school.edbRegNo ? (
                    <p className="school-contact-meta">
                      註冊編號 {school.edbRegNo}
                    </p>
                  ) : null}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Conditional Progression / Admissions Section */}
        {hasProgressionSection ? (
          <section
            className="page-shell school-detail-section"
            aria-labelledby="school-progression-heading"
          >
            <div className="school-section-header">
              <span
                className="school-section-icon school-section-icon--ocean"
                aria-hidden="true"
              >
                <GraduationCap size={18} strokeWidth={2} />
              </span>
              <div>
                <p className="school-section-kicker">
                  PROGRESSION &amp; ADMISSIONS
                </p>
                <h2 id="school-progression-heading">升學聯繫與招生資訊</h2>
              </div>
            </div>

            <div className="school-progression-grid">
              {school.appEndDate ? (
                <div className="school-progression-card school-progression-card--deadline">
                  <div className="school-progression-head">
                    <CalendarDays size={17} strokeWidth={2} aria-hidden="true" />
                    <h3>報名截止日期</h3>
                  </div>
                  <p className="school-deadline-value">{school.appEndDate}</p>
                  {school.admissionStatus ? (
                    <span className="school-badge school-badge--terracotta">
                      {school.admissionStatus}
                    </span>
                  ) : null}
                </div>
              ) : null}

              {school.progressionPrimary.length > 0 ? (
                <div className="school-progression-card">
                  <div className="school-progression-head">
                    <HeartHandshake size={17} strokeWidth={2} aria-hidden="true" />
                    <h3>聯繫／一條龍小學</h3>
                  </div>
                  <div className="school-progression-tags">
                    {school.progressionPrimary.map((item) => (
                      <span
                        className="school-badge school-badge--lg school-badge--sage"
                        key={item}
                      >
                        {item}
                      </span>
                    ))}
                  </div>
                </div>
              ) : null}

              {school.progressionSecondary.length > 0 ? (
                <div className="school-progression-card">
                  <div className="school-progression-head">
                    <GraduationCap size={17} strokeWidth={2} aria-hidden="true" />
                    <h3>聯繫／直屬中學</h3>
                  </div>
                  <div className="school-progression-tags">
                    {school.progressionSecondary.map((item) => (
                      <span
                        className="school-badge school-badge--lg school-badge--ocean"
                        key={item}
                      >
                        {item}
                      </span>
                    ))}
                  </div>
                </div>
              ) : null}

              {school.progressionUni.length > 0 ? (
                <div className="school-progression-card">
                  <div className="school-progression-head">
                    <Award size={17} strokeWidth={2} aria-hidden="true" />
                    <h3>升大及升學表現</h3>
                  </div>
                  <div className="school-progression-tags">
                    {school.progressionUni.map((item) => (
                      <span
                        className="school-badge school-badge--lg school-badge--apricot"
                        key={item}
                      >
                        {item}
                      </span>
                    ))}
                  </div>
                </div>
              ) : null}
            </div>
          </section>
        ) : null}

        {/* Related Same-District Schools */}
        {relatedSchools.length > 0 ? (
          <section
            className="page-shell school-related-section"
            aria-labelledby="school-related-heading"
          >
            <div className="school-related-bar">
              <div>
                <p className="school-section-kicker">NEARBY RECOMMENDATIONS</p>
                <h2 id="school-related-heading">
                  同區其他{school.stageLabel}推薦
                </h2>
              </div>
              {school.district ? (
                <Link
                  href={`/schools?district=${encodeURIComponent(school.district)}${
                    school.stageKey !== "other"
                      ? `&category=${school.stageKey}`
                      : ""
                  }`}
                  className="school-related-more"
                >
                  <span>瀏覽更多{school.district}學校</span>
                  <ArrowRight size={15} strokeWidth={2} aria-hidden="true" />
                </Link>
              ) : null}
            </div>

            <div className="school-related-grid">
              {relatedSchools.map((item) => (
                <SchoolCard key={item.schoolId} school={item} />
              ))}
            </div>
          </section>
        ) : null}
      </main>

      <SiteFooter />
    </div>
  );
}
