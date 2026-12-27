"use client";

import { useMemo, useState } from "react";
import { RotateCcw, Search, SlidersHorizontal } from "lucide-react";
import { SchoolCard } from "@/components/school-card";
import type { SchoolRecord, SchoolStageKey } from "@/lib/school-constants";

type StageTabItem = {
  key: SchoolStageKey;
  label: string;
  count: number;
};

const FINANCE_GROUPS = [
  { key: "all", label: "全部資助類別" },
  { key: "官立", label: "官立" },
  { key: "資助", label: "資助" },
  { key: "直接資助計劃", label: "直資" },
  { key: "私立", label: "私立" },
  { key: "other", label: "其他（英基／私獨／按位）" },
] as const;

const PAGE_STEP = 24;

export function DistrictSchoolExplorer({
  districtName,
  schools,
  upcomingEventSchoolIds = [],
}: {
  districtName: string;
  schools: SchoolRecord[];
  upcomingEventSchoolIds?: string[];
}) {
  const eventSchoolSet = useMemo(
    () => new Set(upcomingEventSchoolIds),
    [upcomingEventSchoolIds],
  );
  const [stage, setStage] = useState<SchoolStageKey>("all");
  const [finance, setFinance] = useState<string>("all");
  const [keyword, setKeyword] = useState<string>("");
  const [visibleLimit, setVisibleLimit] = useState<number>(PAGE_STEP);

  const stageTabs = useMemo<StageTabItem[]>(() => {
    const counts: Record<SchoolStageKey, number> = {
      all: schools.length,
      secondary: 0,
      primary: 0,
      kindergarten: 0,
      special: 0,
      international: 0,
    };
    for (const s of schools) {
      if (s.stageKey !== "other") {
        counts[s.stageKey] += 1;
      }
    }
    const items: StageTabItem[] = [
      { key: "all", label: "全部", count: counts.all },
      { key: "secondary", label: "中學", count: counts.secondary },
      { key: "primary", label: "小學", count: counts.primary },
      { key: "kindergarten", label: "幼稚園", count: counts.kindergarten },
      { key: "special", label: "特殊學校", count: counts.special },
      { key: "international", label: "國際學校", count: counts.international },
    ];
    return items.filter((item) => item.key === "all" || item.count > 0);
  }, [schools]);

  const availableFinanceOptions = useMemo(() => {
    const set = new Set<string>();
    let hasOther = false;
    for (const s of schools) {
      if (
        s.financeType === "官立" ||
        s.financeType === "資助" ||
        s.financeType === "直接資助計劃" ||
        s.financeType === "私立"
      ) {
        set.add(s.financeType);
      } else if (s.financeType) {
        hasOther = true;
      }
    }
    return FINANCE_GROUPS.filter(
      (g) =>
        g.key === "all" ||
        (g.key === "other" ? hasOther : set.has(g.key)),
    );
  }, [schools]);

  const filtered = useMemo(() => {
    const q = keyword.trim().toLowerCase();
    return schools.filter((s) => {
      if (stage !== "all" && s.stageKey !== stage) return false;

      if (finance !== "all") {
        if (finance === "other") {
          if (
            !s.financeType ||
            s.financeType === "官立" ||
            s.financeType === "資助" ||
            s.financeType === "直接資助計劃" ||
            s.financeType === "私立"
          ) {
            return false;
          }
        } else if (s.financeType !== finance) {
          return false;
        }
      }

      if (q) {
        const haystack = [
          s.nameZh,
          s.nameEn ?? "",
          s.addressZh ?? "",
          s.schoolNet ?? "",
          ...s.aliases,
        ]
          .join(" ")
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }

      return true;
    });
  }, [schools, stage, finance, keyword]);

  const displayed = filtered.slice(0, visibleLimit);
  const hasMore = filtered.length > visibleLimit;
  const hasFilters = stage !== "all" || finance !== "all" || keyword.trim() !== "";

  const resetFilters = () => {
    setStage("all");
    setFinance("all");
    setKeyword("");
    setVisibleLimit(PAGE_STEP);
  };

  return (
    <div className="landing-explorer">
      <div className="landing-filter-panel">
        {/* Stage Tabs */}
        <div
          className="landing-stage-tabs"
          role="tablist"
          aria-label={`${districtName}學校階段分類`}
        >
          {stageTabs.map((tab) => {
            const active = stage === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                role="tab"
                aria-selected={active}
                className={`landing-stage-tab${active ? " is-active" : ""}`}
                onClick={() => {
                  setStage(tab.key);
                  setVisibleLimit(PAGE_STEP);
                }}
              >
                <span>{tab.label}</span>
                <span className="landing-tab-count">{tab.count}</span>
              </button>
            );
          })}
        </div>

        {/* Finance Filter + Quick Search */}
        <div className="landing-subfilter-row">
          <div className="landing-chip-group" aria-label="資助類別篩選">
            <span className="landing-chip-label">
              <SlidersHorizontal size={13} strokeWidth={2} aria-hidden="true" />
              <span>資助類別：</span>
            </span>
            {availableFinanceOptions.map((opt) => {
              const active = finance === opt.key;
              return (
                <button
                  key={opt.key}
                  type="button"
                  className={`landing-filter-chip${active ? " is-active" : ""}`}
                  aria-pressed={active}
                  onClick={() => {
                    setFinance(opt.key);
                    setVisibleLimit(PAGE_STEP);
                  }}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>

          <div className="landing-inline-search">
            <Search size={15} strokeWidth={2} aria-hidden="true" />
            <input
              type="search"
              value={keyword}
              onChange={(e) => {
                setKeyword(e.target.value);
                setVisibleLimit(PAGE_STEP);
              }}
              placeholder={`搜尋${districtName}校名、簡稱或地址…`}
              aria-label={`搜尋${districtName}學校`}
            />
          </div>
        </div>

        <div className="landing-result-bar">
          <p>
            顯示 <strong>{filtered.length.toLocaleString("zh-HK")}</strong> 間
            {districtName}學校
            {hasFilters ? `（區內共 ${schools.length.toLocaleString("zh-HK")} 間）` : ""}
          </p>
          {hasFilters ? (
            <button
              type="button"
              className="landing-reset-btn"
              onClick={resetFilters}
            >
              <RotateCcw size={13} strokeWidth={2} aria-hidden="true" />
              <span>重設篩選</span>
            </button>
          ) : null}
        </div>
      </div>

      {displayed.length > 0 ? (
        <>
          <div className="schools-grid">
            {displayed.map((school) => (
              <SchoolCard
                key={school.schoolId}
                school={school}
                hasUpcomingEvent={eventSchoolSet.has(school.schoolId)}
              />
            ))}
          </div>

          {hasMore ? (
            <div className="landing-load-more-wrap">
              <button
                type="button"
                className="landing-load-more-btn"
                onClick={() => setVisibleLimit((prev) => prev + PAGE_STEP)}
              >
                顯示更多學校（尚餘 {(filtered.length - visibleLimit).toLocaleString("zh-HK")} 間）
              </button>
            </div>
          ) : null}
        </>
      ) : (
        <div className="landing-empty-state">
          <p>暫時沒有符合上述篩選條件的{districtName}學校。</p>
          <button
            type="button"
            className="landing-reset-btn"
            onClick={resetFilters}
          >
            <RotateCcw size={14} strokeWidth={2} aria-hidden="true" />
            <span>顯示全部{districtName}學校</span>
          </button>
        </div>
      )}
    </div>
  );
}
