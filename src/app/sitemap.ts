import type { MetadataRoute } from "next";
import {
  ALL_HK_DISTRICTS,
  SCHOOL_NET_AREA_LABELS,
} from "@/lib/school-constants";
import { getSchoolsSitemapEntries } from "@/lib/schools";
import { getCanonicalSiteUrl } from "@/lib/site-url";
import { TOPICS } from "@/lib/topics";

const DEFAULT_SITE_URL = new URL("https://www.muse-planet.com");

export const revalidate = 43200;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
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
      priority: 0.95,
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
      url: new URL(
        `/topics/${topic.slug}/${article.slug}`,
        siteUrl,
      ).toString(),
      lastModified: now,
      changeFrequency: "monthly" as const,
      priority: 0.8,
    })),
  ]);

  // High-intent long-tail landing URLs for HK stages, quick shortcuts, 18 districts, and 36 primary school nets.
  const schoolCategoryEntries: MetadataRoute.Sitemap = [
    "/schools?category=kindergarten",
    "/schools?category=primary",
    "/schools?category=secondary",
    "/schools?category=special",
    "/schools?category=international",
    "/schools?tag=through-train",
    "/schools?category=secondary&tag=emi",
    "/schools?category=kindergarten&tag=free-kg",
  ].map((path) => ({
    url: new URL(path, siteUrl).toString(),
    lastModified: now,
    changeFrequency: "weekly",
    priority: 0.85,
  }));

  const districtEntries: MetadataRoute.Sitemap = ALL_HK_DISTRICTS.map(
    (district) => ({
      url: new URL(
        `/schools?district=${encodeURIComponent(district)}`,
        siteUrl,
      ).toString(),
      lastModified: now,
      changeFrequency: "weekly",
      priority: 0.8,
    }),
  );

  const schoolNetEntries: MetadataRoute.Sitemap = Object.keys(
    SCHOOL_NET_AREA_LABELS,
  ).map((net) => ({
    url: new URL(
      `/schools?category=primary&schoolNet=${encodeURIComponent(net)}`,
      siteUrl,
    ).toString(),
    lastModified: now,
    changeFrequency: "weekly",
    priority: 0.85,
  }));

  const mergedSchools = await getSchoolsSitemapEntries();
  const schoolDetailEntries: MetadataRoute.Sitemap = mergedSchools.map(
    (entry) => ({
      url: new URL(`/schools/${entry.schoolId}`, siteUrl).toString(),
      lastModified: new Date(entry.lastModified),
      changeFrequency: "monthly",
      priority: 0.75,
    }),
  );

  return [
    ...staticEntries,
    ...topicEntries,
    ...schoolCategoryEntries,
    ...districtEntries,
    ...schoolNetEntries,
    ...schoolDetailEntries,
  ];
}
