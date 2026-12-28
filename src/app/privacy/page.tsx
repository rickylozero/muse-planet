import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, ShieldCheck } from "lucide-react";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";

export const metadata: Metadata = {
  title: "私隱政策",
  description:
    "沐智星球 Muse Planet 依據香港《個人資料（私隱）條例》（第 486 章）及 Google API 服務使用者資料政策制定之私隱政策，說明資料收集、使用、保存與刪除權利。",
  alternates: { canonical: "/privacy" },
  openGraph: {
    title: "私隱政策｜沐智星球 Muse Planet",
    description:
      "沐智星球 Muse Planet 承諾遵守香港《個人資料（私隱）條例》（第 486 章）及 Google API 服務使用者資料政策，保障用戶私隱與個人資料安全。",
    url: "/privacy",
    type: "website",
    locale: "zh_HK",
  },
};

export default function PrivacyPage() {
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
              <span className="topic-article-badge">PRIVACY POLICY</span>
              <span className="topic-article-badge topic-article-badge--soft">
                最後更新：2026 年 12 月
              </span>
            </div>
            <h1 className="topic-reader-title">私隱政策</h1>
            <p className="topic-reader-subtitle">
              沐智星球 Muse Planet（下稱「本平台」或「本應用程式」）重視並尊重每位訪客與會員的個人私隱，並承諾嚴格遵守香港特別行政區《個人資料（私隱）條例》（香港法例第 486 章，下稱「該條例」）及 Google API 服務使用者資料政策之規定。
            </p>
          </header>

          <div className="topic-reader-body">
            <section className="topic-reader-section">
              <h2>一、個人資料的收集原則與 Google 登入收集範圍</h2>
              <p>
                一般公眾訪客瀏覽本平台的公開教育快訊、焦點資訊、全港學校資料庫、開放日時間表及成長主題指南時，<strong>無須註冊帳戶，亦無須提供任何個人識別資料</strong>。
              </p>
              <p>本平台僅會在以下必要情況下收集或處理有限資料：</p>
              <ul className="legal-list">
                <li>
                  <strong>Google 帳號一鍵登入（Google OAuth）</strong>：當閣下選擇透過 Google 帳號登入沐智星球 Muse Planet 時，本平台<strong>僅收集閣下的姓名、電郵地址及頭像</strong>（即 Google 基本個人檔案 <code>email</code> 與 <code>profile</code> 權限），<strong>絕不會讀取、存取或儲存閣下其他 Google 服務（例如 Gmail、Google 雲端硬碟、通訊錄或日曆）之任何資料</strong>。
                </li>
                <li>
                  <strong>電郵及密碼登入與會員主動填寫之設定</strong>：如選擇以電郵及密碼註冊或登入，本平台會透過安全加密驗證服務處理您的電郵地址與密碼（密碼以單向雜湊加密保存，平台無法讀取明文）；登入後，系統會儲存閣下主動新增的心儀學校收藏、私人升學備忘錄、自訂默書清單、錯題重溫記錄及選填之目標校網設定。
                </li>
                <li>
                  <strong>主動電郵聯絡</strong>：當閣下透過電郵聯絡我們（例如查詢內容、提交勘誤或提出意見）時，我們會收到閣下的電郵地址及閣下於信件中自願提供的內容。
                </li>
                <li>
                  <strong>伺服器技術記錄</strong>：當閣下訪問本網站時，網頁託管伺服器（如 Vercel）可能會自動記錄一般技術連線資訊（例如 IP 位址、瀏覽器類型、訪問時間及所瀏覽頁面），僅供系統安全防護、異常排查及維持服務穩定之用。
                </li>
              </ul>
            </section>

            <section className="topic-reader-section">
              <h2>二、資料的使用目的與絕不分享承諾</h2>
              <p>本平台透過 Google 登入及其他途徑所收集之資料，<strong>僅用於</strong>以下直接相關之用途：</p>
              <ul className="legal-list">
                <li>建立及管理閣下的沐智星球 Muse Planet 會員帳號；</li>
                <li>跨裝置同步閣下的心儀學校收藏夾、私人升學備忘錄、專屬開放日日程及互動學習工具進度；</li>
                <li>回覆閣下的查詢、意見反饋、版權聯絡或資料更正／刪除要求；</li>
                <li>維護網站運作安全、防止濫用及履行適用香港法例之法定要求。</li>
              </ul>
              <p>
                本平台<strong>絕不會</strong>向任何第三方出售、出租、交換或分享閣下的個人資料，亦不會將透過 Google 登入取得之資料用於廣告投放、跨站追蹤或直接促銷（Direct Marketing）。
              </p>
            </section>

            <section className="topic-reader-section">
              <h2>三、Google API 服務使用者資料政策合規聲明</h2>
              <p>
                <strong>
                  本應用程式（沐智星球 Muse Planet）對從 Google API 接收的資訊之使用與轉移至任何其他應用程式，將嚴格遵守《
                  <a
                    href="https://developers.google.com/terms/api-services-user-data-policy"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="legal-inline-link"
                  >
                    Google API 服務使用者資料政策
                  </a>
                  》（Google API Services User Data Policy），包含其中的限制使用要求（Limited Use requirements）。
                </strong>
              </p>
              <p>
                Muse Planet&apos;s use and transfer to any other app of information received from Google APIs will adhere to the{" "}
                <a
                  href="https://developers.google.com/terms/api-services-user-data-policy"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="legal-inline-link"
                >
                  Google API Services User Data Policy
                </a>
                , including the Limited Use requirements.
              </p>
            </section>

            <section className="topic-reader-section">
              <h2>四、Cookie 及第三方網站連結</h2>
              <p>
                本平台對一般公開訪客不植入侵入式跨站廣告追蹤 Cookie；必要的功能性 Cookie 僅用於維持會員登入狀態（Supabase 認證工作階段）及管理員認證安全。
              </p>
              <p>
                本平台的「今日教育快訊」與「焦點資訊」會提供連往第三方新聞媒體、香港教育局、香港天文台或其他外部機構網站的連結。該等外部網站各自受其獨立的私隱政策及條款約束，本平台無法控制亦不會對第三方網站的私隱處理方式承擔責任。建議閣下於離開本平台後細閱相關網站的私隱聲明。
              </p>
            </section>

            <section className="topic-reader-section">
              <h2>五、資料保安、保存期間與帳號刪除方式</h2>
              <p>
                我們採取合理的技術與行政保安措施（包括全程 HTTPS 加密傳輸、資料庫列級安全權限控管 RLS 及伺服器端資料隔離），以防止個人資料在未經授權或意外的情況下被查閱、處理、刪除、喪失或使用。
              </p>
              <p>
                會員帳號及相關資料（包括姓名、電郵、頭像、學校收藏、私人備忘錄及學習記錄）僅會在閣下維持會員帳號期間保存。<strong>如閣下希望刪除帳號及所有個人資料，可隨時發送電郵至{" "}
                <a
                  href="mailto:museplanet.info@gmail.com"
                  className="legal-inline-link"
                >
                  museplanet.info@gmail.com
                </a>{" "}
                提出申請</strong>；我們會在核實身分後盡快永久刪除閣下的帳號及所有相關個人資料，不作保留。
              </p>
            </section>

            <section className="topic-reader-section">
              <h2>六、查閱及改正個人資料的權利</h2>
              <p>
                根據香港《個人資料（私隱）條例》（第 486 章），閣下有權查詢本平台是否持有閣下的個人資料、要求索取該等資料的副本，以及要求改正或刪除任何個人資料。
              </p>
              <p>
                如需行使上述權利或對本私隱政策有任何疑問，請以電郵聯絡我們：{" "}
                <a
                  href="mailto:museplanet.info@gmail.com"
                  className="legal-inline-link"
                >
                  museplanet.info@gmail.com
                </a>
                。我們會在核實身分後按該條例規定之時限內跟進處理。
              </p>
            </section>

            <section className="topic-reader-section">
              <h2>七、私隱政策之更新</h2>
              <p>
                本平台可能因應法例更新或服務調整而修訂本私隱政策。任何修訂將於本頁面公布並即時生效，建議閣下定期查閱。
              </p>
            </section>
          </div>

          <aside className="topic-reader-tip" aria-label="相關頁面">
            <p className="topic-reader-tip-heading">
              <ShieldCheck size={16} strokeWidth={1.8} aria-hidden="true" />
              透明與安心的親子資訊環境
            </p>
            <p className="topic-reader-tip-text">
              如需進一步了解平台運作或內容責任界線，歡迎同時查閱{" "}
              <Link href="/terms" className="legal-inline-link">
                使用條款與免責聲明
              </Link>{" "}
              或{" "}
              <Link href="/about" className="legal-inline-link">
                關於我們與聯絡方式
              </Link>
              。
            </p>
          </aside>
        </article>
      </main>

      <SiteFooter />
    </div>
  );
}
