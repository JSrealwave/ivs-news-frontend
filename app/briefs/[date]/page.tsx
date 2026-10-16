import type { Metadata } from "next";
import { notFound } from "next/navigation";

import BriefsPageClient from "../../../components/BriefsPageClient";
import {
  formatBriefDate,
  getBriefByDate,
  getPublishedBriefs,
} from "../../../lib/briefs";
import { briefMetaDescription } from "../../../lib/brief-share";
import { SITE_NAME, SITE_URL } from "../../../lib/site";

export const revalidate = 3600;

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

type BriefPageProps = {
  params: Promise<{ date: string }>;
};

export async function generateMetadata({
  params,
}: BriefPageProps): Promise<Metadata> {
  const { date } = await params;
  if (!DATE_RE.test(date)) {
    return { title: "Brief not found | IVS News" };
  }

  const { brief } = await getBriefByDate(date);
  if (!brief) {
    return { title: "Brief not found | IVS News" };
  }

  const pageTitle = `${formatBriefDate(date)} brief`;
  const fullTitle = `${pageTitle} | ${SITE_NAME}`;
  const description = briefMetaDescription(brief);
  const url = `${SITE_URL}/briefs/${date}`;
  const image = `/briefs/${date}/opengraph-image`;
  const imageAlt = `IVS / Edge AI Research Brief — ${formatBriefDate(date)}`;

  return {
    title: pageTitle,
    description,
    alternates: { canonical: `/briefs/${date}` },
    openGraph: {
      title: fullTitle,
      description,
      url,
      siteName: SITE_NAME,
      type: "article",
      images: [{ url: image, width: 1200, height: 630, alt: imageAlt }],
    },
    twitter: {
      card: "summary_large_image",
      title: fullTitle,
      description,
      images: [image],
    },
  };
}

export default async function BriefDetailPage({ params }: BriefPageProps) {
  const { date } = await params;
  if (!DATE_RE.test(date)) {
    notFound();
  }

  const [{ briefs, error }, { brief }] = await Promise.all([
    getPublishedBriefs(),
    getBriefByDate(date),
  ]);

  if (!brief) {
    notFound();
  }

  return (
    <BriefsPageClient
      briefs={briefs.map((row) => ({
        id: row.id,
        brief_date: row.brief_date,
        title: row.title,
        signal_level: row.signal_level,
      }))}
      selectedBrief={brief}
      loadError={error}
      showContinue
    />
  );
}
