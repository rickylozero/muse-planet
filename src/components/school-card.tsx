import Link from "next/link";
import {
  ArrowRight,
  Baby,
  BookOpen,
  Calendar,
  Globe2,
  GraduationCap,
  HeartHandshake,
  MapPin,
  Phone,
  School,
} from "lucide-react";
import { SchoolCompareButton } from "@/components/school-compare-button";
import { SaveSchoolButton } from "@/components/schools/save-school-button";
import {
  formatHkPhone,
  getFinanceTone,
  getStageTone,
  toComparableSchool,
  type SchoolRecord,
} from "@/lib/school-constants";

function StageIcon({ stageKey }: { stageKey: SchoolRecord["stageKey"] }) {
  switch (stageKey) {
    case "kindergarten":
      return <Baby size={13} strokeWidth={2} aria-hidden="true" />;
    case "primary":
      return <BookOpen size={13} strokeWidth={2} aria-hidden="true" />;
    case "secondary":
      return <GraduationCap size={13} strokeWidth={2} aria-hidden="true" />;
    case "special":
      return <HeartHandshake size={13} strokeWidth={2} aria-hidden="true" />;
    case "international":
      return <Globe2 size={13} strokeWidth={2} aria-hidden="true" />;
    default:
      return <School size={13} strokeWidth={2} aria-hidden="true" />;
  }
}

export function SchoolCard({
  school,
  hasUpcomingEvent = false,
}: {
  school: SchoolRecord;
  hasUpcomingEvent?: boolean;
}) {
  const stageTone = getStageTone(school.stageKey);
  const financeTone = getFinanceTone(school.financeType);
  const displayAddress = school.addressZh ?? school.addressEn;
  const comparable = toComparableSchool(school);
  const linkedSchools = Array.from(
    new Set([
      ...(school.profileData?.linked_schools?.through_train ?? []),
      ...(school.profileData?.linked_schools?.direct ?? []),
      ...(school.profileData?.linked_schools?.nominated ?? []),
      ...school.progressionSecondary,
      ...school.progressionPrimary,
    ]),
  );
  const linkKindPrefix = school.profileData?.linked_schools?.through_train?.length
    ? "一條龍："
    : school.profileData?.linked_schools?.direct?.length
      ? "直屬："
      : school.profileData?.linked_schools?.nominated?.length
        ? "聯繫："
        : "升學聯繫：";

  const quickMeta = [
    school.aliases.length > 0 ? `簡稱：${school.aliases[0]}` : null,
    school.gradeSpan ? `收生：${school.gradeSpan}` : null,
    school.schoolNet && school.stageKey === "primary"
      ? `${school.schoolNet} 校網`
      : null,
    school.moi ? school.moi : null,
    school.gender ? (school.gender === "男女" ? "男女校" : `${school.gender}校`) : null,
    school.religion,
    school.session ? `${school.session}制` : null,
    linkedSchools.length > 0 ? `${linkKindPrefix}${linkedSchools[0]}` : null,
  ].filter((item): item is string => Boolean(item));

  return (
    <article className="school-card" data-stage={school.stageKey}>
      <div className="school-card-top">
        <div className="school-card-badges">
          <span className={`school-badge school-badge--${stageTone}`}>
            <StageIcon stageKey={school.stageKey} />
            <span>{school.stageLabel}</span>
          </span>
          {school.gradeSpan ? (
            <span className="school-badge school-badge--soft school-badge--terracotta">
              {school.gradeSpan}
            </span>
          ) : null}
          {school.financeType ? (
            <span
              className={`school-badge school-badge--soft school-badge--${financeTone}`}
            >
              {school.financeType}
            </span>
          ) : null}
          {hasUpcomingEvent ? (
            <span className="school-badge school-badge--event">
              <Calendar size={11} strokeWidth={2.2} aria-hidden="true" />
              <span>近期開放日</span>
            </span>
          ) : null}
        </div>
        <div className="school-card-top-right">
          {school.district ? (
            <span className="school-district-chip">
              <MapPin size={12} strokeWidth={2} aria-hidden="true" />
              <span>{school.district}</span>
            </span>
          ) : null}
          <SaveSchoolButton
            schoolId={school.schoolId}
            schoolName={school.nameZh}
            variant="card"
          />
        </div>
      </div>

      <div className="school-card-heading">
        <h3 className="school-card-title">
          <Link href={`/schools/${school.schoolId}`}>{school.nameZh}</Link>
        </h3>
        {school.nameEn ? (
          <p className="school-card-en" lang="en">
            {school.nameEn}
          </p>
        ) : null}
      </div>

      {quickMeta.length > 0 ? (
        <div className="school-card-tags" aria-label="學校基本特色">
          {quickMeta.slice(0, 5).map((tag) => (
            <span className="school-mini-tag" key={tag}>
              {tag}
            </span>
          ))}
        </div>
      ) : null}

      <div className="school-card-details">
        {displayAddress ? (
          <p className="school-card-info-row">
            <MapPin
              size={15}
              strokeWidth={1.85}
              className="school-card-info-icon"
              aria-hidden="true"
            />
            <span className="school-card-address">{displayAddress}</span>
          </p>
        ) : null}

        {school.phone ? (
          <p className="school-card-info-row">
            <Phone
              size={14}
              strokeWidth={1.85}
              className="school-card-info-icon"
              aria-hidden="true"
            />
            <span className="school-card-phone">
              {formatHkPhone(school.phone)}
            </span>
          </p>
        ) : null}
      </div>

      <div className="school-card-footer">
        <SchoolCompareButton school={comparable} variant="card" />
        <Link
          href={`/schools/${school.schoolId}`}
          className="school-card-cta"
          aria-label={`查看 ${school.nameZh} 學校檔案`}
        >
          <span>查看檔案</span>
          <ArrowRight size={15} strokeWidth={2} aria-hidden="true" />
        </Link>
      </div>
    </article>
  );
}
