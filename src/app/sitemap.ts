import type { MetadataRoute } from "next";
import { getCanonicalSiteUrl } from "@/lib/site-url";
import { TOPICS } from "@/lib/topics";

const DEFAULT_SITE_URL = new URL("https://www.muse-planet.com");

export default function sitemap(): MetadataRoute.Sitemap {
  if (process.env.VERCEL_ENV === "preview") {
    return [];
  }

  const siteUrl = getCanonicalSiteUrl() ?? DEFAULT_SITE_URL;
  const now = new Date();

  const staticEntries: MetadataRoute.Sitemap = [
    {
      url: new URL("/", siteUrl).toString(),
      lastModified: now,
      changeFrequency: "daily",
      priority: 1,
    },
    {
      url: new URL("/schools", siteUrl).toString(),
      lastModified: now,
      changeFrequency: "weekly",
      priority: 0.9,
    },
    {
      url: new URL("/about", siteUrl).toString(),
      lastModified: now,
      changeFrequency: "monthly",
      priority: 0.6,
    },
    {
      url: new URL("/privacy", siteUrl).toString(),
      lastModified: now,
      changeFrequency: "monthly",
      priority: 0.4,
    },
    {
      url: new URL("/terms", siteUrl).toString(),
      lastModified: now,
      changeFrequency: "monthly",
      priority: 0.4,
    },
  ];

  const topicEntries: MetadataRoute.Sitemap = TOPICS.flatMap((topic) => [
    {
      url: new URL(`/topics/${topic.slug}`, siteUrl).toString(),
      lastModified: now,
      changeFrequency: "weekly",
      priority: 0.9,
    },
    ...topic.articles.map((article) => ({
      url: new URL(`/topics/${topic.slug}/${article.slug}`, siteUrl).toString(),
      lastModified: now,
      changeFrequency: "monthly" as const,
      priority: 0.8,
    })),
  ]);

  return [...staticEntries, ...topicEntries];
}
