import type { Metadata } from "next";
import Link from "next/link";
import { AlertCircle, ArrowLeft } from "lucide-react";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";

export const metadata: Metadata = {
  title: "使用條款與免責聲明",
  description:
    "沐智星球親子平台 (Muse Planet) 使用條款與免責聲明，涵蓋健康 Tips 非醫療診斷聲明、全港學校資料庫及開放日時間表以官方公佈為準，以及外部新聞版權歸屬。",
  alternates: { canonical: "/terms" },
  openGraph: {
    title: "使用條款與免責聲明｜沐智星球親子平台 (Muse Planet)",
    description:
      "查閱沐智星球親子平台之使用條款、健康資訊免責聲明、全港學校資料庫與開放日時間表官方準則及外部新聞版權聲明。",
    url: "/terms",
    type: "website",
    locale: "zh_HK",
  },
};

export default function TermsPage() {
  return (
    <div className="site-frame">
      <SiteHeader />

      <main className="topic-page-main">
        <article className="page-shell topic-reader legal-reader">
          <Link href="/" className="topic-back-link">
            <ArrowLeft size={15} strokeWidth={1.9} aria-hidden="true" />
            返回沐智星球首頁
          </Link>

          <header className="topic-reader-header">
            <div className="topic-article-meta">
              <span className="topic-article-badge">TERMS &amp; DISCLAIMER</span>
              <span className="topic-article-badge topic-article-badge--soft">
                最後更新：2026 年 12 月
              </span>
            </div>
            <h1 className="topic-reader-title">使用條款與免責聲明</h1>
            <p className="topic-reader-subtitle">
              歡迎使用沐智星球親子平台（Muse Planet，下稱「本平台」）。當閣下瀏覽或使用本網站任何內容及服務，即表示閣下已閱讀、理解並同意遵守以下條款與免責聲明。
            </p>
          </header>

          <section className="topic-reader-highlights" aria-label="重要免責聲明摘要">
            <p className="topic-reader-box-title">三大核心聲明重點</p>
            <ul>
              <li>
                <strong>健康 Tips 僅供一般參考，並非醫療診斷</strong>：不可取代醫生、視光師或合資格專業人士之臨床意見。
              </li>
              <li>
                <strong>學校資料庫、開放日時間表及升學資訊一律以官方公佈為準</strong>：出發或報名前，請務必向香港教育局、考評局及相關學校官網核實最新安排。
              </li>
              <li>
                <strong>外部新聞版權歸原媒體所有</strong>：本平台僅作來源標註與重點導讀，原文版權與責任屬原發布機構。
              </li>
            </ul>
          </section>

          <div className="topic-reader-body">
            <section className="topic-reader-section">
              <h2>一、健康 Tips 與親子育兒資訊免責聲明</h2>
              <p>
                本平台「健康 Tips」專區及所有與兒童視力保健、睡眠作息、身心成長、情緒引導或飲食習慣相關之文章及摘要，<strong>僅供一般教育及日常生活參考之用，絕不構成專業醫療診斷、臨床治療、用藥指引或心理治療建議</strong>。
              </p>
              <p>
                每位孩子的身體狀況與成長發展皆有個別差異。如子女出現任何健康不適、視力異常、持續睡眠障礙或情緒行為困擾，請務必及早諮詢註冊醫生、註冊視光師、臨床心理學家或其他合資格醫療專業人員；切勿因閱讀本平台內容而延誤就醫或自行更改醫囑。
              </p>
            </section>

            <section className="topic-reader-section">
              <h2>二、全港學校資料庫、開放日時間表及升學資訊聲明</h2>
              <p>
                本平台「全港學校搜尋大廳」、18 區及 36 個小一校網專頁、個別學校檔案及「全港學校開放日及簡介會時間表」所載資料（包括創校年份、辦學團體、學費、班級結構、師資、教學語言、升學聯繫、開放日、簡介會、報名截止及面試日期等），均整理自香港教育局（EDB）及家校會公開學校概覽及各校公開資訊，僅供家長參考。
              </p>
              <p>
                惟香港教育政策、學校學費、收生準則、校網劃分、開放日日期、活動時間、報名截止及面試安排均可能隨時修訂或改期。
                <strong>
                  一切最終資料、日程及安排概以香港特別行政區政府教育局（EDB）、香港考試及評核局（HKEAA）及有關學校之最新官方公佈為最終依據
                </strong>
                。家長在出發參觀校園、提交入學申請或作出任何升學決定前，請務必直接向相關學校官方網站核實最新詳情；本平台對任何因依賴本網站整理資訊而引致之延誤或損失概不承擔法律責任。
              </p>
            </section>

            <section className="topic-reader-section">
              <h2>三、外部新聞摘要與知識產權歸屬</h2>
              <p>
                本平台「今日教育快訊」與「焦點資訊」內引用之第三方新聞及公告摘要，均清楚標示資料來源並附設連往原報導或官方網頁的外部連結。<strong>所有外部新聞報道、原文章、圖片、數據及商標之版權與知識產權，均完全歸原發布媒體或相關機構所有</strong>。
              </p>
              <p>
                本平台並不保證外部連結網站的持續可用性或其內容之準確性。如任何版權持有人或機構認為本平台之摘要引用有失實、標註未盡完善或需移除之處，請電郵至{" "}
                <a
                  href="mailto:museplanet.info@gmail.com"
                  className="legal-inline-link"
                >
                  museplanet.info@gmail.com
                </a>
                ，我們核實後會盡快作出修正或下架處理。
              </p>
              <p>
                除上述第三方內容外，本平台標示由「沐智星球編輯部」原創撰寫之專題指南、親子冷知識、品牌插畫及網頁版面設計，其版權均屬沐智星球親子平台所有。歡迎家長作非商業性質之個人閱讀與轉發連結，惟未經書面許可不得擅自批量轉載或作商業用途。
              </p>
            </section>

            <section className="topic-reader-section">
              <h2>四、即時天氣與第三方數據</h2>
              <p>
                本平台頂部顯示之即時天氣資訊係串接香港天文台開放數據（Open Data），實際天氣狀況、停課安排及警告信號請以香港天文台及香港教育局即時發布之最新消息為準。
              </p>
            </section>

            <section className="topic-reader-section">
              <h2>五、服務變更、責任限制與適用法律</h2>
              <p>
                本平台保留隨時修改、暫停或終止網站全部或部分功能及更新本使用條款之權利，而無須另行個別通知。在適用法律允許的最大範圍內，本平台不對因使用或無法使用本網站而引起的任何直接或間接損失承擔責任。
              </p>
              <p>
                本使用條款及免責聲明受香港特別行政區法律管轄並按其詮釋；任何與本條款相關之爭議，均受香港特別行政區法院之專屬司法管轄權管轄。
              </p>
            </section>
          </div>

          <aside className="topic-reader-tip" aria-label="聯絡與勘誤">
            <p className="topic-reader-tip-heading">
              <AlertCircle size={16} strokeWidth={1.8} aria-hidden="true" />
              發現資料需要更新或對條款有疑問？
            </p>
            <p className="topic-reader-tip-text">
              歡迎隨時電郵至{" "}
              <a
                href="mailto:museplanet.info@gmail.com"
                className="legal-inline-link"
              >
                museplanet.info@gmail.com
              </a>{" "}
              或前往{" "}
              <Link href="/about" className="legal-inline-link">
                關於我們
              </Link>{" "}
              頁面與編輯部聯絡。
            </p>
          </aside>
        </article>
      </main>

      <SiteFooter />
    </div>
  );
}
