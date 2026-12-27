import Link from "next/link";
import { CalendarClock, ExternalLink, Info } from "lucide-react";

type SchoolDisclaimerVariant = "school" | "events";

export function SchoolDisclaimer({
  variant = "school",
  lastUpdated,
  officialUrl,
}: {
  variant?: SchoolDisclaimerVariant;
  lastUpdated?: string | null;
  officialUrl?: string | null;
}) {
  const isEvents = variant === "events";

  return (
    <aside
      className={`school-disclaimer school-disclaimer--${variant}`}
      aria-label={isEvents ? "活動時間表免責聲明" : "學校資料來源與免責聲明"}
    >
      <div className="school-disclaimer-icon" aria-hidden="true">
        {isEvents ? (
          <CalendarClock size={18} strokeWidth={2} />
        ) : (
          <Info size={18} strokeWidth={2} />
        )}
      </div>

      <div className="school-disclaimer-body">
        <p className="school-disclaimer-title">
          {isEvents
            ? "開放日及升學日程免責聲明"
            : "資料來源與免責聲明"}
        </p>

        <p className="school-disclaimer-text">
          {isEvents ? (
            <>
              本頁所列之學校開放日、入學簡介會、報名截止及面試日程整理自各校公開資訊，僅供家長參考。
              <strong>
                活動日期、時間、報名截止及面試安排或會隨時變動，出發或報名前請先向學校官網核實，最終以學校官方公佈為準。
              </strong>
            </>
          ) : (
            <>
              本頁學校資訊整理自香港教育局（EDB）及家校會公開學校概覽及各校公開資訊，僅供參考。
              <strong>
                一切最終資料、收費、收生及升學安排概以有關學校及教育局之最新官方公佈為準。
              </strong>
            </>
          )}
        </p>

        <div className="school-disclaimer-meta">
          {lastUpdated ? (
            <span className="school-disclaimer-updated">
              最後同步／更新：{lastUpdated}
            </span>
          ) : null}

          <Link href="/terms" className="school-disclaimer-terms-link">
            詳閱完整使用條款與免責聲明
          </Link>

          {officialUrl ? (
            <a
              href={officialUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="school-disclaimer-official-link"
            >
              <span>前往學校官網核實</span>
              <ExternalLink size={12} strokeWidth={2.1} aria-hidden="true" />
            </a>
          ) : null}
        </div>
      </div>
    </aside>
  );
}
