import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  ArrowUpRight,
  BookOpenText,
  Clock3,
  Compass,
  HeartPulse,
  Orbit,
  Sparkles,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { ContentCard } from "@/components/content-card";
import { SiteHeader } from "@/components/site-header";
import { getTopicContents } from "@/lib/content";
import { getTopicBySlug, TOPICS, type TopicSlug } from "@/lib/topics";

export const dynamic = "force-dynamic";

const TOPIC_ICONS: Record<TopicSlug, LucideIcon> = {
  "education-paths": Compass,
  "study-skills": Sparkles,
  "health-tips": HeartPulse,
};

type PageProps = {
  params: Promise<{ slug: string }>;
};

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const topic = getTopicBySlug(slug);
  if (!topic) {
    return { title: "找不到主題 | 沐智星球親子平台" };
  }
  return {
    title: `${topic.title}｜精選家長指南 | 沐智星球親子平台`,
    description: topic.heroIntro,
  };
}

export default async function TopicHubPage({ params }: PageProps) {
  const { slug } = await params;
  const topic = getTopicBySlug(slug);
  if (!topic) {
    notFound();
  }

  const TopicIcon = TOPIC_ICONS[topic.slug];
  const liveContents = await getTopicContents(topic.dbCategories);

  return (
    <div className="site-frame">
      <SiteHeader />

      <main className="topic-page-main">
        <section className="page-shell topic-hero" data-tone={topic.tone}>
          <Link href="/#topics" className="topic-back-link">
            <ArrowLeft size={15} strokeWidth={1.9} aria-hidden="true" />
            返回首頁主題探索
          </Link>

          <div className="topic-hero-header">
            <span className="topic-hero-icon" aria-hidden="true">
              <TopicIcon size={24} strokeWidth={1.8} />
            </span>
            <div>
              <p className="topic-hero-kicker">
                {topic.number} · {topic.label}
              </p>
              <h1 className="topic-hero-title">{topic.title}</h1>
            </div>
          </div>

          <p className="topic-hero-intro">{topic.heroIntro}</p>

          <nav className="topic-switcher" aria-label="切換成長主題">
            {TOPICS.map((item) => {
              const Icon = TOPIC_ICONS[item.slug];
              const active = item.slug === topic.slug;
              return (
                <Link
                  key={item.slug}
                  href={`/topics/${item.slug}`}
                  className="topic-switcher-pill"
                  data-active={active}
                  aria-current={active ? "page" : undefined}
                >
                  <Icon size={15} strokeWidth={1.8} aria-hidden="true" />
                  <span>{item.title}</span>
                </Link>
              );
            })}
          </nav>
        </section>

        <section className="page-shell topic-guides-section" aria-labelledby="topic-guides-title">
          <div className="topic-section-bar">
            <h2 id="topic-guides-title">編輯部精選指南（共 {topic.articles.length} 篇）</h2>
            <p>原創整理 · 貼近香港家庭日常</p>
          </div>

          <div className="topic-article-grid">
            {topic.articles.map((article, index) => (
              <article className="topic-article-card" key={article.slug}>
                <div className="topic-article-meta">
                  <span className="topic-article-badge">{article.audienceTag}</span>
                  <span className="topic-article-time">
                    <Clock3 size={13} strokeWidth={1.8} aria-hidden="true" />
                    約 {article.readingMinutes} 分鐘閱讀
                  </span>
                </div>

                <p className="topic-article-index">GUIDE 0{index + 1}</p>
                <h3 className="topic-article-title">
                  <Link href={`/topics/${topic.slug}/${article.slug}`}>{article.title}</Link>
                </h3>
                <p className="topic-article-summary">{article.summary}</p>

                <ul className="topic-article-highlights">
                  {article.highlights.slice(0, 2).map((point, pointIdx) => (
                    <li key={pointIdx}>{point}</li>
                  ))}
                </ul>

                <div className="topic-article-footer">
                  <span className="topic-article-author">{article.publishedLabel}</span>
                  <Link
                    href={`/topics/${topic.slug}/${article.slug}`}
                    className="topic-article-cta"
                  >
                    閱讀完整指南
                    <BookOpenText size={14} strokeWidth={1.8} aria-hidden="true" />
                  </Link>
                </div>
              </article>
            ))}
          </div>
        </section>

        {liveContents.length > 0 && (
          <section
            className="page-shell topic-live-section"
            aria-labelledby="topic-live-title"
          >
            <div className="topic-section-bar">
              <h2 id="topic-live-title">最新收錄資訊</h2>
              <p>已審核發布的主題延伸資料</p>
            </div>
            <div className="content-card-list">
              {liveContents.map((item) => (
                <ContentCard key={item.id} item={item} label={topic.title} inPageModal />
              ))}
            </div>
          </section>
        )}

        <section className="page-shell topic-cross-links" aria-label="探索其他成長主題">
          <div className="topic-section-bar">
            <h2>繼續探索其他主題</h2>
            <p>陪伴孩子不同成長面向</p>
          </div>
          <div className="topic-cross-grid">
            {TOPICS.filter((item) => item.slug !== topic.slug).map((item) => {
              const Icon = TOPIC_ICONS[item.slug];
              return (
                <Link
                  key={item.slug}
                  href={`/topics/${item.slug}`}
                  className="topic-card"
                  data-tone={item.tone}
                >
                  <div className="topic-card-top">
                    <span className="topic-number">{item.number} / 03</span>
                    <span className="topic-icon" aria-hidden="true">
                      <Icon size={21} strokeWidth={1.7} />
                    </span>
                  </div>
                  <p className="topic-label">{item.label}</p>
                  <h3>{item.title}</h3>
                  <p className="topic-description">{item.description}</p>
                  <span className="topic-arrow" aria-hidden="true">
                    <ArrowUpRight size={17} strokeWidth={1.7} />
                  </span>
                </Link>
              );
            })}
          </div>
        </section>
      </main>

      <footer className="site-footer">
        <div className="page-shell footer-inner">
          <Link className="footer-brand" href="/">
            <Orbit size={18} strokeWidth={1.6} aria-hidden="true" />
            <span>沐智星球親子平台</span>
          </Link>
          <p>把資訊梳理好，陪孩子自在成長。</p>
          <span className="footer-mark">MUSE PLANET · GROW WITH WISDOM</span>
        </div>
      </footer>
    </div>
  );
}
