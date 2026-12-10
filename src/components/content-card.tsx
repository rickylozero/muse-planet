"use client";

import { useEffect, useId, useRef, useState, type RefObject } from "react";
import { createPortal } from "react-dom";
import {
  ArrowUpRight,
  BookOpenText,
  CalendarDays,
  ChevronRight,
  History,
  Newspaper,
  Sparkles,
  X,
} from "lucide-react";
import type { ContentCardItem } from "@/lib/content";

const ORIGINAL_SOURCE_NAME = "沐智星球編輯部";

function isOriginalTriviaItem(item: ContentCardItem): boolean {
  return (
    item.sourceName.trim() === ORIGINAL_SOURCE_NAME ||
    item.title.includes("冷知識")
  );
}

function isInternalSiteUrl(rawUrl: string): boolean {
  try {
    const { hostname } = new URL(rawUrl);
    const normalized = hostname.toLowerCase();
    return (
      normalized === "muse-planet.com" ||
      normalized.endsWith(".muse-planet.com") ||
      normalized === "localhost"
    );
  } catch {
    return false;
  }
}

type ModalContentModel = {
  paragraphs: string[];
  highlights: string[];
  parentTip: string | null;
};

function parseModalContent(rawText: string): ModalContentModel {
  const lines = rawText
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  const paragraphs: string[] = [];
  const highlights: string[] = [];
  const tipLines: string[] = [];
  let inTipSection = false;

  const tipLinePattern = /^(?:💡\s*)?(?:沐智星球)?家長貼士[：:]?\s*(.*)$/;
  const highlightsHeadingPattern = /^(?:📌\s*)?重點整理[：:]?$/;
  const bulletPattern = /^(?:[-•・*▪▸]|\d+[.)、])\s+(.*)$/;

  for (const line of lines) {
    if (highlightsHeadingPattern.test(line)) {
      inTipSection = false;
      continue;
    }

    const tipMatch = tipLinePattern.exec(line);
    if (tipMatch) {
      inTipSection = true;
      const inlineTip = tipMatch[1]?.trim();
      if (inlineTip) {
        tipLines.push(inlineTip);
      }
      continue;
    }

    if (inTipSection) {
      tipLines.push(line);
      continue;
    }

    const bulletMatch = bulletPattern.exec(line);
    if (bulletMatch && bulletMatch[1]?.trim()) {
      highlights.push(bulletMatch[1].trim());
      continue;
    }

    paragraphs.push(line);
  }

  return {
    paragraphs,
    highlights,
    parentTip: tipLines.length > 0 ? tipLines.join("\n") : null,
  };
}

export function ContentReadingModal({
  item,
  label,
  onClose,
  returnFocusRef,
}: {
  item: ContentCardItem;
  label: string;
  onClose: () => void;
  returnFocusRef?: RefObject<HTMLElement | null>;
}) {
  const titleId = useId();
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);
  const isOriginal = isOriginalTriviaItem(item);
  const hasExternalSource =
    item.sourceName.trim() !== ORIGINAL_SOURCE_NAME &&
    !isInternalSiteUrl(item.sourceUrl);
  const publishedDate = formatPublishedAt(item.createdAt);
  const detailText = item.body?.trim() || item.summary;
  const parsedContent = parseModalContent(detailText);

  useEffect(() => {
    const triggerElement = returnFocusRef?.current ?? null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeButtonRef.current?.focus();

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onClose();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleKeyDown);
      triggerElement?.focus();
    };
  }, [onClose, returnFocusRef]);

  if (typeof document === "undefined") return null;

  return createPortal(
    <div
      className="content-modal-backdrop"
      role="presentation"
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
    >
      <div
        className="content-modal-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
      >
        <div className="content-modal-header">
          <div className="content-modal-badges">
            <span className="content-card-label">
              {isOriginal ? (
                <Sparkles size={13} strokeWidth={1.9} aria-hidden="true" />
              ) : (
                <Newspaper size={13} strokeWidth={1.9} aria-hidden="true" />
              )}
              {label}
            </span>
            <time className="content-card-date" dateTime={item.createdAt}>
              <CalendarDays size={13} strokeWidth={1.9} aria-hidden="true" />
              {publishedDate}
            </time>
          </div>
          <button
            ref={closeButtonRef}
            type="button"
            className="content-modal-close"
            onClick={onClose}
            aria-label="關閉閱讀視窗"
          >
            <X size={18} strokeWidth={2} aria-hidden="true" />
          </button>
        </div>

        <h2 id={titleId} className="content-modal-title">
          {item.title}
        </h2>

        <div className="content-modal-body">
          {parsedContent.paragraphs.length > 0 && (
            <div className="content-modal-paragraphs">
              {parsedContent.paragraphs.map((paragraph, index) => (
                <p key={`p-${index}`}>{paragraph}</p>
              ))}
            </div>
          )}

          {parsedContent.highlights.length > 0 && (
            <div className="content-modal-section">
              <p className="content-modal-section-heading">重點整理</p>
              <ul className="content-modal-highlights">
                {parsedContent.highlights.map((point, index) => (
                  <li key={`h-${index}`}>{point}</li>
                ))}
              </ul>
            </div>
          )}

          {parsedContent.parentTip && (
            <div className="content-modal-tip">
              <p className="content-modal-tip-label">💡 沐智星球家長貼士</p>
              <p className="content-modal-tip-text">{parsedContent.parentTip}</p>
            </div>
          )}
        </div>

        <div className="content-modal-footer">
          {hasExternalSource ? (
            <a
              className="content-modal-source-link"
              href={item.sourceUrl}
              target="_blank"
              rel="noopener noreferrer"
            >
              原始報導來源：{item.sourceName} ↗
            </a>
          ) : (
            <p className="content-modal-source-note">
              <Sparkles size={13} strokeWidth={1.9} aria-hidden="true" />
              <span>資料來源：{item.sourceName}</span>
            </p>
          )}
          <button
            type="button"
            className="content-modal-dismiss"
            onClick={onClose}
          >
            關閉視窗
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}

export function ContentCard({
  item,
  label,
  inPageModal = false,
}: {
  item: ContentCardItem;
  label: string;
  inPageModal?: boolean;
}) {
  const isOriginal = isOriginalTriviaItem(item);
  const useModal = inPageModal || isOriginal;

  const [modalOpen, setModalOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const publishedDate = formatPublishedAt(item.createdAt);
  const buttonText = inPageModal ? "閱讀重點" : "閱讀全文";

  return (
    <>
      <article className="content-card">
        <div className="content-card-meta">
          <span className="content-card-label">
            {isOriginal ? (
              <Sparkles size={13} strokeWidth={1.9} aria-hidden="true" />
            ) : (
              <Newspaper size={13} strokeWidth={1.9} aria-hidden="true" />
            )}
            {label}
          </span>
          <time className="content-card-date" dateTime={item.createdAt}>
            <CalendarDays size={13} strokeWidth={1.9} aria-hidden="true" />
            {publishedDate}
          </time>
        </div>
        <h3>{item.title}</h3>
        <p className="content-card-summary">{item.summary}</p>
        <div className="content-card-footer">
          <p className="content-card-source">
            <Newspaper size={14} strokeWidth={1.9} aria-hidden="true" />
            <span>資料來源：{item.sourceName}</span>
          </p>
          {useModal ? (
            <button
              ref={triggerRef}
              type="button"
              className="content-card-link content-card-link--button"
              onClick={() => setModalOpen(true)}
              aria-haspopup="dialog"
              aria-expanded={modalOpen}
              aria-label={`${buttonText}：${item.title}，來源：${item.sourceName}`}
            >
              {buttonText}
              <BookOpenText size={14} strokeWidth={1.8} aria-hidden="true" />
            </button>
          ) : (
            <a
              className="content-card-link"
              href={item.sourceUrl}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={`查看原文：${item.title}，來源：${item.sourceName}`}
            >
              查看原文
              <ArrowUpRight size={15} strokeWidth={1.8} aria-hidden="true" />
            </a>
          )}
        </div>
      </article>

      {modalOpen && (
        <ContentReadingModal
          item={item}
          label={label}
          onClose={() => setModalOpen(false)}
          returnFocusRef={triggerRef}
        />
      )}
    </>
  );
}

export function PastDailyNewsCard({ items }: { items: ContentCardItem[] }) {
  const [selectedItem, setSelectedItem] = useState<ContentCardItem | null>(null);
  const lastTriggerRef = useRef<HTMLButtonElement | null>(null);

  return (
    <>
      <article className="content-card content-card--archive">
        <div className="content-card-meta">
          <span className="content-card-label">
            <History size={13} strokeWidth={1.9} aria-hidden="true" />
            往期快訊精選
          </span>
          <span className="content-card-date">
            <CalendarDays size={13} strokeWidth={1.9} aria-hidden="true" />
            近期回顧
          </span>
        </div>

        <h3>往期快訊精選</h3>

        {items.length > 0 ? (
          <ul className="past-news-list" aria-label="往期快訊精選列表">
            {items.map((item) => (
              <li key={item.id} className="past-news-list-row">
                <button
                  type="button"
                  className="past-news-item-button"
                  aria-haspopup="dialog"
                  onClick={(event) => {
                    lastTriggerRef.current = event.currentTarget;
                    setSelectedItem(item);
                  }}
                >
                  <time className="past-news-item-date" dateTime={item.createdAt}>
                    {formatShortDate(item.createdAt)}
                  </time>
                  <span className="past-news-item-title">{item.title}</span>
                  <ChevronRight
                    size={15}
                    strokeWidth={1.9}
                    className="past-news-item-chevron"
                    aria-hidden="true"
                  />
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="content-card-summary past-news-empty">
            近期暫無更多往期快訊，系統將每日持續整理並收錄已核實的香港親子與教育重點。
          </p>
        )}

        <div className="content-card-footer">
          <p className="content-card-source">
            <BookOpenText size={14} strokeWidth={1.9} aria-hidden="true" />
            <span>點擊標題即可於同頁閱讀完整內容</span>
          </p>
        </div>
      </article>

      {selectedItem && (
        <ContentReadingModal
          item={selectedItem}
          label="往期快訊"
          onClose={() => setSelectedItem(null)}
          returnFocusRef={lastTriggerRef}
        />
      )}
    </>
  );
}

function formatPublishedAt(value: string): string {
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return "發布時間未提供";
  return new Intl.DateTimeFormat("zh-HK", {
    year: "numeric",
    month: "short",
    day: "numeric",
    timeZone: "Asia/Hong_Kong",
  }).format(date);
}

function formatShortDate(value: string): string {
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return "近期";
  return new Intl.DateTimeFormat("zh-HK", {
    month: "numeric",
    day: "numeric",
    timeZone: "Asia/Hong_Kong",
  }).format(date);
}
