import type { Metadata } from "next";

import HomeHubClient from "../components/HomeHubClient";
import { getLatestBrief } from "../lib/briefs";
import { briefDocumentTitle, briefMetaDescription } from "../lib/brief-share";
import { pageMetadata } from "../lib/seo";
import { SITE_DESCRIPTION, SITE_NAME } from "../lib/site";

const HOME_OG_IMAGE = "/opengraph-image";

export async function generateMetadata(): Promise<Metadata> {
  const { brief } = await getLatestBrief();
  if (!brief) {
    const title = `${SITE_NAME} — Weekday brief on AI and edge video`;
    return pageMetadata({
      title,
      description: SITE_DESCRIPTION,
      path: "/",
      absoluteTitle: true,
      image: {
        url: HOME_OG_IMAGE,
        width: 1200,
        height: 630,
        alt: SITE_NAME,
      },
    });
  }

  const documentTitle = briefDocumentTitle(brief);
  const title = `${documentTitle} | ${SITE_NAME}`;
  const description = briefMetaDescription(brief);

  return pageMetadata({
    title,
    description,
    path: "/",
    absoluteTitle: true,
    openGraphType: "article",
    image: {
      url: HOME_OG_IMAGE,
      width: 1200,
      height: 630,
      alt: documentTitle,
    },
  });
}

export const revalidate = 3600;

export default async function Home() {
  const { brief: latestBrief, error } = await getLatestBrief();

  return <HomeHubClient latestBrief={latestBrief} loadError={error} />;
}
