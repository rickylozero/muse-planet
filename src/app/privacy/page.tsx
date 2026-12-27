import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, ShieldCheck } from "lucide-react";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";

export const metadata: Metadata = {
  title: "私隱政策",
  description:
    "沐智星球親子平台 (Muse Planet) 依據香港《個人資料（私隱）條例》（第 486 章）制定之私隱政策，說明資料收集、使用、保安及查閱改正權利。",
  alternates: { canonical: "/privacy" },
  openGraph: {
    title: "私隱政策｜沐智星球親子平台 (Muse Planet)",
    description:
      "沐智星球親子平台承諾遵守香港《個人資料（私隱）條例》（第 486 章），保障用戶私隱與個人資料安全。",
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
              沐智星球親子平台（Muse Planet，下稱「本平台」）重視並尊重每位訪客的個人私隱，並承諾嚴格遵守香港特別行政區《個人資料（私隱）條例》（香港法例第 486 章，下稱「該條例」）及相關保障資料原則的規定。
            </p>
          </header>

          <div className="topic-reader-body">
            <section className="topic-reader-section">
              <h2>一、個人資料的收集原則</h2>
              <p>
                一般公眾訪客瀏覽本平台的公開教育快訊、焦點資訊、天氣預報及成長主題指南時，<strong>無須註冊帳戶，亦無須提供任何個人識別資料</strong>。
              </p>
              <p>本平台僅會在以下必要情況下收集或處理有限資料：</p>
              <ul className="legal-list">
                <li>
                  <strong>會員登入與個人化設定（Google 登入／電郵免密碼登入）</strong>：當閣下選擇註冊或登入沐智星球會員時，如透過 <strong>Google 帳號一鍵登入</strong>，本平台<strong>僅收集閣下的姓名、電郵地址及頭像</strong>作會員帳號管理、心儀學校收藏、私人備忘錄及個人化設定（如子女階段與目標校網）之用，<strong>絕不會讀取或存取閣下其他 Google 服務（例如 Gmail、雲端硬碟或日曆）之任何資料</strong>。如透過電郵免密碼連結（Magic Link）登入，則僅使用閣下提供的電郵地址進行身份驗證。
                </li>
                <li>
                  <strong>主動電郵聯絡</strong>：當閣下透過電郵聯絡我們（例如查詢內容、提交勘誤或提出意見）時，我們會收到閣下的電郵地址及閣下於信件中自願提供的內容。
                </li>
                <li>
                  <strong>伺服器技術記錄</strong>：當閣下訪問本網站時，網頁託管伺服器（如 Vercel）可能會自動記錄一般技術連線資訊（例如 IP 位址、瀏覽器類型、訪問時間及所瀏覽頁面），僅供系統安全防護、異常排查及維持服務穩定之用。
                </li>
                <li>
                  <strong>管理員後台登入</strong>：僅限經授權的平台管理員登入內容管理系統時，系統會透過受保護的認證機制驗證管理員電郵及維持登入狀態。
                </li>
              </ul>
            </section>

            <section className="topic-reader-section">
              <h2>二、資料的使用目的</h2>
              <p>本平台所收集之資料只會用於與收集當時直接相關的合法目的，包括：</p>
              <ul className="legal-list">
                <li>提供會員帳號管理、跨裝置同步心儀學校收藏夾、私人升學備忘錄、專屬開放日日程及目標校網個人化設定；</li>
                <li>回覆閣下的查詢、意見反饋、版權聯絡或資料更正要求；</li>
                <li>維護網站運作安全、防止濫用及改善整體瀏覽體驗；</li>
                <li>履行適用香港法例或監管機構之法定要求。</li>
              </ul>
              <p>
                本平台<strong>不會</strong>向第三方出售、出租或交換閣下的個人資料，亦不會在未經閣下明確同意下將閣下的聯絡資料用於直接促銷（Direct Marketing）。
              </p>
            </section>

            <section className="topic-reader-section">
              <h2>三、Cookie 及第三方網站連結</h2>
              <p>
                本平台對一般公開訪客不植入侵入式跨站廣告追蹤 Cookie；必要的功能性 Cookie 僅用於維持會員登入狀態（Supabase 認證工作階段）及管理員認證安全。
              </p>
              <p>
                本平台的「今日教育快訊」與「焦點資訊」會提供連往第三方新聞媒體、香港教育局、香港天文台或其他外部機構網站的連結。該等外部網站各自受其獨立的私隱政策及條款約束，本平台無法控制亦不會對第三方網站的私隱處理方式承擔責任。建議閣下於離開本平台後細閱相關網站的私隱聲明。
              </p>
            </section>

            <section className="topic-reader-section">
              <h2>四、資料保安及保留期間</h2>
              <p>
                我們採取合理的技術與行政保安措施（包括全程 HTTPS 加密傳輸、最小權限存取控制及伺服器端資料隔離），以防止個人資料在未經授權或意外的情況下被查閱、處理、刪除、喪失或使用。
              </p>
              <p>
                個人資料（例如電郵查詢記錄）僅會保留至達致收集目的所需的合理期間，其後會按程序安全刪除或匿名化處理。
              </p>
            </section>

            <section className="topic-reader-section">
              <h2>五、查閱及改正個人資料的權利</h2>
              <p>
                根據香港《個人資料（私隱）條例》（第 486 章），閣下有權查詢本平台是否持有閣下的個人資料、要求索取該等資料的副本，以及要求改正任何不準確的個人資料。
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
              <h2>六、私隱政策之更新</h2>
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
