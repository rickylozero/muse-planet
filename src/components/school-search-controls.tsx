"use client";

import {
  useEffect,
  useRef,
  useState,
  useTransition,
  type FormEvent,
  type KeyboardEvent,
} from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowUpRight,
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
  Sparkles,
  X,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import {
  getSchoolNetAreaLabel,
  getStageTone,
  HK_DISTRICT_GROUPS,
  SCHOOL_FINANCE_TYPES,
  SCHOOL_QUICK_TAG_LABELS,
  SCHOOL_STAGE_OPTIONS,
  type SchoolNetOption,
  type SchoolQuickTagKey,
  type SchoolStageKey,
  type SchoolSuggestionItem,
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
  initialTag: SchoolQuickTagKey;
  availableSchoolNets: SchoolNetOption[];
  hasActiveFilters: boolean;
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
  tag?: SchoolQuickTagKey;
}): string {
  const params = new URLSearchParams();
  const trimmedQ = next.q?.trim();
  const stage = next.category ?? "all";
  if (trimmedQ) params.set("q", trimmedQ);
  if (stage !== "all") params.set("category", stage);
  if (next.district) params.set("district", next.district);
  if (next.finance) params.set("finance", next.finance);
  // School net is strictly coupled to Primary stage.
  if (stage === "primary" && next.schoolNet) {
    params.set("schoolNet", next.schoolNet);
  }
  if (next.tag) params.set("tag", next.tag);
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
  initialTag,
  availableSchoolNets,
  hasActiveFilters,
  totalCount,
  page,
  totalPages,
  stats,
}: SchoolSearchControlsProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [queryText, setQueryText] = useState(initialQuery);
  const [suggestions, setSuggestions] = useState<SchoolSuggestionItem[]>([]);
  const [isLoadingSuggest, setIsLoadingSuggest] = useState(false);
  const [isSuggestOpen, setIsSuggestOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const searchWrapRef = useRef<HTMLDivElement | null>(null);

  const showSchoolNetSelect = initialCategory === "primary";

  useEffect(() => {
    const trimmed = queryText.trim();
    if (!trimmed) {
      return;
    }

    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setIsLoadingSuggest(true);
      try {
        const qs = new URLSearchParams({ q: trimmed });
        if (initialCategory !== "all") {
          qs.set("category", initialCategory);
        }
        const res = await fetch(`/api/v1/schools/suggest?${qs.toString()}`, {
          signal: controller.signal,
        });
        if (!res.ok) return;
        const data = (await res.json()) as {
          suggestions?: SchoolSuggestionItem[];
        };
        setSuggestions(data.suggestions ?? []);
        setActiveIndex(-1);
      } catch {
        // Ignore aborted or failed transient autocomplete requests.
      } finally {
        setIsLoadingSuggest(false);
      }
    }, 180);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [queryText, initialCategory]);

  useEffect(() => {
    const handleOutsideClick = (event: MouseEvent) => {
      if (
        searchWrapRef.current &&
        !searchWrapRef.current.contains(event.target as Node)
      ) {
        setIsSuggestOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutsideClick);
    return () => document.removeEventListener("mousedown", handleOutsideClick);
  }, []);

  const navigateWithFilters = (overrides: {
    q?: string;
    category?: SchoolStageKey;
    district?: string;
    finance?: string;
    schoolNet?: string;
    tag?: SchoolQuickTagKey;
  }) => {
    const nextCategory =
      overrides.category !== undefined ? overrides.category : initialCategory;
    const nextSchoolNet =
      nextCategory === "primary"
        ? overrides.schoolNet !== undefined
          ? overrides.schoolNet
          : initialSchoolNet
        : "";
    const href = buildSchoolsHref({
      q: overrides.q !== undefined ? overrides.q : queryText,
      category: nextCategory,
      district:
        overrides.district !== undefined ? overrides.district : initialDistrict,
      finance:
        overrides.finance !== undefined ? overrides.finance : initialFinance,
      schoolNet: nextSchoolNet,
      tag: overrides.tag !== undefined ? overrides.tag : initialTag,
    });
    setIsSuggestOpen(false);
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
    setSuggestions([]);
    setIsSuggestOpen(false);
    navigateWithFilters({ q: "" });
  };

  const handleResetAll = () => {
    setQueryText("");
    setSuggestions([]);
    setIsSuggestOpen(false);
    startTransition(() => {
      router.push("/schools", { scroll: false });
    });
  };

  const handleInputKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (!isSuggestOpen || suggestions.length === 0) return;

    if (event.key === "ArrowDown") {
      event.preventDefault();
      setActiveIndex((prev) => (prev + 1) % suggestions.length);
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActiveIndex((prev) =>
        prev <= 0 ? suggestions.length - 1 : prev - 1,
      );
    } else if (event.key === "Enter" && activeIndex >= 0) {
      event.preventDefault();
      const target = suggestions[activeIndex];
      if (target) {
        setIsSuggestOpen(false);
        router.push(`/schools/${target.schoolId}`);
      }
    } else if (event.key === "Escape") {
      setIsSuggestOpen(false);
    }
  };

  const activeStageLabel =
    SCHOOL_STAGE_OPTIONS.find((opt) => opt.key === initialCategory)?.label ??
    null;

  const trimmedQuery = queryText.trim();
  const showDropdown =
    isSuggestOpen &&
    trimmedQuery.length > 0 &&
    (isLoadingSuggest || suggestions.length > 0);

  return (
    <section
      className="schools-filter-panel"
      aria-label="搜尋及篩選全港學校"
      data-pending={isPending}
    >
      <form className="schools-search-form" onSubmit={handleSubmit} role="search">
        <label htmlFor="schools-search-input" className="sr-only">
          輸入中英文校名、簡稱、地址、校網編號或學校註冊編號
        </label>
        <div className="schools-search-input-wrap" ref={searchWrapRef}>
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
            onFocus={() => setIsSuggestOpen(true)}
            onChange={(event) => {
              const nextVal = event.target.value;
              setQueryText(nextVal);
              if (!nextVal.trim()) {
                setSuggestions([]);
                setIsSuggestOpen(false);
              } else {
                setIsSuggestOpen(true);
              }
            }}
            onKeyDown={handleInputKeyDown}
            placeholder="輸入校名、簡稱（如：沙呂、呂中、九真、DBS、喇沙）、地址或校網..."
            className="schools-search-input"
            autoComplete="off"
            role="combobox"
            aria-expanded={showDropdown}
            aria-autocomplete="list"
            aria-controls="schools-autocomplete-list"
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

          {showDropdown ? (
            <div
              id="schools-autocomplete-list"
              className="schools-autocomplete"
              role="listbox"
              aria-label="即時學校建議"
            >
              {isLoadingSuggest && suggestions.length === 0 ? (
                <div className="schools-autocomplete-loading">
                  <Loader2
                    size={15}
                    className="schools-spin"
                    aria-hidden="true"
                  />
                  <span>正在比對全港學校與簡稱…</span>
                </div>
              ) : (
                <>
                  {suggestions.map((item, index) => (
                    <Link
                      key={item.schoolId}
                      href={`/schools/${item.schoolId}`}
                      role="option"
                      aria-selected={index === activeIndex}
                      className="schools-autocomplete-item"
                      data-active={index === activeIndex}
                      onClick={() => setIsSuggestOpen(false)}
                    >
                      <div className="schools-autocomplete-main">
                        <div className="schools-autocomplete-title-row">
                          <strong>{item.nameZh}</strong>
                          {item.matchedAlias ? (
                            <span className="schools-alias-pill">
                              簡稱：{item.matchedAlias}
                            </span>
                          ) : null}
                        </div>
                        {item.nameEn ? (
                          <span className="schools-autocomplete-en" lang="en">
                            {item.nameEn}
                          </span>
                        ) : null}
                      </div>

                      <div className="schools-autocomplete-meta">
                        <span
                          className={`school-badge school-badge--${getStageTone(item.stageKey)}`}
                        >
                          {item.stageLabel}
                        </span>
                        {item.gradeSpan ? (
                          <span className="schools-autocomplete-tag">
                            {item.gradeSpan}
                          </span>
                        ) : null}
                        {item.district ? (
                          <span className="schools-autocomplete-tag">
                            {item.district}
                          </span>
                        ) : null}
                        {item.schoolNet && item.stageKey === "primary" ? (
                          <span className="schools-autocomplete-tag">
                            {item.schoolNet} 網
                          </span>
                        ) : null}
                        <ArrowUpRight
                          size={14}
                          className="schools-autocomplete-arrow"
                          aria-hidden="true"
                        />
                      </div>
                    </Link>
                  ))}
                  <button
                    type="button"
                    className="schools-autocomplete-all"
                    onClick={() => navigateWithFilters({ q: queryText })}
                  >
                    <Search size={14} aria-hidden="true" />
                    <span>查看所有與「{trimmedQuery}」相關的搜尋結果</span>
                  </button>
                </>
              )}
            </div>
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
              onClick={() =>
                navigateWithFilters({
                  category: option.key,
                  schoolNet: option.key === "primary" ? initialSchoolNet : "",
                })
              }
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
          <label
            htmlFor="schools-district-select"
            className="schools-select-label"
          >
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

        {showSchoolNetSelect ? (
          <div className="schools-select-group">
            <label
              htmlFor="schools-net-select"
              className="schools-select-label"
            >
              <Hash size={14} strokeWidth={2} aria-hidden="true" />
              <span>小學校網</span>
            </label>
            <select
              id="schools-net-select"
              className="schools-select"
              value={initialSchoolNet}
              onChange={(event) =>
                navigateWithFilters({
                  category: "primary",
                  schoolNet: event.target.value,
                })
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
        ) : null}

        <div className="schools-select-group">
          <label
            htmlFor="schools-finance-select"
            className="schools-select-label"
          >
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
            <option value="">全部</option>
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
            <span>返回數據總覽</span>
          </button>
        ) : null}
      </div>

      {hasActiveFilters ? (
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
                onClick={() =>
                  navigateWithFilters({ category: "all", schoolNet: "" })
                }
              >
                <span>階段：{activeStageLabel}</span>
                <X size={13} strokeWidth={2.2} aria-hidden="true" />
              </button>
            ) : null}
            {initialTag ? (
              <button
                type="button"
                className="schools-active-chip"
                onClick={() => navigateWithFilters({ tag: "" })}
              >
                <Sparkles size={12} aria-hidden="true" />
                <span>特色：{SCHOOL_QUICK_TAG_LABELS[initialTag]}</span>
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
            {showSchoolNetSelect && initialSchoolNet ? (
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
        </div>
      ) : null}
    </section>
  );
}
