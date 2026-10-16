import type { Metadata } from "next";

import HomeHubClient from "../components/HomeHubClient";
import { formatBriefDate, getLatestBrief } from "../lib/briefs";
import { briefMetaDescription } from "../lib/brief-share";
import { SITE_DESCRIPTION, SITE_NAME, SITE_URL } from "../lib/site";

const HOME_OG_IMAGE = "/opengraph-image";

export async function generateMetadata(): Promise<Metadata> {
  const { brief } = await getLatestBrief();
  if (!brief) {
    return {
      title: { absolute: `${SITE_NAME} — Weekday brief on AI and edge video` },
      description: SITE_DESCRIPTION,
      openGraph: {
        title: SITE_NAME,
        description: SITE_DESCRIPTION,
        url: SITE_URL,
        siteName: SITE_NAME,
        type: "website",
        images: [{ url: HOME_OG_IMAGE, width: 1200, height: 630, alt: SITE_NAME }],
      },
      twitter: {
        card: "summary_large_image",
        title: SITE_NAME,
        description: SITE_DESCRIPTION,
        images: [HOME_OG_IMAGE],
      },
    };
  }

  const title = `${formatBriefDate(brief.brief_date)} brief | ${SITE_NAME}`;
  const description = briefMetaDescription(brief);
  const imageAlt = `IVS / Edge AI Research Brief — ${formatBriefDate(brief.brief_date)}`;

  return {
    title: { absolute: title },
    description,
    openGraph: {
      title,
      description,
      url: SITE_URL,
      siteName: SITE_NAME,
      type: "article",
      images: [{ url: HOME_OG_IMAGE, width: 1200, height: 630, alt: imageAlt }],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [HOME_OG_IMAGE],
    },
  };
}

export const revalidate = 3600;

export default async function Home() {
  const { brief: latestBrief, error } = await getLatestBrief();

  return <HomeHubClient latestBrief={latestBrief} loadError={error} />;
}
