import type { Metadata } from "next";
import Link from "next/link";
import {
  BookOpenText,
  ChevronLeft,
  ChevronRight,
  Compass,
  MapPinned,
  RotateCcw,
  School,
  ShieldCheck,
} from "lucide-react";
import { SchoolAnalyticsDashboard } from "@/components/school-analytics-dashboard";
import { SchoolCard } from "@/components/school-card";
import { SchoolSearchControls } from "@/components/school-search-controls";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import {
  ALL_HK_DISTRICTS,
  normalizeStageParam,
  SCHOOL_FINANCE_TYPES,
  type SchoolStageKey,
} from "@/lib/school-constants";
import {
  getSchoolAnalytics,
  normalizeSchoolNetParam,
  searchSchools,
} from "@/lib/schools";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: {
    absolute: "全港學校搜尋大廳｜幼稚園、小學、中學、特殊及國際學校｜沐智星球",
  },
  description:
    "收錄全港 18 區超過 2,300 間幼稚園、小學、中學、特殊學校及國際學校官方檔案，支援中英文校名、小一校網、地址、分區與資助類型即時篩選，附互動數據分析與地圖導航。",
  alternates: { canonical: "/schools" },
  openGraph: {
    title: "全港學校搜尋大廳｜沐智星球親子平台",
    description:
      "一鍵搜尋全港 18 區幼稚園、小學、中學、特殊學校及國際學校，查看互動數據分析、小一校網、地圖與聯絡資料。",
    url: "/schools",
  },
};

type SearchParamsRecord = {
  q?: string | string[];
  category?: string | string[];
  district?: string | string[];
  finance?: string | string[];
  schoolNet?: string | string[];
  net?: string | string[];
  page?: string | string[];
};

function firstParam(value: string | string[] | undefined): string {
  if (Array.isArray(value)) return value[0] ?? "";
  return value ?? "";
}

function buildPageHref(params: {
  q: string;
  category: SchoolStageKey;
  district: string;
  finance: string;
  schoolNet: string;
  page: number;
}): string {
  const qs = new URLSearchParams();
  if (params.q) qs.set("q", params.q);
  if (params.category !== "all") qs.set("category", params.category);
  if (params.district) qs.set("district", params.district);
  if (params.finance) qs.set("finance", params.finance);
  if (params.schoolNet) qs.set("schoolNet", params.schoolNet);
  if (params.page > 1) qs.set("page", String(params.page));
  const query = qs.toString();
  return query ? `/schools?${query}` : "/schools";
}

function getVisiblePages(
  current: number,
  total: number,
): Array<number | "ellipsis"> {
  if (total <= 7) {
    return Array.from({ length: total }, (_, index) => index + 1);
  }

  const pages: Array<number | "ellipsis"> = [1];

  const start = Math.max(2, current - 1);
  const end = Math.min(total - 1, current + 1);

  if (start > 2) {
    pages.push("ellipsis");
  }

  for (let p = start; p <= end; p += 1) {
    pages.push(p);
  }

  if (end < total - 1) {
    pages.push("ellipsis");
  }

  pages.push(total);
  return pages;
}

export default async function SchoolsDirectoryPage({
  searchParams,
}: {
  searchParams: Promise<SearchParamsRecord>;
}) {
  const resolved = await searchParams;
  const q = firstParam(resolved.q).trim();
  const category = normalizeStageParam(firstParam(resolved.category));
  const rawDistrict = firstParam(resolved.district).trim();
  const district = ALL_HK_DISTRICTS.includes(rawDistrict) ? rawDistrict : "";
  const rawFinance = firstParam(resolved.finance).trim();
  const finance = SCHOOL_FINANCE_TYPES.includes(rawFinance) ? rawFinance : "";
  const schoolNet = normalizeSchoolNetParam(
    firstParam(resolved.schoolNet) || firstParam(resolved.net),
  );
  const parsedPage = Number.parseInt(firstParam(resolved.page), 10);
  const requestedPage =
    Number.isFinite(parsedPage) && parsedPage > 0 ? parsedPage : 1;

  const [result, analytics] = await Promise.all([
    searchSchools({
      q,
      category,
      district,
      financeType: finance,
      schoolNet,
      page: requestedPage,
      pageSize: 24,
    }),
    getSchoolAnalytics(),
  ]);

  const currentPage =
    result.totalPages > 0
      ? Math.min(result.page, result.totalPages)
      : result.page;
  const visiblePages = getVisiblePages(currentPage, result.totalPages);

  const hasActiveFilters = Boolean(
    q || category !== "all" || district || finance || schoolNet,
  );
  const showAnalyticsDashboard =
    !hasActiveFilters && currentPage === 1 && !analytics.unavailable;

  const stats = {
    total: analytics.total,
    kindergarten: analytics.kindergarten,
    primary: analytics.primary,
    secondary: analytics.secondary,
    special: analytics.special,
    international: analytics.international,
    unavailable: analytics.unavailable,
  };

  return (
    <div className="site-frame">
      <SiteHeader />

      <main className="schools-page-main">
        <section
          className="page-shell schools-hero"
          aria-labelledby="schools-hero-title"
        >
          <div className="schools-hero-copy">
            <p className="eyebrow">
              <span className="section-heading-icon" aria-hidden="true">
                <School size={14} strokeWidth={2} />
              </span>
              <span>HK SCHOOL DIRECTORY · 全港學校資料庫</span>
            </p>
            <h1 className="schools-hero-title" id="schools-hero-title">
              全港學校搜尋大廳
            </h1>
            <p className="schools-hero-description">
              一站式查閱全港 18 區幼稚園、小學、中學、特殊學校與國際學校檔案，支援小一校網、分區與資助類型即時篩選，助家長從容規劃升學路線。
            </p>
          </div>

          <div className="schools-hero-highlights" aria-label="資料庫特色統計">
            <div className="schools-highlight-pill">
              <span className="schools-highlight-icon" aria-hidden="true">
                <School size={17} strokeWidth={1.9} />
              </span>
              <div>
                <strong>
                  {analytics.total > 0
                    ? `${analytics.total.toLocaleString("zh-HK")} 間`
                    : "全港學校"}
                </strong>
                <span>合併班制後實數</span>
              </div>
            </div>
            <div className="schools-highlight-pill">
              <span
                className="schools-highlight-icon schools-highlight-icon--apricot"
                aria-hidden="true"
              >
                <MapPinned size={17} strokeWidth={1.9} />
              </span>
              <div>
                <strong>
                  {analytics.availableSchoolNets.length > 0
                    ? `${analytics.availableSchoolNets.length} 個校網`
                    : "全港 18 區"}
                </strong>
                <span>全港 18 區與小一校網</span>
              </div>
            </div>
            <div className="schools-highlight-pill">
              <span
                className="schools-highlight-icon schools-highlight-icon--ocean"
                aria-hidden="true"
              >
                <ShieldCheck size={17} strokeWidth={1.9} />
              </span>
              <div>
                <strong>官方資料整理</strong>
                <span>互動地圖與聯絡檔案</span>
              </div>
            </div>
          </div>
        </section>

        <div className="page-shell">
          <SchoolSearchControls
            key={q}
            initialQuery={q}
            initialCategory={category}
            initialDistrict={district}
            initialFinance={finance}
            initialSchoolNet={schoolNet}
            availableSchoolNets={analytics.availableSchoolNets}
            totalCount={result.totalCount}
            page={currentPage}
            totalPages={result.totalPages}
            stats={stats}
          />
        </div>

        {showAnalyticsDashboard ? (
          <div className="page-shell">
            <SchoolAnalyticsDashboard analytics={analytics} />
          </div>
        ) : null}

        <section
          className="page-shell schools-results-section"
          id="schools-results"
          aria-label="學校搜尋結果清單"
        >
          {result.unavailable ? (
            <div className="schools-empty-card" role="alert">
              <span className="schools-empty-icon" aria-hidden="true">
                <BookOpenText size={24} strokeWidth={1.7} />
              </span>
              <h2>學校資料庫暫時未能載入</h2>
              <p>系統連線目前未能回應，請稍後重新整理頁面再試。</p>
            </div>
          ) : result.schools.length === 0 ? (
            <div className="schools-empty-card" role="status">
              <span className="schools-empty-icon" aria-hidden="true">
                <Compass size={24} strokeWidth={1.7} />
              </span>
              <h2>找不到完全符合條件的學校</h2>
              <p>
                建議縮短搜尋關鍵字、輸入校網編號（如 41、34、91），或放寬分區與資助類型篩選。
              </p>
              <Link href="/schools" className="button-primary">
                <RotateCcw size={15} strokeWidth={2} aria-hidden="true" />
                <span>顯示全部學校</span>
              </Link>
            </div>
          ) : (
            <>
              <div className="schools-grid">
                {result.schools.map((school) => (
                  <SchoolCard key={school.schoolId} school={school} />
                ))}
              </div>

              {result.totalPages > 1 ? (
                <nav
                  className="schools-pagination"
                  aria-label="學校清單分頁導覽"
                >
                  {currentPage > 1 ? (
                    <Link
                      href={buildPageHref({
                        q,
                        category,
                        district,
                        finance,
                        schoolNet,
                        page: currentPage - 1,
                      })}
                      className="schools-page-nav"
                    >
                      <ChevronLeft size={16} strokeWidth={2} aria-hidden="true" />
                      <span>上一頁</span>
                    </Link>
                  ) : (
                    <span
                      className="schools-page-nav schools-page-nav--disabled"
                      aria-disabled="true"
                    >
                      <ChevronLeft size={16} strokeWidth={2} aria-hidden="true" />
                      <span>上一頁</span>
                    </span>
                  )}

                  <div className="schools-page-numbers">
                    {visiblePages.map((entry, idx) =>
                      entry === "ellipsis" ? (
                        <span
                          className="schools-page-ellipsis"
                          key={`ellipsis-${idx}`}
                          aria-hidden="true"
                        >
                          …
                        </span>
                      ) : entry === currentPage ? (
                        <span
                          key={entry}
                          className="schools-page-btn"
                          data-active="true"
                          aria-current="page"
                        >
                          {entry}
                        </span>
                      ) : (
                        <Link
                          key={entry}
                          href={buildPageHref({
                            q,
                            category,
                            district,
                            finance,
                            schoolNet,
                            page: entry,
                          })}
                          className="schools-page-btn"
                        >
                          {entry}
                        </Link>
                      ),
                    )}
                  </div>

                  {currentPage < result.totalPages ? (
                    <Link
                      href={buildPageHref({
                        q,
                        category,
                        district,
                        finance,
                        schoolNet,
                        page: currentPage + 1,
                      })}
                      className="schools-page-nav"
                    >
                      <span>下一頁</span>
                      <ChevronRight size={16} strokeWidth={2} aria-hidden="true" />
                    </Link>
                  ) : (
                    <span
                      className="schools-page-nav schools-page-nav--disabled"
                      aria-disabled="true"
                    >
                      <span>下一頁</span>
                      <ChevronRight size={16} strokeWidth={2} aria-hidden="true" />
                    </span>
                  )}
                </nav>
              ) : null}
            </>
          )}
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
