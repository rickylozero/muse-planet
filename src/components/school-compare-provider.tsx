"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  Scale,
  Trash2,
  X,
} from "lucide-react";
import {
  getSchoolNetAreaLabel,
  getStageTone,
  type ComparableSchoolItem,
} from "@/lib/school-constants";

const STORAGE_KEY = "muse_planet_compare_schools_v1";
const STORE_EVENT = "muse-planet-compare-updated";
export const MAX_COMPARE_SCHOOLS = 3;

const EMPTY_LIST: ComparableSchoolItem[] = [];
let cachedRaw: string | null = null;
let cachedList: ComparableSchoolItem[] = EMPTY_LIST;

function readCompareStore(): ComparableSchoolItem[] {
  if (typeof window === "undefined") return EMPTY_LIST;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw === cachedRaw) return cachedList;
    cachedRaw = raw;
    if (!raw) {
      cachedList = EMPTY_LIST;
      return cachedList;
    }
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      cachedList = EMPTY_LIST;
      return cachedList;
    }
    cachedList = parsed
      .filter(
        (item): item is ComparableSchoolItem =>
          item !== null &&
          typeof item === "object" &&
          typeof item.schoolId === "string" &&
          typeof item.nameZh === "string",
      )
      .slice(0, MAX_COMPARE_SCHOOLS);
    return cachedList;
  } catch {
    cachedList = EMPTY_LIST;
    return cachedList;
  }
}

function writeCompareStore(next: ComparableSchoolItem[]) {
  if (typeof window === "undefined") return;
  try {
    const serialized = JSON.stringify(next.slice(0, MAX_COMPARE_SCHOOLS));
    window.localStorage.setItem(STORAGE_KEY, serialized);
    cachedRaw = serialized;
    cachedList = next.slice(0, MAX_COMPARE_SCHOOLS);
    window.dispatchEvent(new Event(STORE_EVENT));
  } catch {
    // Ignore storage quota / private mode failures.
  }
}

function subscribeCompareStore(callback: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  const handler = () => callback();
  window.addEventListener(STORE_EVENT, handler);
  window.addEventListener("storage", handler);
  return () => {
    window.removeEventListener(STORE_EVENT, handler);
    window.removeEventListener("storage", handler);
  };
}

type SchoolCompareContextValue = {
  items: ComparableSchoolItem[];
  isSelected: (schoolId: string) => boolean;
  toggleSchool: (item: ComparableSchoolItem) => "added" | "removed" | "full";
  removeSchool: (schoolId: string) => void;
  clearAll: () => void;
  openModal: () => void;
  closeModal: () => void;
};

const SchoolCompareContext = createContext<SchoolCompareContextValue | null>(
  null,
);

export function useSchoolCompare() {
  const ctx = useContext(SchoolCompareContext);
  if (!ctx) {
    throw new Error(
      "useSchoolCompare must be used inside SchoolCompareProvider.",
    );
  }
  return ctx;
}

export function SchoolCompareProvider({ children }: { children: ReactNode }) {
  const items = useSyncExternalStore(
    subscribeCompareStore,
    readCompareStore,
    () => EMPTY_LIST,
  );
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [limitNotice, setLimitNotice] = useState(false);

  const isSelected = useCallback(
    (schoolId: string) => items.some((item) => item.schoolId === schoolId),
    [items],
  );

  const toggleSchool = useCallback(
    (item: ComparableSchoolItem): "added" | "removed" | "full" => {
      const current = readCompareStore();
      if (current.some((existing) => existing.schoolId === item.schoolId)) {
        const next = current.filter(
          (existing) => existing.schoolId !== item.schoolId,
        );
        writeCompareStore(next);
        if (next.length === 0) setIsModalOpen(false);
        return "removed";
      }
      if (current.length >= MAX_COMPARE_SCHOOLS) {
        setLimitNotice(true);
        window.setTimeout(() => setLimitNotice(false), 2600);
        return "full";
      }
      writeCompareStore([...current, item]);
      return "added";
    },
    [],
  );

  const removeSchool = useCallback((schoolId: string) => {
    const next = readCompareStore().filter(
      (item) => item.schoolId !== schoolId,
    );
    writeCompareStore(next);
    if (next.length === 0) setIsModalOpen(false);
  }, []);

  const clearAll = useCallback(() => {
    writeCompareStore([]);
    setIsModalOpen(false);
  }, []);

  useEffect(() => {
    if (!isModalOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setIsModalOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [isModalOpen]);

  return (
    <SchoolCompareContext.Provider
      value={{
        items,
        isSelected,
        toggleSchool,
        removeSchool,
        clearAll,
        openModal: () => setIsModalOpen(true),
        closeModal: () => setIsModalOpen(false),
      }}
    >
      {children}

      {items.length > 0 ? (
        <aside
          className="compare-dock"
          aria-label="已選擇的比較學校列"
        >
          <div className="compare-dock-inner">
            <div className="compare-dock-left">
              <span className="compare-dock-badge">
                <Scale size={15} strokeWidth={2.1} aria-hidden="true" />
                <span>
                  學校比較 ({items.length}/{MAX_COMPARE_SCHOOLS})
                </span>
              </span>

              <div className="compare-dock-chips">
                {items.map((school) => (
                  <span key={school.schoolId} className="compare-dock-chip">
                    <Link href={`/schools/${school.schoolId}`}>
                      {school.nameZh}
                    </Link>
                    <button
                      type="button"
                      onClick={() => removeSchool(school.schoolId)}
                      aria-label={`從比較清單移除 ${school.nameZh}`}
                    >
                      <X size={13} strokeWidth={2.2} aria-hidden="true" />
                    </button>
                  </span>
                ))}
              </div>
            </div>

            <div className="compare-dock-actions">
              {limitNotice ? (
                <span className="compare-dock-notice" role="status">
                  最多同時比較 {MAX_COMPARE_SCHOOLS} 間學校
                </span>
              ) : null}
              <button
                type="button"
                className="compare-dock-clear"
                onClick={clearAll}
              >
                <Trash2 size={14} strokeWidth={2} aria-hidden="true" />
                <span>清空</span>
              </button>
              <button
                type="button"
                className="compare-dock-cta"
                onClick={() => setIsModalOpen(true)}
              >
                <Scale size={15} strokeWidth={2} aria-hidden="true" />
                <span>展開並排比較</span>
              </button>
            </div>
          </div>
        </aside>
      ) : null}

      {isModalOpen && items.length > 0 ? (
        <div
          className="compare-modal-backdrop"
          role="presentation"
          onClick={(event) => {
            if (event.target === event.currentTarget) {
              setIsModalOpen(false);
            }
          }}
        >
          <div
            className="compare-modal-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="compare-modal-title"
          >
            <div className="compare-modal-header">
              <div className="compare-modal-heading">
                <span className="compare-modal-icon" aria-hidden="true">
                  <Scale size={19} strokeWidth={2} />
                </span>
                <div>
                  <p className="school-section-kicker">
                    SIDE-BY-SIDE SCHOOL COMPARISON
                  </p>
                  <h2 id="compare-modal-title">
                    全港學校並排比較（{items.length} 間）
                  </h2>
                </div>
              </div>

              <div className="compare-modal-header-actions">
                <button
                  type="button"
                  className="compare-dock-clear"
                  onClick={clearAll}
                >
                  <Trash2 size={14} strokeWidth={2} aria-hidden="true" />
                  <span>清空清單</span>
                </button>
                <button
                  type="button"
                  className="compare-modal-close"
                  onClick={() => setIsModalOpen(false)}
                  aria-label="關閉比較視窗"
                >
                  <X size={19} strokeWidth={2} aria-hidden="true" />
                </button>
              </div>
            </div>

            <div className="compare-table-scroll">
              <table className="compare-table">
                <thead>
                  <tr>
                    <th scope="col" className="compare-row-label">
                      比較項目
                    </th>
                    {items.map((school) => (
                      <th key={school.schoolId} scope="col" className="compare-col-head">
                        <div className="compare-col-head-top">
                          <span
                            className={`school-badge school-badge--${getStageTone(school.stageKey)}`}
                          >
                            {school.stageLabel}
                          </span>
                          <button
                            type="button"
                            className="compare-col-remove"
                            onClick={() => removeSchool(school.schoolId)}
                            aria-label={`移除 ${school.nameZh}`}
                          >
                            <X size={14} strokeWidth={2.1} aria-hidden="true" />
                          </button>
                        </div>
                        <Link
                          href={`/schools/${school.schoolId}`}
                          className="compare-col-name"
                          onClick={() => setIsModalOpen(false)}
                        >
                          {school.nameZh}
                        </Link>
                        {school.nameEn ? (
                          <span className="compare-col-en" lang="en">
                            {school.nameEn}
                          </span>
                        ) : null}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <th scope="row">所屬分區／校網</th>
                    {items.map((school) => (
                      <td key={school.schoolId}>
                        <strong>{school.district ?? "—"}</strong>
                        {school.schoolNet && school.stageKey === "primary" ? (
                          <span className="compare-cell-sub">
                            {school.schoolNet} 校網（
                            {getSchoolNetAreaLabel(school.schoolNet)}）
                          </span>
                        ) : null}
                      </td>
                    ))}
                  </tr>

                  <tr>
                    <th scope="row">資助類型</th>
                    {items.map((school) => (
                      <td key={school.schoolId}>
                        {school.financeType ?? "—"}
                        {school.gradeSpan ? (
                          <span className="compare-cell-sub">
                            收生範圍：{school.gradeSpan}
                          </span>
                        ) : null}
                      </td>
                    ))}
                  </tr>

                  <tr>
                    <th scope="row">教學語言</th>
                    {items.map((school) => (
                      <td key={school.schoolId}>{school.moi ?? "—"}</td>
                    ))}
                  </tr>

                  <tr>
                    <th scope="row">學費參考</th>
                    {items.map((school) => (
                      <td key={school.schoolId}>
                        {school.tuitionFee ??
                          (school.financeType === "官立" ||
                          school.financeType === "資助"
                            ? "官津免費教育"
                            : "—")}
                      </td>
                    ))}
                  </tr>

                  <tr>
                    <th scope="row">升學聯繫</th>
                    {items.map((school) => (
                      <td key={school.schoolId}>
                        {school.linkedSchools.length > 0 ? (
                          <div className="compare-cell-tags">
                            {school.linkedSchools.map((linked) => (
                              <span
                                key={linked}
                                className="school-mini-tag"
                              >
                                {linked}
                              </span>
                            ))}
                          </div>
                        ) : (
                          "—"
                        )}
                      </td>
                    ))}
                  </tr>

                  <tr>
                    <th scope="row">宗教背景</th>
                    {items.map((school) => (
                      <td key={school.schoolId}>{school.religion ?? "無／不適用"}</td>
                    ))}
                  </tr>

                  <tr>
                    <th scope="row">學生性別／時段</th>
                    {items.map((school) => (
                      <td key={school.schoolId}>
                        {[
                          school.gender
                            ? school.gender === "男女"
                              ? "男女校"
                              : `${school.gender}校`
                            : null,
                          school.session,
                        ]
                          .filter(Boolean)
                          .join(" · ") || "—"}
                      </td>
                    ))}
                  </tr>

                  <tr>
                    <th scope="row">創校年份／辦學團體</th>
                    {items.map((school) => (
                      <td key={school.schoolId}>
                        {school.foundedYear ? `${school.foundedYear} 年` : "—"}
                        {school.sponsoringBody ? (
                          <span className="compare-cell-sub">
                            {school.sponsoringBody}
                          </span>
                        ) : null}
                      </td>
                    ))}
                  </tr>

                  <tr>
                    <th scope="row">學校地址</th>
                    {items.map((school) => (
                      <td key={school.schoolId} className="compare-cell-addr">
                        {school.addressZh ?? "—"}
                      </td>
                    ))}
                  </tr>

                  <tr>
                    <th scope="row">詳細檔案</th>
                    {items.map((school) => (
                      <td key={school.schoolId}>
                        <Link
                          href={`/schools/${school.schoolId}`}
                          className="school-tile-action"
                          onClick={() => setIsModalOpen(false)}
                        >
                          <span>查看專頁</span>
                          <ArrowUpRight size={14} strokeWidth={2} aria-hidden="true" />
                        </Link>
                      </td>
                    ))}
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>
      ) : null}
    </SchoolCompareContext.Provider>
  );
}
