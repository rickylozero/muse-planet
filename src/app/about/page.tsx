import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowLeft,
  Compass,
  Mail,
  Orbit,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";

export const metadata: Metadata = {
  title: "關於沐智星球與聯絡我們",
  description:
    "認識沐智星球親子平台 (Muse Planet) 的編輯理念、來源透明原則與官方聯絡方式，專為香港家長提供教育快訊、升學情報與親子指南。",
  alternates: { canonical: "/about" },
  openGraph: {
    title: "關於沐智星球與聯絡我們｜沐智星球親子平台 (Muse Planet)",
    description:
      "認識沐智星球親子平台的編輯理念與來源透明原則，歡迎透過官方電郵 museplanet.info@gmail.com 聯絡我們。",
    url: "/about",
    type: "website",
    locale: "zh_HK",
  },
};

export default function AboutPage() {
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
              <span className="topic-article-badge">ABOUT MUSE PLANET</span>
              <span className="topic-article-badge topic-article-badge--soft">
                香港親子教育平台
              </span>
            </div>
            <h1 className="topic-reader-title">關於沐智星球與聯絡我們</h1>
            <p className="topic-reader-subtitle">
              讓資訊有方向，陪孩子自在探索成長——為忙碌的香港家長梳理清楚可靠、來源可追溯的教育與親子日常情報。
            </p>
          </header>

          <div className="topic-reader-body">
            <section className="topic-reader-section">
              <h2>一、我們的理念與使命</h2>
              <p>
                在香港育兒與陪伴孩子升學的路上，家長每天面對大量零碎而焦慮的訊息：由小一及升中派位安排、教育局通告、學界動態，到日常專注力訓練與身心健康照顧，往往需要花大量時間逐一核對與篩選。
              </p>
              <p>
                <strong>沐智星球親子平台（Muse Planet）</strong> 期望成為香港家庭日常可信賴的資訊整理站。我們不追逐誇張標題，也不製造比較焦慮，而是把每天值得留意的教育快訊、官方重點與實踐型親子指南梳理成清楚易讀的摘要，讓家長花最少時間掌握重點，把更多心力留給陪伴孩子。
              </p>
            </section>

            <section className="topic-reader-section">
              <h2>二、內容欄目與編輯原則</h2>
              <div className="legal-feature-grid">
                <div className="legal-feature-card">
                  <span className="legal-feature-icon" aria-hidden="true">
                    <ShieldCheck size={18} strokeWidth={1.8} />
                  </span>
                  <h3>來源透明可追溯</h3>
                  <p>
                    每則「今日教育快訊」與「焦點資訊」均清楚標示資料來源並附原文連結，所有內容經人工審核後才會公開展示。
                  </p>
                </div>
                <div className="legal-feature-card">
                  <span className="legal-feature-icon" aria-hidden="true">
                    <Compass size={18} strokeWidth={1.8} />
                  </span>
                  <h3>三大成長主題專區</h3>
                  <p>
                    圍繞「升學遊學」、「學習技巧」與「健康 Tips」，持續整理貼近香港學制與家庭節奏的原創指南與每週更新專題。
                  </p>
                </div>
                <div className="legal-feature-card">
                  <span className="legal-feature-icon" aria-hidden="true">
                    <Sparkles size={18} strokeWidth={1.8} />
                  </span>
                  <h3>尊重家庭步調</h3>
                  <p>
                    內容以務實、溫和與可落地為原則，搭配香港天文台即時天氣資訊，照顧每個家庭每天出門與學習的實際需要。
                  </p>
                </div>
              </div>
            </section>

            <section className="topic-reader-section" id="contact">
              <h2>三、聯絡我們</h2>
              <p>
                如閣下對本平台內容有任何建議、資料勘誤、版權事宜查詢、合作提案，或欲根據《個人資料（私隱）條例》作出查詢，歡迎透過以下官方電郵與沐智星球編輯部聯絡：
              </p>

              <div className="legal-contact-box">
                <span className="legal-contact-icon" aria-hidden="true">
                  <Mail size={20} strokeWidth={1.8} />
                </span>
                <div>
                  <p className="legal-contact-label">沐智星球官方聯絡電郵</p>
                  <a
                    href="mailto:museplanet.info@gmail.com"
                    className="legal-contact-email"
                  >
                    museplanet.info@gmail.com
                  </a>
                  <p className="legal-contact-note">
                    我們通常會在 2 至 5 個工作天內查閱並回覆。為保障閣下私隱，請勿於一般電郵中提供身份證號碼、醫療病歷或財務資料等敏感個人資料。
                  </p>
                </div>
              </div>
            </section>
          </div>

          <aside className="topic-reader-tip" aria-label="相關政策文件">
            <p className="topic-reader-tip-heading">
              <Orbit size={16} strokeWidth={1.8} aria-hidden="true" />
              延伸閱讀與網站合規資訊
            </p>
            <p className="topic-reader-tip-text">
              使用本平台前，歡迎參閱我們的{" "}
              <Link href="/privacy" className="legal-inline-link">
                私隱政策
              </Link>{" "}
              及{" "}
              <Link href="/terms" className="legal-inline-link">
                使用條款與免責聲明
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
