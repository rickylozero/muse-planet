"use client";

import { useState, useTransition, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import {
  Baby,
  BookOpen,
  Globe2,
  GraduationCap,
  Hash,
  HeartHandshake,
  Landmark,
  LayoutGrid,
  Loader2,
  MapPin,
  RotateCcw,
  Search,
  SlidersHorizontal,
  X,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import {
  getSchoolNetAreaLabel,
  HK_DISTRICT_GROUPS,
  SCHOOL_FINANCE_TYPES,
  SCHOOL_STAGE_OPTIONS,
  type SchoolNetOption,
  type SchoolStageKey,
} from "@/lib/school-constants";
import type { SchoolDirectoryStats } from "@/lib/schools";

const STAGE_ICONS: Record<SchoolStageKey, LucideIcon> = {
  all: LayoutGrid,
  kindergarten: Baby,
  primary: BookOpen,
  secondary: GraduationCap,
  special: HeartHandshake,
  international: Globe2,
};

type SchoolSearchControlsProps = {
  initialQuery: string;
  initialCategory: SchoolStageKey;
  initialDistrict: string;
  initialFinance: string;
  initialSchoolNet: string;
  availableSchoolNets: SchoolNetOption[];
  totalCount: number;
  page: number;
  totalPages: number;
  stats: SchoolDirectoryStats;
};

function buildSchoolsHref(next: {
  q?: string;
  category?: SchoolStageKey;
  district?: string;
  finance?: string;
  schoolNet?: string;
}): string {
  const params = new URLSearchParams();
  const trimmedQ = next.q?.trim();
  if (trimmedQ) params.set("q", trimmedQ);
  if (next.category && next.category !== "all") {
    params.set("category", next.category);
  }
  if (next.district) params.set("district", next.district);
  if (next.finance) params.set("finance", next.finance);
  if (next.schoolNet) params.set("schoolNet", next.schoolNet);
  const qs = params.toString();
  return qs ? `/schools?${qs}` : "/schools";
}

function getStageStatCount(
  stats: SchoolDirectoryStats,
  key: SchoolStageKey,
): number | null {
  if (stats.unavailable) return null;
  switch (key) {
    case "all":
      return stats.total;
    case "kindergarten":
      return stats.kindergarten;
    case "primary":
      return stats.primary;
    case "secondary":
      return stats.secondary;
    case "special":
      return stats.special;
    case "international":
      return stats.international;
  }
}

export function SchoolSearchControls({
  initialQuery,
  initialCategory,
  initialDistrict,
  initialFinance,
  initialSchoolNet,
  availableSchoolNets,
  totalCount,
  page,
  totalPages,
  stats,
}: SchoolSearchControlsProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [queryText, setQueryText] = useState(initialQuery);

  const navigateWithFilters = (overrides: {
    q?: string;
    category?: SchoolStageKey;
    district?: string;
    finance?: string;
    schoolNet?: string;
  }) => {
    const href = buildSchoolsHref({
      q: overrides.q !== undefined ? overrides.q : queryText,
      category:
        overrides.category !== undefined ? overrides.category : initialCategory,
      district:
        overrides.district !== undefined ? overrides.district : initialDistrict,
      finance:
        overrides.finance !== undefined ? overrides.finance : initialFinance,
      schoolNet:
        overrides.schoolNet !== undefined
          ? overrides.schoolNet
          : initialSchoolNet,
    });
    startTransition(() => {
      router.push(href, { scroll: false });
    });
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    navigateWithFilters({ q: queryText });
  };

  const handleClearQuery = () => {
    setQueryText("");
    navigateWithFilters({ q: "" });
  };

  const handleResetAll = () => {
    setQueryText("");
    startTransition(() => {
      router.push("/schools", { scroll: false });
    });
  };

  const hasActiveFilters = Boolean(
    initialQuery ||
      initialCategory !== "all" ||
      initialDistrict ||
      initialFinance ||
      initialSchoolNet,
  );

  const activeStageLabel =
    SCHOOL_STAGE_OPTIONS.find((opt) => opt.key === initialCategory)?.label ??
    null;

  return (
    <section
      className="schools-filter-panel"
      aria-label="搜尋及篩選全港學校"
      data-pending={isPending}
    >
      <form className="schools-search-form" onSubmit={handleSubmit} role="search">
        <label htmlFor="schools-search-input" className="sr-only">
          輸入中英文校名、地址、校網編號或學校註冊編號
        </label>
        <div className="schools-search-input-wrap">
          <Search
            size={19}
            strokeWidth={2}
            className="schools-search-icon"
            aria-hidden="true"
          />
          <input
            id="schools-search-input"
            type="search"
            name="q"
            value={queryText}
            onChange={(event) => setQueryText(event.target.value)}
            placeholder="輸入中英文校名、地址、校網編號（如 41、34、91）或 EDB 編號..."
            className="schools-search-input"
            autoComplete="off"
          />
          {queryText ? (
            <button
              type="button"
              className="schools-search-clear"
              onClick={handleClearQuery}
              aria-label="清除搜尋關鍵字"
            >
              <X size={16} strokeWidth={2} aria-hidden="true" />
            </button>
          ) : null}
        </div>
        <button
          type="submit"
          className="schools-search-submit"
          disabled={isPending}
        >
          {isPending ? (
            <Loader2
              size={16}
              strokeWidth={2.2}
              className="schools-spin"
              aria-hidden="true"
            />
          ) : (
            <Search size={16} strokeWidth={2.2} aria-hidden="true" />
          )}
          <span>搜尋學校</span>
        </button>
      </form>

      <div
        className="schools-stage-tabs"
        role="tablist"
        aria-label="學校階段快速切換"
      >
        {SCHOOL_STAGE_OPTIONS.map((option) => {
          const Icon = STAGE_ICONS[option.key];
          const active = initialCategory === option.key;
          const count = getStageStatCount(stats, option.key);
          return (
            <button
              key={option.key}
              type="button"
              role="tab"
              aria-selected={active}
              className={`schools-stage-tab schools-stage-tab--${option.tone}`}
              data-active={active}
              onClick={() => navigateWithFilters({ category: option.key })}
            >
              <Icon size={15} strokeWidth={2} aria-hidden="true" />
              <span>{option.shortLabel}</span>
              {count !== null && count > 0 ? (
                <span className="schools-stage-count">
                  {count.toLocaleString("zh-HK")}
                </span>
              ) : null}
            </button>
          );
        })}
      </div>

      <div className="schools-select-row">
        <div className="schools-select-group">
          <label htmlFor="schools-district-select" className="schools-select-label">
            <MapPin size={14} strokeWidth={2} aria-hidden="true" />
            <span>分區篩選</span>
          </label>
          <select
            id="schools-district-select"
            className="schools-select"
            value={initialDistrict}
            onChange={(event) =>
              navigateWithFilters({ district: event.target.value })
            }
          >
            <option value="">全港 18 區</option>
            {HK_DISTRICT_GROUPS.map((group) => (
              <optgroup key={group.region} label={group.region}>
                {group.districts.map((district) => (
                  <option key={district} value={district}>
                    {district}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
        </div>

        <div className="schools-select-group">
          <label htmlFor="schools-net-select" className="schools-select-label">
            <Hash size={14} strokeWidth={2} aria-hidden="true" />
            <span>所屬校網</span>
          </label>
          <select
            id="schools-net-select"
            className="schools-select"
            value={initialSchoolNet}
            onChange={(event) =>
              navigateWithFilters({ schoolNet: event.target.value })
            }
          >
            <option value="">全部小一校網</option>
            {availableSchoolNets.map((item) => (
              <option key={item.net} value={item.net}>
                {item.net} 網 · {item.areaLabel}（{item.count} 間）
              </option>
            ))}
          </select>
        </div>

        <div className="schools-select-group">
          <label htmlFor="schools-finance-select" className="schools-select-label">
            <Landmark size={14} strokeWidth={2} aria-hidden="true" />
            <span>資助類型</span>
          </label>
          <select
            id="schools-finance-select"
            className="schools-select"
            value={initialFinance}
            onChange={(event) =>
              navigateWithFilters({ finance: event.target.value })
            }
          >
            <option value="">全部資助類型</option>
            {SCHOOL_FINANCE_TYPES.map((type) => (
              <option key={type} value={type}>
                {type}
              </option>
            ))}
          </select>
        </div>

        {hasActiveFilters ? (
          <button
            type="button"
            className="schools-reset-button"
            onClick={handleResetAll}
          >
            <RotateCcw size={14} strokeWidth={2} aria-hidden="true" />
            <span>重設全部條件</span>
          </button>
        ) : null}
      </div>

      <div className="schools-status-bar" aria-live="polite">
        <div className="schools-result-summary">
          <SlidersHorizontal size={15} strokeWidth={2} aria-hidden="true" />
          <span>
            共找到 <strong>{totalCount.toLocaleString("zh-HK")}</strong> 間學校
          </span>
          {totalPages > 1 ? (
            <span className="schools-page-indicator">
              第 {page} / {totalPages} 頁
            </span>
          ) : null}
          {isPending ? (
            <span className="schools-loading-pill">
              <Loader2 size={13} className="schools-spin" aria-hidden="true" />
              更新中…
            </span>
          ) : null}
        </div>

        {hasActiveFilters ? (
          <div className="schools-active-chips" aria-label="已套用的篩選條件">
            {initialQuery ? (
              <button
                type="button"
                className="schools-active-chip"
                onClick={handleClearQuery}
              >
                <span>關鍵字：{initialQuery}</span>
                <X size={13} strokeWidth={2.2} aria-hidden="true" />
              </button>
            ) : null}
            {initialCategory !== "all" && activeStageLabel ? (
              <button
                type="button"
                className="schools-active-chip"
                onClick={() => navigateWithFilters({ category: "all" })}
              >
                <span>階段：{activeStageLabel}</span>
                <X size={13} strokeWidth={2.2} aria-hidden="true" />
              </button>
            ) : null}
            {initialDistrict ? (
              <button
                type="button"
                className="schools-active-chip"
                onClick={() => navigateWithFilters({ district: "" })}
              >
                <span>分區：{initialDistrict}</span>
                <X size={13} strokeWidth={2.2} aria-hidden="true" />
              </button>
            ) : null}
            {initialSchoolNet ? (
              <button
                type="button"
                className="schools-active-chip"
                onClick={() => navigateWithFilters({ schoolNet: "" })}
              >
                <span>
                  校網：{initialSchoolNet} 網（
                  {getSchoolNetAreaLabel(initialSchoolNet)}）
                </span>
                <X size={13} strokeWidth={2.2} aria-hidden="true" />
              </button>
            ) : null}
            {initialFinance ? (
              <button
                type="button"
                className="schools-active-chip"
                onClick={() => navigateWithFilters({ finance: "" })}
              >
                <span>資助：{initialFinance}</span>
                <X size={13} strokeWidth={2.2} aria-hidden="true" />
              </button>
            ) : null}
          </div>
        ) : null}
      </div>
    </section>
  );
}
