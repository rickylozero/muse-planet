"use client";

import { useMemo, useState } from "react";
import { Link2, RotateCcw, Search } from "lucide-react";
import { SchoolCard } from "@/components/school-card";
import type { SchoolRecord } from "@/lib/school-constants";

type LinkFilterKey = "all" | "any-link" | "through-train" | "direct" | "nominated";

function getSchoolLinkCategory(school: SchoolRecord): {
  hasThroughTrain: boolean;
  hasDirect: boolean;
  hasNominated: boolean;
  hasAny: boolean;
} {
  const hasThroughTrain =
    (school.profileData?.linked_schools?.through_train?.length ?? 0) > 0;
  const hasDirect =
    (school.profileData?.linked_schools?.direct?.length ?? 0) > 0;
  const hasNominated =
    (school.profileData?.linked_schools?.nominated?.length ?? 0) > 0 ||
    (!hasThroughTrain && !hasDirect && school.progressionSecondary.length > 0);
  return {
    hasThroughTrain,
    hasDirect,
    hasNominated,
    hasAny: hasThroughTrain || hasDirect || hasNominated,
  };
}

export function SchoolNetExplorer({
  netCode,
  schools,
  upcomingEventSchoolIds = [],
}: {
  netCode: string;
  schools: SchoolRecord[];
  upcomingEventSchoolIds?: string[];
}) {
  const eventSchoolSet = useMemo(
    () => new Set(upcomingEventSchoolIds),
    [upcomingEventSchoolIds],
  );
  const [finance, setFinance] = useState<string>("all");
  const [religion, setReligion] = useState<string>("all");
  const [gender, setGender] = useState<string>("all");
  const [linkFilter, setLinkFilter] = useState<LinkFilterKey>("all");
  const [keyword, setKeyword] = useState<string>("");

  const religionOptions = useMemo(() => {
    const counts = new Map<string, number>();
    let hasNone = false;
    for (const s of schools) {
      if (s.religion) {
        counts.set(s.religion, (counts.get(s.religion) ?? 0) + 1);
      } else {
        hasNone = true;
      }
    }
    const sorted = Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1])
      .map(([name]) => name);
    return { sorted, hasNone };
  }, [schools]);

  const genderOptions = useMemo(() => {
    const set = new Set<string>();
    for (const s of schools) {
      if (s.gender) set.add(s.gender);
    }
    return ["男女", "男", "女"].filter((g) => set.has(g));
  }, [schools]);

  const linkCounts = useMemo(() => {
    let anyLink = 0;
    let throughTrain = 0;
    let direct = 0;
    let nominated = 0;
    for (const s of schools) {
      const cat = getSchoolLinkCategory(s);
      if (cat.hasAny) anyLink += 1;
      if (cat.hasThroughTrain) throughTrain += 1;
      if (cat.hasDirect) direct += 1;
      if (cat.hasNominated) nominated += 1;
    }
    return { anyLink, throughTrain, direct, nominated };
  }, [schools]);

  const filtered = useMemo(() => {
    const q = keyword.trim().toLowerCase();
    return schools.filter((s) => {
      if (finance !== "all" && s.financeType !== finance) return false;

      if (religion === "__none__") {
        if (s.religion) return false;
      } else if (religion !== "all" && s.religion !== religion) {
        return false;
      }

      if (gender !== "all" && s.gender !== gender) return false;

      if (linkFilter !== "all") {
        const cat = getSchoolLinkCategory(s);
        if (linkFilter === "any-link" && !cat.hasAny) return false;
        if (linkFilter === "through-train" && !cat.hasThroughTrain) return false;
        if (linkFilter === "direct" && !cat.hasDirect) return false;
        if (linkFilter === "nominated" && !cat.hasNominated) return false;
      }

      if (q) {
        const haystack = [
          s.nameZh,
          s.nameEn ?? "",
          s.addressZh ?? "",
          ...s.aliases,
          ...s.progressionSecondary,
        ]
          .join(" ")
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }

      return true;
    });
  }, [schools, finance, religion, gender, linkFilter, keyword]);

  const hasFilters =
    finance !== "all" ||
    religion !== "all" ||
    gender !== "all" ||
    linkFilter !== "all" ||
    keyword.trim() !== "";

  const resetFilters = () => {
    setFinance("all");
    setReligion("all");
    setGender("all");
    setLinkFilter("all");
    setKeyword("");
  };

  return (
    <div className="landing-explorer">
      <div className="landing-filter-panel">
        <div className="landing-net-filters">
          {/* Finance */}
          <div className="landing-chip-group" aria-label="資助類別篩選">
            <span className="landing-chip-label">資助類別：</span>
            {[
              { key: "all", label: "全部" },
              { key: "官立", label: "官立" },
              { key: "資助", label: "資助" },
            ].map((item) => (
              <button
                key={item.key}
                type="button"
                className={`landing-filter-chip${finance === item.key ? " is-active" : ""}`}
                aria-pressed={finance === item.key}
                onClick={() => setFinance(item.key)}
              >
                {item.label}
              </button>
            ))}
          </div>

          {/* Gender */}
          {genderOptions.length > 1 ? (
            <div className="landing-chip-group" aria-label="學生性別篩選">
              <span className="landing-chip-label">學生性別：</span>
              <button
                type="button"
                className={`landing-filter-chip${gender === "all" ? " is-active" : ""}`}
                aria-pressed={gender === "all"}
                onClick={() => setGender("all")}
              >
                全部
              </button>
              {genderOptions.map((g) => (
                <button
                  key={g}
                  type="button"
                  className={`landing-filter-chip${gender === g ? " is-active" : ""}`}
                  aria-pressed={gender === g}
                  onClick={() => setGender(g)}
                >
                  {g === "男女" ? "男女校" : `${g}校`}
                </button>
              ))}
            </div>
          ) : null}

          {/* Religion */}
          {religionOptions.sorted.length > 0 ? (
            <div className="landing-chip-group" aria-label="宗教背景篩選">
              <span className="landing-chip-label">宗教背景：</span>
              <button
                type="button"
                className={`landing-filter-chip${religion === "all" ? " is-active" : ""}`}
                aria-pressed={religion === "all"}
                onClick={() => setReligion("all")}
              >
                全部
              </button>
              {religionOptions.sorted.map((rel) => (
                <button
                  key={rel}
                  type="button"
                  className={`landing-filter-chip${religion === rel ? " is-active" : ""}`}
                  aria-pressed={religion === rel}
                  onClick={() => setReligion(rel)}
                >
                  {rel}
                </button>
              ))}
              {religionOptions.hasNone ? (
                <button
                  type="button"
                  className={`landing-filter-chip${religion === "__none__" ? " is-active" : ""}`}
                  aria-pressed={religion === "__none__"}
                  onClick={() => setReligion("__none__")}
                >
                  無宗教
                </button>
              ) : null}
            </div>
          ) : null}

          {/* Progression Links */}
          {linkCounts.anyLink > 0 ? (
            <div className="landing-chip-group" aria-label="升學聯繫篩選">
              <span className="landing-chip-label">
                <Link2 size={13} strokeWidth={2} aria-hidden="true" />
                <span>升學聯繫：</span>
              </span>
              <button
                type="button"
                className={`landing-filter-chip${linkFilter === "all" ? " is-active" : ""}`}
                aria-pressed={linkFilter === "all"}
                onClick={() => setLinkFilter("all")}
              >
                全部
              </button>
              <button
                type="button"
                className={`landing-filter-chip${linkFilter === "any-link" ? " is-active" : ""}`}
                aria-pressed={linkFilter === "any-link"}
                onClick={() => setLinkFilter("any-link")}
              >
                有升中聯繫 ({linkCounts.anyLink})
              </button>
              {linkCounts.throughTrain > 0 ? (
                <button
                  type="button"
                  className={`landing-filter-chip${linkFilter === "through-train" ? " is-active" : ""}`}
                  aria-pressed={linkFilter === "through-train"}
                  onClick={() => setLinkFilter("through-train")}
                >
                  一條龍 ({linkCounts.throughTrain})
                </button>
              ) : null}
              {linkCounts.direct > 0 ? (
                <button
                  type="button"
                  className={`landing-filter-chip${linkFilter === "direct" ? " is-active" : ""}`}
                  aria-pressed={linkFilter === "direct"}
                  onClick={() => setLinkFilter("direct")}
                >
                  直屬 ({linkCounts.direct})
                </button>
              ) : null}
              {linkCounts.nominated > 0 ? (
                <button
                  type="button"
                  className={`landing-filter-chip${linkFilter === "nominated" ? " is-active" : ""}`}
                  aria-pressed={linkFilter === "nominated"}
                  onClick={() => setLinkFilter("nominated")}
                >
                  聯繫 ({linkCounts.nominated})
                </button>
              ) : null}
            </div>
          ) : null}
        </div>

        <div className="landing-result-bar">
          <p>
            顯示 <strong>{filtered.length}</strong> 間 {netCode} 校網小學
            {hasFilters ? `（網內共 ${schools.length} 間）` : ""}
          </p>

          <div className="landing-result-actions">
            <div className="landing-inline-search">
              <Search size={15} strokeWidth={2} aria-hidden="true" />
              <input
                type="search"
                value={keyword}
                onChange={(e) => setKeyword(e.target.value)}
                placeholder={`搜尋 ${netCode} 網校名、簡稱或聯繫中學…`}
                aria-label={`搜尋 ${netCode} 校網小學`}
              />
            </div>

            {hasFilters ? (
              <button
                type="button"
                className="landing-reset-btn"
                onClick={resetFilters}
              >
                <RotateCcw size={13} strokeWidth={2} aria-hidden="true" />
                <span>重設</span>
              </button>
            ) : null}
          </div>
        </div>
      </div>

      {filtered.length > 0 ? (
        <div className="schools-grid">
          {filtered.map((school) => (
            <SchoolCard
              key={school.schoolId}
              school={school}
              hasUpcomingEvent={eventSchoolSet.has(school.schoolId)}
            />
          ))}
        </div>
      ) : (
        <div className="landing-empty-state">
          <p>暫時沒有符合上述條件的 {netCode} 校網小學。</p>
          <button
            type="button"
            className="landing-reset-btn"
            onClick={resetFilters}
          >
            <RotateCcw size={14} strokeWidth={2} aria-hidden="true" />
            <span>顯示全部 {netCode} 校網小學</span>
          </button>
        </div>
      )}
    </div>
  );
}
