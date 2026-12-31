import { connection } from "next/server";

import {
  listPublishedBriefSitemapEntries,
  type BriefSitemapEntry,
} from "../../lib/briefs";
import { alprTrackerLastVerified } from "../../lib/alpr-tracker";
import { SITE_URL } from "../../lib/site";
import { TOPIC_LANDINGS } from "../../lib/topic-pages";

// app/sitemap.ts is prerendered at build time. Production kept serving the
// October 16, 2026 snapshot after later briefs were ingested. This route
// reads ivs_briefs on request, the same way /feed.xml does.
export const dynamic = "force-dynamic";

type SitemapUrl = {
  loc: string;
  lastmod?: string;
  changefreq: "daily" | "weekly" | "monthly";
  priority: number;
};

function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function lastModified(entry: BriefSitemapEntry): string | undefined {
  if (entry.updated_at) {
    const parsed = new Date(entry.updated_at);
    if (!Number.isNaN(parsed.getTime())) return parsed.toISOString();
  }
  if (/^\d{4}-\d{2}-\d{2}$/.test(entry.brief_date)) {
    return `${entry.brief_date}T00:00:00.000Z`;
  }
  return undefined;
}

function renderUrl(entry: SitemapUrl): string {
  const lastmod = entry.lastmod
    ? `\n    <lastmod>${escapeXml(entry.lastmod)}</lastmod>`
    : "";
  return `  <url>
    <loc>${escapeXml(entry.loc)}</loc>${lastmod}
    <changefreq>${entry.changefreq}</changefreq>
    <priority>${entry.priority}</priority>
  </url>`;
}

export async function GET() {
  await connection();

  const { briefs, error } = await listPublishedBriefSitemapEntries();
  if (error) {
    console.error("sitemap: failed to list published briefs:", error);
  }

  const newest = briefs[0] ? lastModified(briefs[0]) : undefined;
  const staticUrls: SitemapUrl[] = [
    { loc: SITE_URL, lastmod: newest, changefreq: "daily", priority: 1 },
    {
      loc: `${SITE_URL}/briefs`,
      lastmod: newest,
      changefreq: "daily",
      priority: 0.9,
    },
    {
      loc: `${SITE_URL}/news`,
      lastmod: newest,
      changefreq: "daily",
      priority: 0.7,
    },
    {
      loc: `${SITE_URL}/topics`,
      lastmod: newest,
      changefreq: "daily",
      priority: 0.7,
    },
    ...TOPIC_LANDINGS.map(
      (page): SitemapUrl => ({
        loc: `${SITE_URL}/topics/${page.slug}`,
        lastmod: newest,
        changefreq: "daily",
        priority: 0.7,
      }),
    ),
    {
      loc: `${SITE_URL}/policy/alpr`,
      lastmod: `${alprTrackerLastVerified()}T00:00:00.000Z`,
      changefreq: "weekly",
      priority: 0.6,
    },
    {
      loc: `${SITE_URL}/glossary`,
      changefreq: "monthly",
      priority: 0.6,
    },
    {
      loc: `${SITE_URL}/directory`,
      changefreq: "weekly",
      priority: 0.6,
    },
    {
      loc: `${SITE_URL}/directory/suggest`,
      changefreq: "monthly",
      priority: 0.4,
    },
    {
      loc: `${SITE_URL}/subscribe`,
      changefreq: "monthly",
      priority: 0.6,
    },
    {
      loc: `${SITE_URL}/about`,
      changefreq: "monthly",
      priority: 0.5,
    },
    {
      loc: `${SITE_URL}/privacy`,
      changefreq: "monthly",
      priority: 0.3,
    },
  ];

  const briefUrls: SitemapUrl[] = briefs.map((brief) => ({
    loc: `${SITE_URL}/briefs/${brief.brief_date}`,
    lastmod: lastModified(brief),
    changefreq: "weekly",
    priority: 0.8,
  }));

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${[...staticUrls, ...briefUrls].map(renderUrl).join("\n")}
</urlset>
`;

  return new Response(xml, {
    headers: {
      "Content-Type": "application/xml; charset=utf-8",
      "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400",
    },
  });
}
