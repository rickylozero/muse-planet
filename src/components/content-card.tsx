"use client";

import { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  ArrowUpRight,
  BookOpenText,
  CalendarDays,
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

export function ContentCard({
  item,
  label,
}: {
  item: ContentCardItem;
  label: string;
}) {
  const isOriginal = isOriginalTriviaItem(item);
  const [modalOpen, setModalOpen] = useState(false);
  const titleId = useId();
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);
  const publishedDate = formatPublishedAt(item.createdAt);

  useEffect(() => {
    if (!modalOpen) return;

    const triggerElement = triggerRef.current;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeButtonRef.current?.focus();

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setModalOpen(false);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleKeyDown);
      triggerElement?.focus();
    };
  }, [modalOpen]);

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
          {isOriginal ? (
            <button
              ref={triggerRef}
              type="button"
              className="content-card-link content-card-link--button"
              onClick={() => setModalOpen(true)}
              aria-haspopup="dialog"
              aria-expanded={modalOpen}
              aria-label={`閱讀全文：${item.title}，來源：${item.sourceName}`}
            >
              閱讀全文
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

      {modalOpen &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            className="content-modal-backdrop"
            role="presentation"
            onClick={(event) => {
              if (event.target === event.currentTarget) {
                setModalOpen(false);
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
                    <Sparkles size={13} strokeWidth={1.9} aria-hidden="true" />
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
                  onClick={() => setModalOpen(false)}
                  aria-label="關閉閱讀視窗"
                >
                  <X size={18} strokeWidth={2} aria-hidden="true" />
                </button>
              </div>

              <h2 id={titleId} className="content-modal-title">
                {item.title}
              </h2>

              <div className="content-modal-body">
                <p>{item.summary}</p>
              </div>

              <div className="content-modal-footer">
                <p className="content-card-source">
                  <Newspaper size={14} strokeWidth={1.9} aria-hidden="true" />
                  <span>資料來源：{item.sourceName}</span>
                </p>
                <button
                  type="button"
                  className="content-modal-dismiss"
                  onClick={() => setModalOpen(false)}
                >
                  關閉視窗
                </button>
              </div>
            </div>
          </div>,
          document.body,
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
