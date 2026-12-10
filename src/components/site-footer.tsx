import Link from "next/link";
import { Orbit } from "lucide-react";

export function SiteFooter() {
  return (
    <footer className="site-footer">
      <div className="page-shell footer-inner">
        <div className="footer-brand-block">
          <Link className="footer-brand" href="/">
            <Orbit size={18} strokeWidth={1.6} aria-hidden="true" />
            <span>沐智星球親子平台</span>
          </Link>
          <p className="footer-tagline">把資訊梳理好，陪孩子自在成長。</p>
        </div>

        <nav className="footer-links" aria-label="網站資訊與合規條款">
          <Link href="/about">關於我們</Link>
          <Link href="/privacy">私隱政策</Link>
          <Link href="/terms">使用條款與免責聲明</Link>
        </nav>

        <span className="footer-mark">MUSE PLANET · GROW WITH WISDOM</span>
      </div>
    </footer>
  );
}
