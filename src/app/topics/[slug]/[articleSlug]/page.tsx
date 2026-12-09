import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  BookOpenText,
  Clock3,
  Lightbulb,
  Orbit,
  Sparkles,
} from "lucide-react";
import { SiteHeader } from "@/components/site-header";
import { getTopicArticle, TOPICS } from "@/lib/topics";

type PageProps = {
  params: Promise<{ slug: string; articleSlug: string }>;
};

export function generateStaticParams() {
  return TOPICS.flatMap((topic) =>
    topic.articles.map((article) => ({
      slug: topic.slug,
      articleSlug: article.slug,
    })),
  );
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug, articleSlug } = await params;
  const resolved = getTopicArticle(slug, articleSlug);
  if (!resolved) {
    return { title: "找不到文章 | 沐智星球親子平台" };
  }
  return {
    title: `${resolved.article.title}｜${resolved.topic.title} | 沐智星球親子平台`,
    description: resolved.article.summary,
  };
}

export default async function TopicArticlePage({ params }: PageProps) {
  const { slug, articleSlug } = await params;
  const resolved = getTopicArticle(slug, articleSlug);
  if (!resolved) {
    notFound();
  }

  const { topic, article } = resolved;
  const relatedArticles = topic.articles.filter((entry) => entry.slug !== article.slug);

  return (
    <div className="site-frame">
      <SiteHeader />

      <main className="topic-page-main">
        <article className="page-shell topic-reader">
          <nav className="topic-breadcrumb" aria-label="文章導覽路徑">
            <Link href="/">首頁</Link>
            <span aria-hidden="true">/</span>
            <Link href={`/topics/${topic.slug}`}>{topic.title}</Link>
            <span aria-hidden="true">/</span>
            <span aria-current="page">精選指南</span>
          </nav>

          <header className="topic-reader-header">
            <div className="topic-article-meta">
              <span className="topic-article-badge">{topic.title}</span>
              <span className="topic-article-badge topic-article-badge--soft">
                {article.audienceTag}
              </span>
              <span className="topic-article-time">
                <Clock3 size={13} strokeWidth={1.8} aria-hidden="true" />
                約 {article.readingMinutes} 分鐘閱讀
              </span>
            </div>

            <h1 className="topic-reader-title">{article.title}</h1>
            <p className="topic-reader-subtitle">{article.subtitle}</p>
            <p className="topic-reader-byline">
              <Sparkles size={14} strokeWidth={1.8} aria-hidden="true" />
              <span>{article.publishedLabel}</span>
            </p>
          </header>

          <section className="topic-reader-highlights" aria-label="本文重點整理">
            <p className="topic-reader-box-title">重點整理</p>
            <ul>
              {article.highlights.map((point, index) => (
                <li key={index}>{point}</li>
              ))}
            </ul>
          </section>

          <div className="topic-reader-body">
            {article.sections.map((section, sectionIndex) => (
              <section key={sectionIndex} className="topic-reader-section">
                <h2>{section.heading}</h2>
                {section.body.map((paragraph, pIndex) => (
                  <p key={pIndex}>{paragraph}</p>
                ))}
              </section>
            ))}
          </div>

          <aside className="topic-reader-tip" aria-label="沐智星球家長貼士">
            <p className="topic-reader-tip-heading">
              <Lightbulb size={16} strokeWidth={1.9} aria-hidden="true" />
              沐智星球家長貼士
            </p>
            <p className="topic-reader-tip-text">{article.parentTip}</p>
          </aside>

          <div className="topic-reader-actions">
            <Link href={`/topics/${topic.slug}`} className="topic-back-button">
              <ArrowLeft size={15} strokeWidth={1.9} aria-hidden="true" />
              返回「{topic.title}」全部文章
            </Link>
          </div>
        </article>

        <section className="page-shell topic-related-section" aria-labelledby="related-title">
          <div className="topic-section-bar">
            <h2 id="related-title">同主題延伸閱讀</h2>
            <p>{topic.title}</p>
          </div>
          <div className="topic-related-grid">
            {relatedArticles.map((related) => (
              <Link
                key={related.slug}
                href={`/topics/${topic.slug}/${related.slug}`}
                className="topic-related-card"
              >
                <span className="topic-article-badge">{related.audienceTag}</span>
                <h3>{related.title}</h3>
                <p>{related.summary}</p>
                <span className="topic-article-cta">
                  閱讀完整指南
                  <BookOpenText size={14} strokeWidth={1.8} aria-hidden="true" />
                </span>
              </Link>
            ))}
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
