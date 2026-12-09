import type { MetadataRoute } from "next";
import { getCanonicalSiteUrl } from "@/lib/site-url";
import { TOPICS } from "@/lib/topics";

export default function sitemap(): MetadataRoute.Sitemap {
  const canonicalSiteUrl = getCanonicalSiteUrl();
  if (!canonicalSiteUrl) return [];

  const topicEntries: MetadataRoute.Sitemap = TOPICS.flatMap((topic) => [
    { url: new URL(`/topics/${topic.slug}`, canonicalSiteUrl).toString() },
    ...topic.articles.map((article) => ({
      url: new URL(`/topics/${topic.slug}/${article.slug}`, canonicalSiteUrl).toString(),
    })),
  ]);

  return [{ url: new URL("/", canonicalSiteUrl).toString() }, ...topicEntries];
}
