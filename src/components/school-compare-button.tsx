"use client";

import { useState } from "react";
import { Check, Scale } from "lucide-react";
import type { ComparableSchoolItem } from "@/lib/school-constants";
import {
  MAX_COMPARE_SCHOOLS,
  useSchoolCompare,
} from "@/components/school-compare-provider";

export function SchoolCompareButton({
  school,
  variant = "card",
}: {
  school: ComparableSchoolItem;
  variant?: "card" | "hero";
}) {
  const { isSelected, toggleSchool } = useSchoolCompare();
  const [fullHint, setFullHint] = useState(false);
  const selected = isSelected(school.schoolId);

  const handleClick = () => {
    const outcome = toggleSchool(school);
    if (outcome === "full") {
      setFullHint(true);
      window.setTimeout(() => setFullHint(false), 2000);
    }
  };

  return (
    <button
      type="button"
      className={
        variant === "hero"
          ? "school-compare-hero-btn"
          : "school-compare-card-btn"
      }
      data-selected={selected}
      onClick={handleClick}
      aria-pressed={selected}
      title={
        selected
          ? `從比較清單移除 ${school.nameZh}`
          : `將 ${school.nameZh} 加入比較（最多 ${MAX_COMPARE_SCHOOLS} 間）`
      }
    >
      {selected ? (
        <>
          <Check size={14} strokeWidth={2.3} aria-hidden="true" />
          <span>已加入比較</span>
        </>
      ) : fullHint ? (
        <span>已滿 {MAX_COMPARE_SCHOOLS} 間</span>
      ) : (
        <>
          <Scale size={14} strokeWidth={2} aria-hidden="true" />
          <span>加入比較</span>
        </>
      )}
    </button>
  );
}
