import type { MetadataRoute } from "next";
import {
  ALL_HK_DISTRICTS,
  SCHOOL_NET_AREA_LABELS,
} from "@/lib/school-constants";
import { getSchoolsSitemapEntries } from "@/lib/schools";
import { getCanonicalSiteUrl } from "@/lib/site-url";
import { TOPICS } from "@/lib/topics";

const CANONICAL_SITE_URL = new URL("https://www.muse-planet.com");

export const revalidate = 43200;

function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function resolveSitemapOrigin(): URL {
  const configured = getCanonicalSiteUrl();
  if (!configured || configured.hostname === "muse-planet.com") {
    return CANONICAL_SITE_URL;
  }
  return configured;
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  if (process.env.VERCEL_ENV === "preview") {
    return [];
  }

  const siteUrl = resolveSitemapOrigin();
  const buildUrl = (path: string) => escapeXml(new URL(path, siteUrl).toString());
  const now = new Date();

  const staticEntries: MetadataRoute.Sitemap = [
    {
      url: buildUrl("/"),
      lastModified: now,
      changeFrequency: "daily",
      priority: 1,
    },
    {
      url: buildUrl("/schools"),
      lastModified: now,
      changeFrequency: "weekly",
      priority: 0.95,
    },
    {
      url: buildUrl("/about"),
      lastModified: now,
      changeFrequency: "monthly",
      priority: 0.6,
    },
    {
      url: buildUrl("/privacy"),
      lastModified: now,
      changeFrequency: "monthly",
      priority: 0.4,
    },
    {
      url: buildUrl("/terms"),
      lastModified: now,
      changeFrequency: "monthly",
      priority: 0.4,
    },
  ];

  const topicEntries: MetadataRoute.Sitemap = TOPICS.flatMap((topic) => [
    {
      url: buildUrl(`/topics/${topic.slug}`),
      lastModified: now,
      changeFrequency: "weekly",
      priority: 0.9,
    },
    ...topic.articles.map((article) => ({
      url: buildUrl(`/topics/${topic.slug}/${article.slug}`),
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
    url: buildUrl(path),
    lastModified: now,
    changeFrequency: "weekly",
    priority: 0.85,
  }));

  const districtEntries: MetadataRoute.Sitemap = ALL_HK_DISTRICTS.map(
    (district) => ({
      url: buildUrl(`/schools?district=${encodeURIComponent(district)}`),
      lastModified: now,
      changeFrequency: "weekly",
      priority: 0.8,
    }),
  );

  const schoolNetEntries: MetadataRoute.Sitemap = Object.keys(
    SCHOOL_NET_AREA_LABELS,
  ).map((net) => ({
    url: buildUrl(
      `/schools?category=primary&schoolNet=${encodeURIComponent(net)}`,
    ),
    lastModified: now,
    changeFrequency: "weekly",
    priority: 0.85,
  }));

  const mergedSchools = await getSchoolsSitemapEntries();
  const schoolDetailEntries: MetadataRoute.Sitemap = mergedSchools.map(
    (entry) => ({
      url: buildUrl(`/schools/${entry.schoolId}`),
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
