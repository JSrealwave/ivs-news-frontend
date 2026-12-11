import type { Metadata } from "next";

import BriefsPageClient from "../../components/BriefsPageClient";
import { briefArchiveLabel } from "../../lib/brief-share";
import {
  briefFacets,
  briefFiltersFromSearchParams,
  briefMatchesFilters,
  getPublishedBriefs,
  type BriefArchiveSearchParams,
  type IvsBriefRow,
} from "../../lib/briefs";
import { pageMetadata } from "../../lib/seo";

export const metadata: Metadata = pageMetadata({
  title: "Briefs",
  description:
    "Archive of weekday IVS / edge AI research briefs covering products, regulation, and market signals.",
  path: "/briefs",
});

export const revalidate = 3600;

function sidebarBrief(brief: IvsBriefRow) {
  return {
    id: brief.id,
    brief_date: brief.brief_date,
    title: briefArchiveLabel(brief),
    signal_level: brief.signal_level,
    facets: briefFacets(brief),
  };
}

export default async function BriefsIndexPage({
  searchParams,
}: {
  searchParams: Promise<BriefArchiveSearchParams>;
}) {
  const [{ briefs, error }, params] = await Promise.all([
    getPublishedBriefs(),
    searchParams,
  ]);
  const { topic, horizon } = briefFiltersFromSearchParams(params);
  const selectedBrief =
    topic === "All" && horizon === "All"
      ? (briefs[0] ?? null)
      : (briefs.find((brief) => briefMatchesFilters(brief, topic, horizon)) ??
        null);

  return (
    <BriefsPageClient
      briefs={briefs.map(sidebarBrief)}
      selectedBrief={selectedBrief}
      loadError={error}
      topic={topic}
      horizon={horizon}
      archivePath="/briefs"
    />
  );
}
