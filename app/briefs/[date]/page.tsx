import type { Metadata } from "next";
import { notFound } from "next/navigation";

import BriefsPageClient from "../../../components/BriefsPageClient";
import JsonLd from "../../../components/JsonLd";
import {
  briefArchiveLabel,
  briefDocumentTitle,
  briefMetaDescription,
} from "../../../lib/brief-share";
import {
  briefFacets,
  briefFiltersFromSearchParams,
  getBriefByDate,
  getPublishedBriefs,
  type BriefArchiveSearchParams,
  type IvsBriefRow,
} from "../../../lib/briefs";
import { pageMetadata } from "../../../lib/seo";
import { briefNewsArticleJsonLd } from "../../../lib/structured-data";

export const revalidate = 3600;

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

type BriefPageProps = {
  params: Promise<{ date: string }>;
};

type BriefFilterPageProps = BriefPageProps & {
  searchParams: Promise<BriefArchiveSearchParams>;
};

function sidebarBrief(brief: IvsBriefRow) {
  return {
    id: brief.id,
    brief_date: brief.brief_date,
    title: briefArchiveLabel(brief),
    signal_level: brief.signal_level,
    facets: briefFacets(brief),
  };
}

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

export default async function BriefDetailPage({
  params,
  searchParams,
}: BriefFilterPageProps) {
  const [{ date }, query] = await Promise.all([params, searchParams]);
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

  const { topic, horizon } = briefFiltersFromSearchParams(query);

  return (
    <>
      <JsonLd data={briefNewsArticleJsonLd(brief)} />
      <BriefsPageClient
        briefs={briefs.map(sidebarBrief)}
        selectedBrief={brief}
        loadError={error}
        showContinue
        topic={topic}
        horizon={horizon}
        archivePath={`/briefs/${date}`}
      />
    </>
  );
}
