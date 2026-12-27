"use client";

import type { MouseEvent } from "react";
import { Heart } from "lucide-react";
import { useMember } from "@/components/member/member-provider";

type SaveSchoolButtonProps = {
  schoolId: string;
  schoolName?: string;
  variant?: "card" | "detail";
};

export function SaveSchoolButton({
  schoolId,
  schoolName,
  variant = "card",
}: SaveSchoolButtonProps) {
  const { isSchoolSaved, toggleSaveSchool } = useMember();
  const saved = isSchoolSaved(schoolId);

  const handleClick = (event: MouseEvent<HTMLButtonElement>) => {
    event.preventDefault();
    event.stopPropagation();
    void toggleSaveSchool(schoolId);
  };

  const ariaLabel = saved
    ? `取消收藏${schoolName ? ` ${schoolName}` : "此學校"}`
    : `收藏${schoolName ? ` ${schoolName}` : "此學校"}`;

  if (variant === "detail") {
    return (
      <button
        type="button"
        onClick={handleClick}
        aria-pressed={saved}
        aria-label={ariaLabel}
        className={
          saved
            ? "save-school-btn save-school-btn--detail is-saved"
            : "save-school-btn save-school-btn--detail"
        }
      >
        <Heart
          size={15}
          strokeWidth={2.1}
          fill={saved ? "currentColor" : "none"}
          aria-hidden="true"
        />
        <span>{saved ? "已收藏" : "收藏學校"}</span>
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={handleClick}
      aria-pressed={saved}
      aria-label={ariaLabel}
      title={saved ? "已收藏（點擊取消）" : "收藏學校"}
      className={
        saved
          ? "save-school-btn save-school-btn--card is-saved"
          : "save-school-btn save-school-btn--card"
      }
    >
      <Heart
        size={15}
        strokeWidth={2.1}
        fill={saved ? "currentColor" : "none"}
        aria-hidden="true"
      />
    </button>
  );
}
