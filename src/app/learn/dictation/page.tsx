import type { Metadata } from "next";
import { DictationHub } from "@/components/learn/dictation-hub";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { getPlatformLearningDecks } from "@/lib/dictation-server";

export const revalidate = 1800;

export const metadata: Metadata = {
  title: "互動英文學習與默書溫習室",
  description:
    "沐智星球免費互動英文默書溫習器，支援英式 UK／美式 US 多口音語音朗讀與語速調節，提供 5 大皇牌專題（Verb Table、作文升級庫、串字陷阱、面試高頻句、文法與介詞應用）Level 1–3 分級特訓及會員自訂默書庫。",
  alternates: { canonical: "/learn/dictation" },
  openGraph: {
    title: "互動英文學習與默書溫習室｜沐智星球親子平台 (Muse Planet)",
    description:
      "免費英式／美式語音朗讀英文默書系統：涵蓋 Verb Table、作文升級詞庫、串字陷阱、面試金句、文法與介詞應用（Level 1–3）及自訂默書清單。",
    url: "/learn/dictation",
    type: "website",
    locale: "zh_HK",
  },
};

export default async function DictationPage() {
  const platformDecks = await getPlatformLearningDecks();

  return (
    <div className="site-frame">
      <SiteHeader />
      <main className="dict-main">
        <DictationHub initialPlatformDecks={platformDecks} />
      </main>
      <SiteFooter />
    </div>
  );
}
