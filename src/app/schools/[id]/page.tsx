import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Award,
  BadgeCheck,
  BarChart3,
  BookOpenText,
  Bus,
  Calendar,
  CalendarClock,
  CalendarDays,
  CalendarPlus,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  ClipboardCheck,
  Clock3,
  Compass,
  ExternalLink,
  FileText,
  Globe,
  GraduationCap,
  HeartHandshake,
  History,
  Info,
  Layers,
  Link2,
  MapPin,
  MapPinned,
  Navigation,
  Newspaper,
  PhoneCall,
  Quote,
  School,
  Sparkles,
  Tag,
  UserCheck,
} from "lucide-react";
import { ContentCard } from "@/components/content-card";
import { CopyAddressButton } from "@/components/copy-address-button";
import { SchoolCard } from "@/components/school-card";
import { SchoolCompareButton } from "@/components/school-compare-button";
import { SaveSchoolButton } from "@/components/schools/save-school-button";
import { SchoolDisclaimer } from "@/components/schools/school-disclaimer";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { getHkDistrictByName, getHkSchoolNetByCode } from "@/lib/hk-regions";
import {
  formatHkPhone,
  formatSchoolUpdatedDate,
  getDialablePhone,
  getFinanceTone,
  getSchoolNetAreaLabel,
  getStageTone,
  getWebsiteDisplayHost,
  toComparableSchool,
  type SchoolBadgeTone,
  type SchoolRecord,
} from "@/lib/school-constants";
import {
  buildGoogleCalendarUrl,
  formatEventDateZh,
  getEventCountdownLabel,
  getEventTypeMeta,
  getTodayHkIsoDate,
} from "@/lib/school-events";
import { getAcademicYearEventsForSchool } from "@/lib/school-events-server";
import {
  getRelatedSchools,
  getSchoolById,
  getSchoolRelatedNews,
} from "@/lib/schools";
import { getCanonicalSiteUrl } from "@/lib/site-url";

export const dynamic = "force-dynamic";

type PageProps = {
  params: Promise<{ id: string }>;
};

type SchoolFaqItem = {
  question: string;
  answer: string;
};

type SpecRow = {
  key: string;
  label: string;
  value: string;
  sublabel?: string | null;
  href?: string;
  fullWidth?: boolean;
};

function getMergedLinkedSchools(school: SchoolRecord): {
  throughTrain: string[];
  direct: string[];
  nominated: string[];
  all: string[];
} {
  const throughTrain = Array.from(
    new Set(school.profileData?.linked_schools?.through_train ?? []),
  );
  const direct = Array.from(
    new Set(school.profileData?.linked_schools?.direct ?? []),
  );
  const nominated = Array.from(
    new Set(school.profileData?.linked_schools?.nominated ?? []),
  );
  const fallback = [
    ...school.progressionPrimary,
    ...school.progressionSecondary,
  ].filter(
    (name) =>
      !throughTrain.includes(name) &&
      !direct.includes(name) &&
      !nominated.includes(name),
  );

  const all = Array.from(
    new Set([...throughTrain, ...direct, ...nominated, ...fallback]),
  );

  return {
    throughTrain,
    direct,
    nominated: Array.from(new Set([...nominated, ...fallback])),
    all,
  };
}

function getDisplayGradeSpan(school: SchoolRecord): string | null {
  if (school.gradeSpan) return school.gradeSpan;
  if (school.stageKey === "primary") return "小一至小六";
  if (school.stageKey === "secondary") return "中一至中六";
  if (school.stageKey === "kindergarten") return "幼兒班至高班（K1–K3）";
  return null;
}

function splitPrincipalName(raw: string): {
  name: string;
  qualification: string | null;
} {
  const trimmed = raw.trim();
  const match = trimmed.match(/^([^（(]+?)\s*[（(](.+)[)）]$/);
  if (match && match[1].trim().length >= 2) {
    return {
      name: match[1].trim(),
      qualification: match[2].trim(),
    };
  }
  return { name: trimmed, qualification: null };
}

type BarChartMetric = {
  label: string;
  percent: number;
  tone: SchoolBadgeTone;
};

function parseTeacherQualificationBars(raw?: string | null): BarChartMetric[] {
  if (!raw) return [];
  const items: BarChartMetric[] = [];
  const parts = raw
    .split(/[・·;；\n]+/)
    .map((p) => p.trim())
    .filter(Boolean);

  for (const part of parts) {
    const match = part.match(/^(.+?)\s*(\d{1,3}(?:\.\d+)?)\s*%$/);
    if (!match) continue;
    const label = match[1].trim();
    const percent = Math.min(100, Math.max(0, Number.parseFloat(match[2])));
    if (!label || !Number.isFinite(percent)) continue;

    let tone: SchoolBadgeTone = "sage";
    if (label.includes("學士")) tone = "ocean";
    else if (label.includes("碩士") || label.includes("博士")) tone = "indigo";
    else if (label.includes("特殊教育")) tone = "apricot";
    else if (label.includes("年資") || label.includes("10")) tone = "terracotta";

    items.push({ label, percent, tone });
  }

  return items;
}

type S1PathwayBadge = {
  label: string;
  active: boolean;
  tone: "sage" | "ocean" | "apricot" | "neutral";
};

type ParsedS1Admission = {
  pathways: S1PathwayBadge[];
  weights: BarChartMetric[];
  note: string | null;
};

const WEIGHT_TONES: ReadonlyArray<SchoolBadgeTone> = [
  "sage",
  "ocean",
  "apricot",
  "indigo",
  "terracotta",
];

function cleanWeightLabel(raw: string): string {
  let text = raw
    .replace(
      /^.*?(?:中一自行分配學位)?(?:收生準則及比重|收生準則|收生標準|甄選準則|甄選面試評分|收生評分|評分標準|取錄準則)[：:]\s*/u,
      "",
    )
    .replace(/^.*?(?:小學時表現|面見之表現)[：:]\s*/u, (m) =>
      m.includes("面見") ? "面試表現" : "",
    )
    .replace(
      /^(?:[（(]?\d+[)）]?[.、．\s]+|[一二三四五六七八九十]+[、.．]\s*|[-•·]\s*)/u,
      "",
    )
    .replace(/^(?:及|和|以及|並以|本校以申請人之|由教育局提供的?|教育局頒佈之|申請學生的?)\s*/u, "")
    .replace(/[：:（(\s佔約]+$/u, "")
    .trim();

  // Strip stray leading punctuation
  text = text.replace(/^[，,、；;。.：\s]+/, "").trim();
  return text;
}

function parseS1AdmissionInfo(raw?: string | null): ParsedS1Admission | null {
  if (!raw?.trim()) return null;
  const text = raw.trim();

  const pathways: S1PathwayBadge[] = [];
  if (/不接受[^。；]*自行分配學位/.test(text)) {
    pathways.push({
      label: "不接受自行分配學位",
      active: false,
      tone: "neutral",
    });
  } else if (/接受[^。；]*自行分配學位/.test(text)) {
    pathways.push({
      label: "接受中一自行分配學位",
      active: true,
      tone: "sage",
    });
  } else if (/自行收生/.test(text)) {
    pathways.push({
      label: "直資／私立自行收生",
      active: true,
      tone: "apricot",
    });
  }

  if (/不參加[^。；]*統一派位/.test(text)) {
    pathways.push({
      label: "不參加統一派位（直資／私立）",
      active: false,
      tone: "apricot",
    });
  } else if (/參加[^。；]*統一派位/.test(text)) {
    pathways.push({
      label: "參加中一統一派位",
      active: true,
      tone: "ocean",
    });
  }

  // Remove standard EDB pathway boilerplate to isolate actual criteria & notes
  const detailText = text
    .replace(/本校(?:不)?接受中一自行分配學位申請[。.]?\s*/gu, "")
    .replace(
      /本校(?:不)?參加中學學位分配辦法的統一派位(?:[（(][^）)]*[）)])?[。.]?\s*/gu,
      "",
    )
    .trim();

  // Extract percentage-weighted criteria from detailText
  const cleanedForWeights = detailText.replace(
    /預留不多於\s*\d+\s*%[^。；;]*[。；;]?/gu,
    "",
  );

  const candidates: Array<{ label: string; percent: number }> = [];
  const weightRegex =
    /([^。；;、,，\n]+?)\s*[（(]?\s*佔?\s*(\d{1,3})\s*%\s*[)）]?/gu;
  let match: RegExpExecArray | null;
  while ((match = weightRegex.exec(cleanedForWeights)) !== null) {
    const percent = Number.parseInt(match[2], 10);
    if (!Number.isFinite(percent) || percent <= 0 || percent > 100) continue;
    const label = cleanWeightLabel(match[1]);
    if (!label || label.length > 40) continue;
    if (/預留|學位作為/.test(label)) continue;
    candidates.push({ label, percent });
  }

  // Keep a single clean group summing near 100% (handles schools listing two separate 100% stages)
  const selected: Array<{ label: string; percent: number }> = [];
  let runningSum = 0;
  for (const item of candidates) {
    if (runningSum >= 95 && runningSum <= 105) break;
    if (runningSum + item.percent > 105 && selected.length >= 2) break;
    selected.push(item);
    runningSum += item.percent;
  }

  const weights: BarChartMetric[] =
    selected.length >= 2 && runningSum >= 80 && runningSum <= 105
      ? selected
          .sort((a, b) => b.percent - a.percent)
          .map((item, idx) => ({
            label: item.label,
            percent: item.percent,
            tone: WEIGHT_TONES[idx % WEIGHT_TONES.length],
          }))
      : [];

  return {
    pathways,
    weights,
    note: detailText || null,
  };
}

/**
 * Generates a concise 2–3 sentence factual summary for fast parent scanning
 * and AI search engine citation (GEO). Uses strictly verified school fields.
 */
function buildCoreFactSummary(school: SchoolRecord): string {
  const profile = school.profileData;
  const linked = getMergedLinkedSchools(school);

  const aliasNote =
    school.aliases.length > 0
      ? `（簡稱${school.aliases.slice(0, 2).join("／")}）`
      : "";
  const foundedNote = profile?.founded_year
    ? `創校於 ${profile.founded_year} 年，`
    : "";
  const sponsorNote = profile?.sponsoring_body
    ? `由${profile.sponsoring_body}辦學，`
    : "";
  const districtText = school.district ? `位於香港${school.district}` : "位於香港";
  const categoryDescriptor = [
    school.financeType &&
    !(school.fullCategory ?? "").includes(school.financeType)
      ? school.financeType
      : null,
    school.fullCategory ?? school.stageLabel,
  ]
    .filter(Boolean)
    .join("");
  const netOrSpan =
    school.schoolNet && school.stageKey === "primary"
      ? `，隸屬小一 ${school.schoolNet} 校網（${getSchoolNetAreaLabel(school.schoolNet)}）`
      : school.gradeSpan
        ? `，提供${school.gradeSpan}特殊教育課程`
        : "";

  const sentence1 = `${school.nameZh}${aliasNote}${foundedNote}${sponsorNote}是一所${districtText}的${categoryDescriptor}${netOrSpan}。`;

  const traits: string[] = [];
  if (school.moi) traits.push(`主要教學語言為${school.moi}`);
  if (school.gender) {
    traits.push(
      school.gender === "男女" ? "招收男女學生" : `屬${school.gender}校`,
    );
  }
  if (school.session) traits.push(`設有${school.session}制`);
  if (school.religion) traits.push(`宗教背景為${school.religion}`);
  if (profile?.join_kg_scheme === "有參加") {
    traits.push("已參加教育局幼稚園教育計劃");
  }
  if (school.tuitionFee) {
    traits.push(`參考學費為${school.tuitionFee}`);
  } else if (school.financeType === "官立" || school.financeType === "資助") {
    traits.push("屬政府資助免費教育");
  }
  const sentence2 = traits.length > 0 ? `學校${traits.join("，")}。` : "";

  const sentence3Parts: string[] = [];
  if (linked.throughTrain.length > 0) {
    sentence3Parts.push(`一條龍銜接${linked.throughTrain.join("、")}`);
  }
  if (linked.direct.length > 0) {
    sentence3Parts.push(`直屬學校為${linked.direct.join("、")}`);
  }
  if (linked.nominated.length > 0) {
    sentence3Parts.push(`聯繫學校包括${linked.nominated.slice(0, 3).join("、")}`);
  }
  if (sentence3Parts.length === 0) {
    const scaleParts: string[] = [];
    if (profile?.total_classes) scaleParts.push(`全校共 ${profile.total_classes} 班`);
    if (profile?.classrooms) scaleParts.push(`設有 ${profile.classrooms} 間課室`);
    if (profile?.teacher_count) scaleParts.push(`教學團隊約 ${profile.teacher_count} 人`);
    if (scaleParts.length > 0) {
      sentence3Parts.push(scaleParts.join("，"));
    }
  }
  const sentence3 =
    sentence3Parts.length > 0 ? `在升學與校園配置方面，${sentence3Parts.join("，")}。` : "";

  return [sentence1, sentence2, sentence3].filter(Boolean).join("");
}

/**
 * Generates structured Q&A entries solely for FAQPage JSON-LD (SEO + GEO),
 * without rendering an intrusive visible Q&A list on the page.
 */
function buildSchoolFaqs(school: SchoolRecord): SchoolFaqItem[] {
  const profile = school.profileData;
  const linked = getMergedLinkedSchools(school);
  const faqs: SchoolFaqItem[] = [];

  if (school.district || school.addressZh) {
    const netDetail =
      school.schoolNet && school.stageKey === "primary"
        ? `屬於小一 ${school.schoolNet} 校網（涵蓋${getSchoolNetAreaLabel(school.schoolNet)}），`
        : "";
    const addrDetail = school.addressZh
      ? `詳細地址為${school.addressZh}${school.addressEn ? `（${school.addressEn}）` : ""}。`
      : "。";
    faqs.push({
      question: `${school.nameZh}屬於哪個地區及校網？地址在哪裡？`,
      answer: `${school.nameZh}位於香港${school.district ?? ""}，${netDetail}${addrDetail}`,
    });
  }

  if (school.financeType || school.tuitionFee || profile?.join_kg_scheme) {
    const financeDesc = school.financeType
      ? `屬${school.financeType}${school.stageLabel}`
      : `屬${school.stageLabel}`;
    let feeDesc = "";
    if (school.tuitionFee) {
      feeDesc = `，參考全年學費為${school.tuitionFee}（實際收費以校方及教育局最新公布為準）`;
    } else if (profile?.join_kg_scheme === "有參加") {
      feeDesc = "，已參加教育局「幼稚園教育計劃」，合資格學童可享政府學費資助";
    } else if (
      school.financeType === "官立" ||
      school.financeType === "資助"
    ) {
      feeDesc = "，提供政府資助免費教育，無須繳交學費";
    }
    faqs.push({
      question: `${school.nameZh}是甚麼資助類別？學費是多少？`,
      answer: `${school.nameZh}${financeDesc}${feeDesc}。`,
    });
  }

  const academicParts: string[] = [];
  if (school.moi) academicParts.push(`主要教學語言為${school.moi}`);
  if (school.gender) {
    academicParts.push(
      `學生性別為${school.gender === "男女" ? "男女校" : `${school.gender}校`}`,
    );
  }
  if (school.religion) academicParts.push(`宗教背景為${school.religion}`);
  if (school.gradeSpan) academicParts.push(`收生年級範圍涵蓋${school.gradeSpan}`);
  if (linked.all.length > 0) {
    academicParts.push(`升學聯繫學校包括${linked.all.join("、")}`);
  }
  if (academicParts.length > 0) {
    faqs.push({
      question: `${school.nameZh}的教學語言、宗教背景及升學聯繫如何？`,
      answer: `${school.nameZh}${academicParts.join("，")}。`,
    });
  }

  const adminParts: string[] = [];
  if (profile?.founded_year) adminParts.push(`創校於 ${profile.founded_year} 年`);
  if (profile?.sponsoring_body) adminParts.push(`辦學團體為${profile.sponsoring_body}`);
  if (school.principalName) adminParts.push(`現任校長為${school.principalName}`);
  if (school.phone) adminParts.push(`聯絡電話為 ${formatHkPhone(school.phone)}`);
  if (school.website) {
    adminParts.push(`官方網站為 ${getWebsiteDisplayHost(school.website)}`);
  }
  if (adminParts.length > 0) {
    faqs.push({
      question: `${school.nameZh}的辦學背景及聯絡方法為何？`,
      answer: `${school.nameZh}${adminParts.join("，")}。`,
    });
  }

  return faqs.slice(0, 4);
}

export async function generateMetadata({
  params,
}: PageProps): Promise<Metadata> {
  const { id } = await params;
  const school = await getSchoolById(id);

  if (!school) {
    return {
      title: { absolute: "找不到學校資料｜全港學校資訊｜沐智星球" },
      robots: { index: false, follow: false },
    };
  }

  const aliasHint =
    school.aliases.length > 0
      ? `（${school.aliases.slice(0, 2).join("／")}）`
      : "";
  const locHint =
    school.schoolNet && school.stageKey === "primary"
      ? `${school.district ?? ""}${school.schoolNet}校網`
      : (school.district ?? "");
  const titleText = locHint
    ? `${school.nameZh}${aliasHint}｜${locHint}｜全港學校資訊｜沐智星球`
    : `${school.nameZh}${aliasHint}｜全港學校資訊｜沐智星球`;

  const description = buildCoreFactSummary(school);

  const keywords = [
    school.nameZh,
    ...(school.nameEn ? [school.nameEn] : []),
    ...school.aliases,
    ...(school.district ? [school.district, `${school.district}${school.stageLabel}`] : []),
    ...(school.schoolNet && school.stageKey === "primary"
      ? [`${school.schoolNet}校網`, `小一${school.schoolNet}網`]
      : []),
    ...(school.financeType ? [school.financeType] : []),
    "香港學校",
    "沐智星球",
  ];

  return {
    title: { absolute: titleText },
    description,
    keywords,
    alternates: { canonical: `/schools/${school.schoolId}` },
    openGraph: {
      type: "article",
      locale: "zh_HK",
      title: titleText,
      description,
      url: `/schools/${school.schoolId}`,
    },
    twitter: {
      card: "summary_large_image",
      title: titleText,
      description,
    },
  };
}

function SpecGrid({ rows }: { rows: SpecRow[] }) {
  if (rows.length === 0) return null;
  return (
    <dl className="school-spec-grid">
      {rows.map((row) => (
        <div
          key={row.key}
          className={`school-spec-item${row.fullWidth ? " school-spec-item--full" : ""}`}
        >
          <dt className="school-spec-label">{row.label}</dt>
          <dd className="school-spec-value">
            {row.href ? (
              <Link href={row.href} className="school-spec-link">
                <span>{row.value}</span>
                <ArrowUpRight size={14} strokeWidth={2} aria-hidden="true" />
              </Link>
            ) : (
              <span>{row.value}</span>
            )}
            {row.sublabel ? (
              <span className="school-spec-sublabel">{row.sublabel}</span>
            ) : null}
          </dd>
        </div>
      ))}
    </dl>
  );
}

export default async function SchoolDetailPage({ params }: PageProps) {
  const { id } = await params;
  const school = await getSchoolById(id);

  if (!school) {
    notFound();
  }

  const [relatedSchools, relatedNews, academicYearEvents] = await Promise.all([
    getRelatedSchools(school, 4),
    getSchoolRelatedNews(school, 3),
    getAcademicYearEventsForSchool(school.schoolId, {
      nameZh: school.nameZh,
      nameEn: school.nameEn,
      district: school.district,
      schoolNet: school.schoolNet,
      stageKey: school.stageKey,
      stageLabel: school.stageLabel,
      financeType: school.financeType,
      addressZh: school.addressZh,
    }),
  ]);
  const upcomingEvents = academicYearEvents.upcoming;
  const pastEvents = academicYearEvents.past;
  const todayIso = getTodayHkIsoDate();

  const stageTone = getStageTone(school.stageKey);
  const financeTone = getFinanceTone(school.financeType);
  const updatedLabel = formatSchoolUpdatedDate(school.lastUpdated);
  const coreSummary = buildCoreFactSummary(school);
  const faqs = buildSchoolFaqs(school);
  const linked = getMergedLinkedSchools(school);
  const comparable = toComparableSchool(school);
  const profile = school.profileData;
  const displayGradeSpan = getDisplayGradeSpan(school);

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

  const districtInfo = getHkDistrictByName(school.district);
  const districtHref = districtInfo
    ? `/schools/district/${districtInfo.slug}`
    : school.district
      ? `/schools?district=${encodeURIComponent(school.district)}`
      : undefined;
  const schoolNetInfo =
    school.schoolNet && school.stageKey === "primary"
      ? getHkSchoolNetByCode(school.schoolNet)
      : null;
  const schoolNetHref = schoolNetInfo
    ? `/schools/net/${schoolNetInfo.code}`
    : school.schoolNet && school.stageKey === "primary"
      ? `/schools?category=primary&schoolNet=${encodeURIComponent(school.schoolNet)}`
      : undefined;

  const heroBadges: Array<{
    key: string;
    label: string;
    tone: SchoolBadgeTone;
    href?: string;
  }> = [
    {
      key: "stage",
      label: school.fullCategory ?? school.stageLabel,
      tone: stageTone,
    },
    ...(school.gradeSpan
      ? [
          {
            key: "gradeSpan",
            label: `收生：${school.gradeSpan}`,
            tone: "terracotta" as const,
          },
        ]
      : []),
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
            href: districtHref,
          },
        ]
      : []),
    ...(school.schoolNet && school.stageKey === "primary"
      ? [
          {
            key: "schoolNet",
            label: `小一 ${school.schoolNet} 校網`,
            tone: "apricot" as const,
            href: schoolNetHref,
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

  // =========================================================================
  // Section 1: 學校基本檔案 (Basic School Profile Spec Table)
  // =========================================================================
  const basicProfileRows: SpecRow[] = [
    ...(profile?.sponsoring_body
      ? [
          {
            key: "sponsoring_body",
            label: "辦學團體",
            value: profile.sponsoring_body,
          },
        ]
      : []),
    ...(profile?.founded_year
      ? [
          {
            key: "founded_year",
            label: "創校年份",
            value: `${profile.founded_year} 年`,
          },
        ]
      : []),
    ...(school.financeType
      ? [
          {
            key: "finance_type",
            label: "資助類別",
            value: school.financeType,
            sublabel:
              school.fullCategory && school.fullCategory !== school.financeType
                ? school.fullCategory
                : school.stageLabel,
          },
        ]
      : []),
    ...(school.district
      ? [
          {
            key: "district",
            label: "所屬地區",
            value: school.district,
            href: districtHref,
          },
        ]
      : []),
    ...(school.schoolNet && school.stageKey === "primary"
      ? [
          {
            key: "school_net",
            label: "小一校網",
            value: `${school.schoolNet} 校網`,
            sublabel: getSchoolNetAreaLabel(school.schoolNet),
            href: schoolNetHref,
          },
        ]
      : []),
    ...(school.session
      ? [
          {
            key: "session",
            label: "授課時段",
            value: `${school.session}制`,
          },
        ]
      : []),
    ...(school.gender
      ? [
          {
            key: "gender",
            label: "學生性別",
            value: school.gender === "男女" ? "男女校" : `${school.gender}校`,
          },
        ]
      : []),
    ...(school.religion
      ? [{ key: "religion", label: "宗教背景", value: school.religion }]
      : []),
    ...(profile?.kg_type
      ? [
          {
            key: "kg_type",
            label: "辦學模式",
            value: profile.kg_type,
            sublabel:
              profile.join_kg_scheme === "有參加"
                ? "已參加教育局幼稚園教育計劃"
                : profile.join_kg_scheme === "沒有參加"
                  ? "沒有參加幼稚園教育計劃"
                  : null,
          },
        ]
      : []),
    ...(school.principalName
      ? (() => {
          const parsedPrincipal = splitPrincipalName(school.principalName);
          return [
            {
              key: "principal",
              label: "校長",
              value: parsedPrincipal.name,
              sublabel: parsedPrincipal.qualification,
            },
          ];
        })()
      : []),
    ...(profile?.area
      ? [{ key: "area", label: "校園佔地面積", value: profile.area }]
      : []),
    ...(school.edbRegNo
      ? [{ key: "edb_reg", label: "教育局學校編號", value: school.edbRegNo }]
      : []),
  ];

  // =========================================================================
  // Section 2: 教學與規模 (Academics, Classes, Teachers & Fees)
  // =========================================================================
  const teacherQualBars = parseTeacherQualificationBars(
    profile?.teacher_qualifications,
  );
  const s1Admission = parseS1AdmissionInfo(profile?.admission_info);

  const tuitionDisplay =
    school.tuitionFee ??
    (profile?.join_kg_scheme === "有參加"
      ? "參加幼稚園教育計劃（合資格學童享政府學費資助）"
      : school.financeType === "官立" || school.financeType === "資助"
        ? "免費教育（政府資助）"
        : null);

  const academicsRows: SpecRow[] = [
    ...(school.moi
      ? [{ key: "moi", label: "教學語言", value: school.moi }]
      : []),
    ...(school.banding
      ? [{ key: "banding", label: "學校組別 / Banding", value: school.banding }]
      : []),
    ...(profile?.total_classes || profile?.class_structure
      ? [
          {
            key: "classes",
            label: "核准班數與班級結構",
            value: profile.total_classes
              ? `全校共 ${profile.total_classes} 班`
              : (profile.class_structure ?? ""),
            sublabel:
              profile.total_classes && profile.class_structure
                ? profile.class_structure
                : null,
          },
        ]
      : []),
    ...(profile?.teacher_ratio || profile?.teacher_count
      ? [
          {
            key: "teachers",
            label: profile.teacher_ratio ? "師生比例／教學人員" : "全校教學人員",
            value: profile.teacher_ratio
              ? profile.teacher_ratio
              : `全校 ${profile.teacher_count} 人`,
            sublabel:
              profile.teacher_ratio && profile.teacher_count
                ? `校長及教學人員共 ${profile.teacher_count} 人`
                : null,
          },
        ]
      : []),
    ...(tuitionDisplay
      ? [
          {
            key: "tuition",
            label: "全年學費參考",
            value: tuitionDisplay,
            sublabel:
              school.tuitionFee && profile?.join_kg_scheme === "有參加"
                ? "已參加教育局幼稚園教育計劃，實際收費以校方最新收費證明書為準"
                : null,
          },
        ]
      : []),
    ...(displayGradeSpan
      ? [
          {
            key: "grade_span",
            label: "收生年級",
            value: displayGradeSpan,
          },
        ]
      : []),
    ...(profile?.classrooms || profile?.capacity
      ? [
          {
            key: "classrooms",
            label: "課室數目與容額",
            value: [
              profile.classrooms ? `課室 ${profile.classrooms} 間` : null,
              profile.capacity ? `總容額 ${profile.capacity} 人` : null,
            ]
              .filter(Boolean)
              .join(" · "),
          },
        ]
      : []),
    ...(profile?.curriculum_type
      ? [
          {
            key: "curriculum_type",
            label: "課程類別",
            value: profile.curriculum_type,
          },
        ]
      : []),
    ...(profile?.school_hours
      ? [
          {
            key: "school_hours",
            label: "一般上學時間",
            value: profile.school_hours,
          },
        ]
      : []),
    ...(profile?.teacher_qualifications && teacherQualBars.length === 0
      ? [
          {
            key: "teacher_quals",
            label: "教師學歷與年資",
            value: profile.teacher_qualifications,
            fullWidth: true,
          },
        ]
      : []),
    ...(profile?.assessment_info
      ? [
          {
            key: "assessment",
            label: "測考與分班安排",
            value: profile.assessment_info,
            fullWidth: true,
          },
        ]
      : []),
  ];

  const hasAcademicsSection = Boolean(
    academicsRows.length > 0 ||
      teacherQualBars.length > 0 ||
      s1Admission ||
      profile?.language_policy ||
      profile?.curriculum_plan,
  );

  // =========================================================================
  // Section 3: 升學聯繫與特色 (Progression, Facilities, Ethos & Activities)
  // =========================================================================
  const hasLinkedCards = Boolean(
    linked.throughTrain.length > 0 ||
      linked.direct.length > 0 ||
      linked.nominated.length > 0 ||
      school.progressionUni.length > 0 ||
      school.appEndDate,
  );
  const hasFacilities = Boolean(
    (profile?.facilities && profile.facilities.length > 0) ||
      profile?.special_rooms ||
      profile?.other_facilities,
  );
  const hasFeaturesContent = Boolean(
    hasLinkedCards ||
      hasFacilities ||
      profile?.summary ||
      profile?.school_ethos ||
      profile?.activities ||
      profile?.source_url ||
      profile?.qr_report_url,
  );

  // =========================================================================
  // Dual JSON-LD (School/EducationalOrganization + FAQPage) — SEO/GEO only
  // =========================================================================
  const siteOrigin = (
    getCanonicalSiteUrl() ?? new URL("https://www.muse-planet.com")
  ).origin;
  const pageUrl = `${siteOrigin}/schools/${school.schoolId}`;

  const alternateNames = Array.from(
    new Set([
      ...(school.nameEn ? [school.nameEn] : []),
      ...school.aliases,
    ]),
  );

  const schoolJsonLd = {
    "@context": "https://schema.org",
    "@type": ["School", "EducationalOrganization"],
    name: school.nameZh,
    ...(alternateNames.length > 0 ? { alternateName: alternateNames } : {}),
    description: coreSummary,
    url: pageUrl,
    ...(school.website ? { sameAs: [school.website] } : {}),
    ...(profile?.founded_year ? { foundingDate: profile.founded_year } : {}),
    ...(school.addressZh
      ? {
          address: {
            "@type": "PostalAddress",
            streetAddress: school.addressZh,
            addressLocality: school.district ?? "香港",
            addressRegion: "Hong Kong",
            addressCountry: "HK",
          },
        }
      : {}),
    ...(school.phone ? { telephone: `+852-${school.phone}` } : {}),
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

  const faqJsonLd =
    faqs.length > 0
      ? {
          "@context": "https://schema.org",
          "@type": "FAQPage",
          mainEntity: faqs.map((item) => ({
            "@type": "Question",
            name: item.question,
            acceptedAnswer: {
              "@type": "Answer",
              text: item.answer,
            },
          })),
        }
      : null;

  const eventJsonLdList = upcomingEvents
    .filter((ev) => Boolean(ev.eventDate))
    .map((ev) => ({
      "@context": "https://schema.org",
      "@type": "Event",
      name: `${school.nameZh}｜${ev.title}`,
      startDate: ev.eventDate,
      eventStatus: "https://schema.org/EventScheduled",
      eventAttendanceMode: "https://schema.org/OfflineEventAttendanceMode",
      ...(ev.summary ? { description: ev.summary } : {}),
      url: ev.registrationUrl ?? ev.sourceUrl ?? pageUrl,
      location: {
        "@type": "Place",
        name: school.nameZh,
        ...(school.addressZh
          ? {
              address: {
                "@type": "PostalAddress",
                streetAddress: school.addressZh,
                addressLocality: school.district ?? "香港",
                addressRegion: "Hong Kong",
                addressCountry: "HK",
              },
            }
          : {}),
      },
      organizer: {
        "@type": "EducationalOrganization",
        name: school.nameZh,
        url: school.website ?? pageUrl,
      },
    }));

  return (
    <div className="site-frame">
      <SiteHeader />

      <main className="school-detail-main">
        {/* Structured Data for Search Engines & AI (JSON-LD only; not rendered as Q&A UI) */}
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(schoolJsonLd) }}
        />
        {faqJsonLd ? (
          <script
            type="application/ld+json"
            dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd) }}
          />
        ) : null}
        {eventJsonLdList.map((evLd, idx) => (
          <script
            key={`event-ld-${idx}`}
            type="application/ld+json"
            dangerouslySetInnerHTML={{ __html: JSON.stringify(evLd) }}
          />
        ))}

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
              {school.district && districtHref ? (
                <>
                  <ChevronRight size={13} aria-hidden="true" />
                  <Link href={districtHref}>{school.district}</Link>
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

              <div className="school-hero-top-actions">
                {school.edbRegNo ? (
                  <span className="school-edb-chip">
                    <BadgeCheck size={14} strokeWidth={2} aria-hidden="true" />
                    <span>EDB 編號：{school.edbRegNo}</span>
                  </span>
                ) : null}
                <SaveSchoolButton
                  schoolId={school.schoolId}
                  schoolName={school.nameZh}
                  variant="detail"
                />
                <SchoolCompareButton school={comparable} variant="hero" />
              </div>
            </div>

            <h1 className="school-detail-title">{school.nameZh}</h1>
            {school.nameEn ? (
              <p className="school-detail-en" lang="en">
                {school.nameEn}
              </p>
            ) : null}

            {school.aliases.length > 0 ? (
              <div className="school-aliases-row" aria-label="常見學校簡稱">
                <Tag size={13} strokeWidth={2} aria-hidden="true" />
                <span>常見簡稱：</span>
                {school.aliases.map((alias) => (
                  <span key={alias} className="schools-alias-pill">
                    {alias}
                  </span>
                ))}
              </div>
            ) : null}

            <div className="school-hero-badges" aria-label="學校屬性標籤">
              {heroBadges.map((badge) =>
                badge.href ? (
                  <Link
                    key={badge.key}
                    href={badge.href}
                    className={`school-badge school-badge--lg school-badge--interactive school-badge--${badge.tone}`}
                  >
                    {badge.label}
                  </Link>
                ) : (
                  <span
                    key={badge.key}
                    className={`school-badge school-badge--lg school-badge--${badge.tone}`}
                  >
                    {badge.label}
                  </span>
                ),
              )}
            </div>

            {/* Structured Core Fact Summary for Parents & AI Citation (GEO) */}
            <div className="school-fact-summary" aria-label="學校核心摘要">
              <span className="school-fact-summary-label">
                <Sparkles size={13} strokeWidth={2.1} aria-hidden="true" />
                <span>學校核心摘要</span>
              </span>
              <p>{coreSummary}</p>
            </div>
          </header>
        </section>

        {/* Upcoming Open Days / Info Sessions & Collapsible 2026-27 Past Records */}
        {upcomingEvents.length > 0 || pastEvents.length > 0 ? (
          <section
            className="page-shell school-detail-section"
            aria-labelledby="school-upcoming-events-heading"
          >
            <div className="school-related-bar">
              <div className="school-section-header" style={{ marginBottom: 0 }}>
                <span
                  className="school-section-icon school-section-icon--apricot"
                  aria-hidden="true"
                >
                  <Calendar size={18} strokeWidth={2} />
                </span>
                <div>
                  <p className="school-section-kicker">
                    OPEN DAYS, INFO SESSIONS &amp; ADMISSION SCHEDULE
                  </p>
                  <h2 id="school-upcoming-events-heading">
                    {upcomingEvents.length > 0
                      ? "近期開放日／簡介會及升學日程"
                      : "2026-27 開放日紀錄（已舉行）"}
                  </h2>
                </div>
              </div>

              <Link href="/schools/events" className="school-related-more">
                <span>全港開放日時間表</span>
                <ArrowRight size={15} strokeWidth={2} aria-hidden="true" />
              </Link>
            </div>

            {upcomingEvents.length > 0 ? (
              <div className="school-upcoming-events-list">
                {upcomingEvents.map((ev) => {
                  const typeMeta = getEventTypeMeta(ev.eventType);
                  const countdown = getEventCountdownLabel(
                    ev.eventDate,
                    todayIso,
                  );
                  const dateDisplay = formatEventDateZh(ev.eventDate);
                  const deadlineDisplay = formatEventDateZh(
                    ev.registrationDeadline,
                  );
                  const gcalUrl = buildGoogleCalendarUrl(ev);
                  const officialUrl = ev.registrationUrl ?? ev.sourceUrl;

                  return (
                    <article
                      key={ev.id}
                      className="school-upcoming-event-card"
                    >
                      <div className="event-card-top">
                        <div className="event-card-badges">
                          <span
                            className={`school-badge school-badge--lg school-badge--${typeMeta.tone}`}
                          >
                            {typeMeta.label}
                          </span>
                          {countdown ? (
                            <span className="event-countdown-pill">
                              <Sparkles
                                size={11}
                                strokeWidth={2.2}
                                aria-hidden="true"
                              />
                              <span>{countdown}</span>
                            </span>
                          ) : null}
                        </div>
                      </div>

                      <h3 className="event-card-title">{ev.title}</h3>

                      <div className="event-meta-list">
                        {dateDisplay ? (
                          <div className="event-meta-item">
                            <Calendar
                              size={14}
                              strokeWidth={2}
                              aria-hidden="true"
                            />
                            <span>
                              <strong>活動日期：</strong>
                              {dateDisplay}
                              {ev.eventTime ? ` · ${ev.eventTime}` : ""}
                            </span>
                          </div>
                        ) : null}

                        {deadlineDisplay ? (
                          <div className="event-meta-item event-meta-item--deadline">
                            <Clock3
                              size={14}
                              strokeWidth={2}
                              aria-hidden="true"
                            />
                            <span>
                              <strong>報名截止：</strong>
                              {deadlineDisplay}
                            </span>
                          </div>
                        ) : null}
                      </div>

                      {ev.summary ? (
                        <p className="event-card-summary">{ev.summary}</p>
                      ) : null}

                      <div className="event-card-actions">
                        {gcalUrl ? (
                          <a
                            href={gcalUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="event-btn event-btn--calendar"
                          >
                            <CalendarPlus
                              size={14}
                              strokeWidth={2}
                              aria-hidden="true"
                            />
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
                            <span>官方報名／詳情</span>
                            <ExternalLink
                              size={13}
                              strokeWidth={2}
                              aria-hidden="true"
                            />
                          </a>
                        ) : null}
                      </div>

                      <p className="school-event-inline-notice">
                        活動詳情及日期或有變動，最終以學校官方公佈為準。
                      </p>
                    </article>
                  );
                })}
              </div>
            ) : null}

            {pastEvents.length > 0 ? (
              <details
                className="school-past-events-details"
                open={upcomingEvents.length === 0}
              >
                <summary className="school-past-events-summary">
                  <span className="school-past-events-summary-left">
                    <History size={15} strokeWidth={2} aria-hidden="true" />
                    <span>
                      2026-27 開放日紀錄（已舉行 {pastEvents.length} 項，供來年參考）
                    </span>
                  </span>
                  <ChevronDown
                    size={15}
                    strokeWidth={2}
                    className="school-past-events-chevron"
                    aria-hidden="true"
                  />
                </summary>

                <div className="school-past-events-list">
                  {pastEvents.map((ev) => {
                    const typeMeta = getEventTypeMeta(ev.eventType);
                    const dateDisplay = formatEventDateZh(ev.eventDate);
                    const officialUrl = ev.registrationUrl ?? ev.sourceUrl;
                    return (
                      <div key={ev.id} className="school-past-event-row">
                        <div className="school-past-event-head">
                          <span
                            className={`school-badge school-badge--soft school-badge--${typeMeta.tone}`}
                          >
                            {typeMeta.label}
                          </span>
                          <strong>{ev.title}</strong>
                          <span className="event-past-badge">已舉行</span>
                        </div>
                        <p className="school-past-event-meta">
                          {dateDisplay ?? ev.eventDate}
                          {ev.eventTime ? ` · ${ev.eventTime}` : ""}
                          {ev.summary ? ` — ${ev.summary}` : ""}
                        </p>
                        {officialUrl ? (
                          <a
                            href={officialUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="school-past-event-link"
                          >
                            <span>參考官方專頁</span>
                            <ExternalLink size={12} aria-hidden="true" />
                          </a>
                        ) : null}
                      </div>
                    );
                  })}
                </div>
              </details>
            ) : null}
          </section>
        ) : null}

        {/* 1. 學校基本檔案 */}
        {basicProfileRows.length > 0 || profile?.motto ? (
          <section
            className="page-shell school-detail-section"
            aria-labelledby="school-basic-profile-heading"
          >
            <div className="school-section-header">
              <span
                className="school-section-icon school-section-icon--sage"
                aria-hidden="true"
              >
                <BookOpenText size={18} strokeWidth={2} />
              </span>
              <div>
                <p className="school-section-kicker">
                  BASIC SCHOOL PROFILE
                  {profile?.source ? ` · EDB ${profile.source}` : ""}
                </p>
                <h2 id="school-basic-profile-heading">學校基本檔案</h2>
              </div>
            </div>

            <div className="school-profile-card">
              <SpecGrid rows={basicProfileRows} />

              {profile?.motto ? (
                <div className="school-profile-motto">
                  <Quote size={17} strokeWidth={2} aria-hidden="true" />
                  <div>
                    <span className="school-field-caption">校訓</span>
                    <p>{profile.motto}</p>
                  </div>
                </div>
              ) : null}
            </div>
          </section>
        ) : null}

        {/* 2. 教學與規模 */}
        {hasAcademicsSection ? (
          <section
            className="page-shell school-detail-section"
            aria-labelledby="school-academics-heading"
          >
            <div className="school-section-header">
              <span
                className="school-section-icon school-section-icon--ocean"
                aria-hidden="true"
              >
                <GraduationCap size={18} strokeWidth={2} />
              </span>
              <div>
                <p className="school-section-kicker">ACADEMICS &amp; SCALE</p>
                <h2 id="school-academics-heading">教學與規模</h2>
              </div>
            </div>

            <div className="school-profile-card">
              <SpecGrid rows={academicsRows} />

              {teacherQualBars.length > 0 ? (
                <div
                  className="school-chart-panel"
                  aria-label="教師學歷與年資比例圖表"
                >
                  <div className="school-chart-head">
                    <h3 className="school-chart-title">
                      <BarChart3 size={16} strokeWidth={2} aria-hidden="true" />
                      <span>教師學歷與年資</span>
                    </h3>
                    <span className="school-chart-caption">
                      佔全校教師人數百分比
                    </span>
                  </div>

                  <div className="school-bar-list">
                    {teacherQualBars.map((item) => (
                      <div className="school-bar-row" key={item.label}>
                        <div className="school-bar-meta">
                          <span className="school-bar-label">
                            <span
                              className={`school-bar-dot school-bar-dot--${item.tone}`}
                              aria-hidden="true"
                            />
                            <span>{item.label}</span>
                          </span>
                          <span className="school-bar-pct">
                            {item.percent}%
                          </span>
                        </div>
                        <div
                          className="school-bar-track"
                          role="progressbar"
                          aria-label={item.label}
                          aria-valuenow={item.percent}
                          aria-valuemin={0}
                          aria-valuemax={100}
                        >
                          <div
                            className={`school-bar-fill school-bar-fill--${item.tone}`}
                            style={{ width: `${item.percent}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ) : null}

              {s1Admission ? (
                <div
                  className="school-chart-panel"
                  aria-label="中一入學收生安排與比重"
                >
                  <div className="school-chart-head">
                    <h3 className="school-chart-title">
                      <ClipboardCheck
                        size={16}
                        strokeWidth={2}
                        aria-hidden="true"
                      />
                      <span>中一入學收生安排</span>
                    </h3>
                    {s1Admission.weights.length > 0 ? (
                      <span className="school-chart-caption">
                        收生準則參考比重
                      </span>
                    ) : null}
                  </div>

                  {s1Admission.pathways.length > 0 ? (
                    <div
                      className="school-admission-pathways"
                      aria-label="派位途徑"
                    >
                      {s1Admission.pathways.map((pathway) => (
                        <span
                          key={pathway.label}
                          className={`school-pathway-badge school-pathway-badge--${pathway.tone}`}
                        >
                          {pathway.active ? (
                            <CheckCircle2
                              size={14}
                              strokeWidth={2.2}
                              aria-hidden="true"
                            />
                          ) : (
                            <Info
                              size={14}
                              strokeWidth={2.2}
                              aria-hidden="true"
                            />
                          )}
                          <span>{pathway.label}</span>
                        </span>
                      ))}
                    </div>
                  ) : null}

                  {s1Admission.weights.length > 0 ? (
                    <>
                      <div
                        className="school-stacked-bar"
                        aria-hidden="true"
                      >
                        {s1Admission.weights.map((item) => (
                          <div
                            key={item.label}
                            className={`school-stacked-seg school-stacked-seg--${item.tone}`}
                            style={{ width: `${item.percent}%` }}
                            title={`${item.label} ${item.percent}%`}
                          />
                        ))}
                      </div>

                      <div className="school-bar-list school-bar-list--single">
                        {s1Admission.weights.map((item) => (
                          <div className="school-bar-row" key={item.label}>
                            <div className="school-bar-meta">
                              <span className="school-bar-label">
                                <span
                                  className={`school-bar-dot school-bar-dot--${item.tone}`}
                                  aria-hidden="true"
                                />
                                <span>{item.label}</span>
                              </span>
                              <span className="school-bar-pct">
                                {item.percent}%
                              </span>
                            </div>
                            <div
                              className="school-bar-track"
                              role="progressbar"
                              aria-label={item.label}
                              aria-valuenow={item.percent}
                              aria-valuemin={0}
                              aria-valuemax={100}
                            >
                              <div
                                className={`school-bar-fill school-bar-fill--${item.tone}`}
                                style={{ width: `${item.percent}%` }}
                              />
                            </div>
                          </div>
                        ))}
                      </div>
                    </>
                  ) : null}

                  {s1Admission.note ? (
                    <p className="school-admission-note">{s1Admission.note}</p>
                  ) : null}
                </div>
              ) : null}

              {profile?.language_policy ? (
                <div className="school-profile-block">
                  <h3>全校語文政策</h3>
                  <p>{profile.language_policy}</p>
                </div>
              ) : null}

              {profile?.curriculum_plan ? (
                <div className="school-profile-block">
                  <h3>課程規劃與教學策略</h3>
                  <p>{profile.curriculum_plan}</p>
                </div>
              ) : null}
            </div>
          </section>
        ) : null}

        {/* 3. 升學聯繫與特色 */}
        {hasFeaturesContent ? (
          <section
            className="page-shell school-detail-section"
            aria-labelledby="school-features-heading"
          >
            <div className="school-section-header">
              <span
                className="school-section-icon school-section-icon--apricot"
                aria-hidden="true"
              >
                <Layers size={18} strokeWidth={2} />
              </span>
              <div>
                <p className="school-section-kicker">
                  PROGRESSION, FACILITIES &amp; FEATURES
                </p>
                <h2 id="school-features-heading">升學聯繫與特色</h2>
              </div>
            </div>

            <div className="school-features-stack">
              {hasLinkedCards ? (
                <div className="school-progression-grid">
                  {linked.throughTrain.length > 0 ? (
                    <div className="school-progression-card">
                      <div className="school-progression-head">
                        <Link2 size={17} strokeWidth={2} aria-hidden="true" />
                        <h3>一條龍學校</h3>
                      </div>
                      <div className="school-progression-tags">
                        {linked.throughTrain.map((item) => (
                          <Link
                            href={`/schools?q=${encodeURIComponent(item)}`}
                            className="school-badge school-badge--lg school-badge--interactive school-badge--sage"
                            key={item}
                          >
                            {item}
                          </Link>
                        ))}
                      </div>
                    </div>
                  ) : null}

                  {linked.direct.length > 0 ? (
                    <div className="school-progression-card">
                      <div className="school-progression-head">
                        <HeartHandshake
                          size={17}
                          strokeWidth={2}
                          aria-hidden="true"
                        />
                        <h3>直屬學校</h3>
                      </div>
                      <div className="school-progression-tags">
                        {linked.direct.map((item) => (
                          <Link
                            href={`/schools?q=${encodeURIComponent(item)}`}
                            className="school-badge school-badge--lg school-badge--interactive school-badge--ocean"
                            key={item}
                          >
                            {item}
                          </Link>
                        ))}
                      </div>
                    </div>
                  ) : null}

                  {linked.nominated.length > 0 ? (
                    <div className="school-progression-card">
                      <div className="school-progression-head">
                        <GraduationCap
                          size={17}
                          strokeWidth={2}
                          aria-hidden="true"
                        />
                        <h3>聯繫學校</h3>
                      </div>
                      <div className="school-progression-tags">
                        {linked.nominated.map((item) => (
                          <Link
                            href={`/schools?q=${encodeURIComponent(item)}`}
                            className="school-badge school-badge--lg school-badge--interactive school-badge--apricot"
                            key={item}
                          >
                            {item}
                          </Link>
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
                            className="school-badge school-badge--lg school-badge--indigo"
                            key={item}
                          >
                            {item}
                          </span>
                        ))}
                      </div>
                    </div>
                  ) : null}

                  {school.appEndDate ? (
                    <div className="school-progression-card school-progression-card--deadline">
                      <div className="school-progression-head">
                        <CalendarDays
                          size={17}
                          strokeWidth={2}
                          aria-hidden="true"
                        />
                        <h3>報名截止日期</h3>
                      </div>
                      <p className="school-deadline-value">
                        {school.appEndDate}
                      </p>
                      {school.admissionStatus ? (
                        <span className="school-badge school-badge--terracotta">
                          {school.admissionStatus}
                        </span>
                      ) : null}
                    </div>
                  ) : null}
                </div>
              ) : null}

              {hasFacilities ||
              profile?.summary ||
              profile?.school_ethos ||
              profile?.activities ||
              profile?.source_url ||
              profile?.qr_report_url ? (
                <div className="school-profile-card">
                  {hasFacilities ? (
                    <div className="school-profile-block">
                      <h3>
                        <Layers size={15} strokeWidth={2} aria-hidden="true" />
                        <span>校舍設施與特別室</span>
                      </h3>
                      {profile?.facilities && profile.facilities.length > 0 ? (
                        <div className="school-progression-tags school-facilities-tags">
                          {profile.facilities.map((facility) => (
                            <span
                              key={facility}
                              className="school-badge school-badge--lg school-badge--neutral"
                            >
                              {facility}
                            </span>
                          ))}
                        </div>
                      ) : null}
                      {profile?.special_rooms ? (
                        <p className="school-facility-detail">
                          <strong>特別室及設施：</strong>
                          {profile.special_rooms}
                        </p>
                      ) : null}
                      {profile?.other_facilities ? (
                        <p className="school-facility-detail">
                          <strong>其他特色設施：</strong>
                          {profile.other_facilities}
                        </p>
                      ) : null}
                    </div>
                  ) : null}

                  {profile?.summary ? (
                    <div className="school-profile-block">
                      <h3>辦學宗旨</h3>
                      <p>{profile.summary}</p>
                    </div>
                  ) : null}

                  {profile?.school_ethos ? (
                    <div className="school-profile-block">
                      <h3>校風與學校特色</h3>
                      <p>{profile.school_ethos}</p>
                    </div>
                  ) : null}

                  {profile?.activities ? (
                    <div className="school-profile-block">
                      <h3>課外活動與校園生活亮點</h3>
                      <p>{profile.activities}</p>
                    </div>
                  ) : null}

                  {profile?.source_url || profile?.qr_report_url ? (
                    <div className="school-profile-footer">
                      <span>
                        資料來源：香港教育局／家校會官方學校概覽
                        {school.profileUpdatedAt
                          ? `（同步於 ${formatSchoolUpdatedDate(school.profileUpdatedAt) ?? ""}）`
                          : ""}
                      </span>
                      <div className="school-profile-footer-links">
                        {profile.qr_report_url ? (
                          <a
                            href={profile.qr_report_url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="school-tile-action school-tile-action--accent"
                          >
                            <FileText
                              size={13}
                              strokeWidth={2}
                              aria-hidden="true"
                            />
                            <span>質素評核報告 PDF</span>
                          </a>
                        ) : null}
                        {profile.source_url ? (
                          <a
                            href={profile.source_url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="school-tile-action"
                          >
                            <span>查看官方概覽原文</span>
                            <ExternalLink
                              size={13}
                              strokeWidth={2}
                              aria-hidden="true"
                            />
                          </a>
                        ) : null}
                      </div>
                    </div>
                  ) : null}
                </div>
              ) : null}
            </div>
          </section>
        ) : null}

        {/* 4. 聯絡與位置 */}
        <section
          className="page-shell school-detail-section"
          aria-labelledby="school-contact-location-heading"
        >
          <div className="school-section-header">
            <span className="school-section-icon" aria-hidden="true">
              <MapPin size={18} strokeWidth={2} />
            </span>
            <div>
              <p className="school-section-kicker">CONTACT &amp; LOCATION</p>
              <h2 id="school-contact-location-heading">聯絡與位置</h2>
            </div>
          </div>

          <div className="school-contact-location-stack">
            {hasMap ? (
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

                    {profile?.transport ? (
                      <div className="school-address-group">
                        <p className="school-field-caption">
                          <Bus
                            size={12}
                            strokeWidth={2}
                            style={{ display: "inline", marginRight: 4 }}
                            aria-hidden="true"
                          />
                          交通／校車服務
                        </p>
                        <p className="school-transport-text">
                          {profile.transport}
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
                      <ArrowUpRight
                        size={15}
                        strokeWidth={2}
                        aria-hidden="true"
                      />
                    </a>
                  </div>
                </div>
              </div>
            ) : null}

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
                      <p
                        className="school-contact-value school-contact-host"
                        lang="en"
                      >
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
                      <p className="school-contact-value">
                        {school.principalName}
                      </p>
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
                      {school.profileUpdatedAt
                        ? (formatSchoolUpdatedDate(school.profileUpdatedAt) ??
                          updatedLabel ??
                          "已與教育局資料同步")
                        : (updatedLabel ?? "已與教育局資料同步")}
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
          </div>
        </section>

        {/* Exclusive Linked Education News & Announcements */}
        {relatedNews.length > 0 ? (
          <section
            className="page-shell school-detail-section"
            aria-labelledby="school-news-heading"
          >
            <div className="school-section-header">
              <span
                className="school-section-icon school-section-icon--apricot"
                aria-hidden="true"
              >
                <Newspaper size={18} strokeWidth={2} />
              </span>
              <div>
                <p className="school-section-kicker">
                  RELATED EDUCATION NEWS &amp; UPDATES
                </p>
                <h2 id="school-news-heading">相關教育新聞與公告</h2>
              </div>
            </div>

            <div className="content-card-list">
              {relatedNews.map((item) => (
                <ContentCard
                  key={item.id}
                  item={item}
                  label="相關新聞"
                  inPageModal
                />
              ))}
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
              {school.district && districtHref ? (
                <Link href={districtHref} className="school-related-more">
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

        <div className="page-shell school-disclaimer-wrap">
          <SchoolDisclaimer
            variant="school"
            lastUpdated={
              school.profileUpdatedAt
                ? (formatSchoolUpdatedDate(school.profileUpdatedAt) ?? updatedLabel)
                : updatedLabel
            }
            officialUrl={school.website}
          />
        </div>
      </main>

      <SiteFooter />
    </div>
  );
}
