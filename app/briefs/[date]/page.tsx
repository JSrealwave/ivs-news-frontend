import type { Metadata } from "next";
import { notFound } from "next/navigation";

import BriefsPageClient from "../../../components/BriefsPageClient";
import JsonLd from "../../../components/JsonLd";
import {
  briefArchiveLabel,
  briefDocumentTitle,
  briefMetaDescription,
} from "../../../lib/brief-share";
import { getBriefByDate, getPublishedBriefs } from "../../../lib/briefs";
import { pageMetadata } from "../../../lib/seo";
import { briefNewsArticleJsonLd } from "../../../lib/structured-data";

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
    return { title: "Brief not found" };
  }

  const { brief } = await getBriefByDate(date);
  if (!brief) {
    return { title: "Brief not found" };
  }

  const pageTitle = briefDocumentTitle(brief);
  const description = briefMetaDescription(brief);
  const image = `/briefs/${date}/opengraph-image`;

  return pageMetadata({
    title: pageTitle,
    description,
    path: `/briefs/${date}`,
    openGraphType: "article",
    image: {
      url: image,
      width: 1200,
      height: 630,
      alt: pageTitle,
    },
  });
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
    <>
      <JsonLd data={briefNewsArticleJsonLd(brief)} />
      <BriefsPageClient
        briefs={briefs.map((row) => ({
          id: row.id,
          brief_date: row.brief_date,
          title: briefArchiveLabel(row),
          signal_level: row.signal_level,
        }))}
        selectedBrief={brief}
        loadError={error}
        showContinue
      />
    </>
  );
}
