import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { MemberProvider } from "@/components/member/member-provider";
import { SchoolCompareProvider } from "@/components/school-compare-provider";
import { getCanonicalSiteUrl } from "@/lib/site-url";
import "./globals.css";

const brandName = "沐智星球親子平台";
const brandEnglishName = "Muse Planet";
const brandFullName = `${brandName} (${brandEnglishName})`;
const siteDescription =
  "專為香港家長打造的智慧教育平台，每日整合香港教育快訊、教育局焦點公告、升學遊學指南、學習技巧與健康 Tips，陪孩子自在探索成長。";
const defaultSiteUrl = new URL("https://www.muse-planet.com");
const siteUrl = getCanonicalSiteUrl() ?? defaultSiteUrl;
const socialImageUrl = new URL("/social-card.png", siteUrl).toString();

export const metadata: Metadata = {
  metadataBase: siteUrl,
  title: {
    default: `${brandFullName}｜香港親子教育與升學資訊`,
    template: `%s | ${brandFullName}`,
  },
  description: siteDescription,
  applicationName: brandFullName,
  keywords: [
    "沐智星球",
    "Muse Planet",
    "香港親子教育",
    "每日教育快訊",
    "教育局焦點資訊",
    "香港升學資訊",
    "小一入學",
    "升中派位",
    "親子學習技巧",
    "學童健康 Tips",
    "香港天文台天氣",
  ],
  alternates: { canonical: "/" },
  openGraph: {
    type: "website",
    locale: "zh_HK",
    siteName: brandFullName,
    title: `${brandFullName}｜香港親子教育與升學資訊`,
    description: siteDescription,
    url: "/",
    images: [
      {
        url: socialImageUrl,
        width: 1200,
        height: 630,
        alt: `${brandFullName} — 專為香港家長打造的智慧教育平台`,
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: `${brandFullName}｜香港親子教育與升學資訊`,
    description: siteDescription,
    images: [socialImageUrl],
  },
  icons: {
    icon: "/brand-mark.svg",
    apple: "/brand-mark.svg",
  },
};

export const viewport: Viewport = {
  themeColor: "#F4F9F9",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="zh-Hant-HK" className="h-full antialiased">
      <body className="min-h-full">
        <MemberProvider>
          <SchoolCompareProvider>{children}</SchoolCompareProvider>
        </MemberProvider>
      </body>
    </html>
  );
}
