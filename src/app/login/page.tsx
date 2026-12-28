import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft, CalendarDays, Heart, NotebookPen } from "lucide-react";
import { AuthForm } from "@/components/member/auth-form";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { getCurrentMemberUser } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "會員登入",
  description:
    "登入沐智星球會員，一鍵收藏心儀香港中小學及幼稚園、記錄升學備忘錄，並追蹤專屬開放日及面試日程。",
  robots: { index: false, follow: false },
};

type LoginPageProps = {
  searchParams: Promise<{ next?: string; error?: string }>;
};

function sanitizeNext(raw?: string): string {
  if (!raw) return "/member";
  const trimmed = raw.trim();
  if (!trimmed.startsWith("/") || trimmed.startsWith("//")) {
    return "/member";
  }
  return trimmed;
}

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const params = await searchParams;
  const nextPath = sanitizeNext(params.next);
  const initialError = params.error ? params.error : null;

  const currentUser = await getCurrentMemberUser();
  if (currentUser) {
    redirect(nextPath);
  }

  return (
    <div className="site-frame">
      <SiteHeader />

      <main className="member-auth-main">
        <div className="page-shell member-auth-shell">
          <Link href="/" className="topic-back-link">
            <ArrowLeft size={15} strokeWidth={1.9} aria-hidden="true" />
            返回沐智星球首頁
          </Link>

          <div className="member-auth-grid">
            <section className="member-auth-card" aria-label="會員登入表單">
              <AuthForm nextPath={nextPath} initialError={initialError} />
            </section>

            <aside className="member-auth-benefits" aria-label="會員專屬功能">
              <p className="member-auth-benefits-kicker">
                WHY JOIN MUSE PLANET
              </p>
              <h1 className="member-auth-benefits-title">
                把孩子的升學準備，整理成安心清單
              </h1>
              <p className="member-auth-benefits-desc">
                免費註冊即可跨裝置同步您的選校筆記、重要升學日期與英文默書清單，支援 Google 一鍵登入或電郵密碼管理帳號。
              </p>

              <ul className="member-auth-benefit-list">
                <li>
                  <span className="member-benefit-icon member-benefit-icon--sage">
                    <Heart size={16} strokeWidth={2} aria-hidden="true" />
                  </span>
                  <div>
                    <strong>心儀學校收藏夾</strong>
                    <p>隨時在全港學校搜尋、18 區及 36 校網頁面一鍵收藏目標學校。</p>
                  </div>
                </li>
                <li>
                  <span className="member-benefit-icon member-benefit-icon--apricot">
                    <NotebookPen size={16} strokeWidth={2} aria-hidden="true" />
                  </span>
                  <div>
                    <strong>私人升學備忘錄</strong>
                    <p>為每間學校記下宗教分、心儀志願次序或面試重點，僅您本人可見。</p>
                  </div>
                </li>
                <li>
                  <span className="member-benefit-icon member-benefit-icon--ocean">
                    <CalendarDays size={16} strokeWidth={2} aria-hidden="true" />
                  </span>
                  <div>
                    <strong>專屬開放日及面試日程</strong>
                    <p>自動彙整已收藏學校的開放日、簡介會及報名截止日，一鍵加入 Google 日曆。</p>
                  </div>
                </li>
              </ul>
            </aside>
          </div>
        </div>
      </main>

      <SiteFooter />
    </div>
  );
}
