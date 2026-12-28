import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { ResetPasswordForm } from "@/components/member/reset-password-form";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "重設密碼",
  description: "重設您的沐智星球 Muse Planet 會員帳號密碼。",
  robots: { index: false, follow: false },
};

export default function ResetPasswordPage() {
  return (
    <div className="site-frame">
      <SiteHeader />

      <main className="member-auth-main">
        <div className="page-shell member-auth-shell">
          <Link href="/login" className="topic-back-link">
            <ArrowLeft size={15} strokeWidth={1.9} aria-hidden="true" />
            返回會員登入頁
          </Link>

          <div className="member-reset-wrap">
            <section className="member-auth-card" aria-label="重設密碼表單">
              <ResetPasswordForm />
            </section>
          </div>
        </div>
      </main>

      <SiteFooter />
    </div>
  );
}
