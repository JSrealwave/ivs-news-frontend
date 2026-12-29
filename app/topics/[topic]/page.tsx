import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import {
  BriefItemMeta,
  BriefItemSourceList,
} from "../../../components/BriefItemMeta";
import { BriefText } from "../../../components/BriefText";
import JsonLd from "../../../components/JsonLd";
import { PageContainer } from "../../../components/PageContainer";
import {
  briefArchiveHref,
  briefFiltersFromSearchParams,
  briefItemDateLabel,
  formatBriefDate,
  getPublishedBriefs,
  type BriefArchiveSearchParams,
  type IvsBriefItem,
} from "../../../lib/briefs";
import {
  NEWS_HORIZON_FILTERS,
  type NewsHorizonFilter,
} from "../../../lib/news-horizons";
import { pageMetadata } from "../../../lib/seo";
import { breadcrumbListJsonLd } from "../../../lib/structured-data";
import {
  TOPIC_HORIZON_NOTE,
  TOPIC_LANDINGS,
  topicBriefsHref,
  topicHorizonHref,
  topicLandingBySlug,
  topicSignals,
  type TopicLanding,
  type TopicSignal,
} from "../../../lib/topic-pages";

export const revalidate = 3600;
export const dynamicParams = false;

export function generateStaticParams() {
  return TOPIC_LANDINGS.map((page) => ({ topic: page.slug }));
}

type TopicPageProps = {
  params: Promise<{ topic: string }>;
  searchParams: Promise<BriefArchiveSearchParams>;
};

const CHIP_CLASS =
  "rounded-full px-3 py-1.5 text-sm font-medium transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-400";

const TEXT_LINK_CLASS =
  "font-medium text-zinc-100 underline decoration-zinc-600 underline-offset-4 hover:text-white hover:decoration-zinc-300 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-400";

export async function generateMetadata({
  params,
}: TopicPageProps): Promise<Metadata> {
  const { topic: slug } = await params;
  const page = topicLandingBySlug(slug);
  if (!page) return { title: "Topic not found" };
  return pageMetadata({
    title: `${page.topic} signals`,
    description: page.description,
    path: `/topics/${page.slug}`,
  });
}

function signalMetaItem(signal: TopicSignal): IvsBriefItem {
  const dated = briefItemDateLabel(signal.item);
  return {
    date: dated ? signal.item.date : signal.sortDate,
    horizon: signal.facet.horizon,
  };
}

function HorizonChips({
  slug,
  horizon,
}: {
  slug: string;
  horizon: NewsHorizonFilter;
}) {
  return (
    <div role="group" aria-label="Horizon" className="flex flex-wrap gap-2">
      {NEWS_HORIZON_FILTERS.map((filter) => {
        const selected = horizon === filter;
        return (
          <Link
            key={filter}
            href={topicHorizonHref(slug, filter)}
            aria-current={selected ? "page" : undefined}
            className={[
              CHIP_CLASS,
              selected
                ? "bg-white text-zinc-950"
                : "border border-zinc-800 bg-zinc-900 text-zinc-300 hover:border-zinc-600 hover:text-white",
            ].join(" ")}
          >
            {filter}
          </Link>
        );
      })}
    </div>
  );
}

function SignalList({ signals }: { signals: TopicSignal[] }) {
  return (
    <ol className="mt-2 divide-y divide-zinc-800 border-t border-zinc-800">
      {signals.map((signal) => (
        <li key={signal.key} className="py-5">
          <h2 className="text-lg font-semibold leading-snug text-white sm:text-xl">
            <BriefText text={signal.title} />
          </h2>
          <BriefItemMeta item={signalMetaItem(signal)} />
          {signal.keyPoint ? (
            <p className="mt-2 text-sm leading-relaxed text-zinc-300 sm:text-base">
              <BriefText text={signal.keyPoint} />
            </p>
          ) : null}
          <BriefItemSourceList item={signal.item} briefId={signal.briefId} />
          <p className="mt-3 text-sm">
            <Link href={`/briefs/${signal.briefDate}`} className={TEXT_LINK_CLASS}>
              In the {formatBriefDate(signal.briefDate)} brief
            </Link>
          </p>
        </li>
      ))}
    </ol>
  );
}

function EmptySignals({
  page,
  horizon,
  windowEmpty,
}: {
  page: TopicLanding;
  horizon: NewsHorizonFilter;
  windowEmpty: boolean;
}) {
  const archiveHref =
    windowEmpty || horizon === "All"
      ? topicBriefsHref(page.topic)
      : briefArchiveHref("/briefs", page.topic, horizon);
  const label =
    windowEmpty || horizon === "All"
      ? `${page.topic} signals`
      : `${page.topic} signals marked ${horizon}`;

  return (
    <p className="mt-6 text-base leading-relaxed text-zinc-300">
      No {label} in the last 90 days.{" "}
      <Link href={archiveHref} className={TEXT_LINK_CLASS}>
        Browse the full archive.
      </Link>
    </p>
  );
}

export default async function TopicSignalsPage({
  params,
  searchParams,
}: TopicPageProps) {
  const [{ topic: slug }, query] = await Promise.all([params, searchParams]);
  const page = topicLandingBySlug(slug);
  if (!page) notFound();

  const { horizon } = briefFiltersFromSearchParams(query);
  const { briefs, error } = await getPublishedBriefs();
  const windowed = topicSignals(briefs, page.topic, "All");
  const visible =
    horizon === "All" ? windowed : topicSignals(briefs, page.topic, horizon);
  const countLabel = `${visible.signals.length} ${
    visible.signals.length === 1 ? "signal" : "signals"
  }`;

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-200">
      <JsonLd
        data={breadcrumbListJsonLd([
          { name: "Home", path: "/" },
          { name: "Topics", path: "/topics" },
          { name: page.topic, path: `/topics/${page.slug}` },
        ])}
      />
      <PageContainer className="pb-16">
        <article className="max-w-3xl">
          <h1 className="text-3xl font-bold tracking-tight text-white sm:text-4xl">
            {page.topic} — IVS signals
          </h1>
          <p className="mt-4 text-base leading-relaxed text-zinc-300 sm:text-lg">
            {page.intro}
          </p>
          <p className="mt-3 text-sm leading-relaxed text-zinc-400">
            {TOPIC_HORIZON_NOTE}
          </p>
          <p className="mt-4 flex flex-col gap-2 text-sm sm:flex-row sm:flex-wrap sm:gap-x-5 sm:gap-y-2">
            <Link href={topicBriefsHref(page.topic)} className={TEXT_LINK_CLASS}>
              Browse all {page.topic} briefs
            </Link>
            {page.directoryCategory ? (
              <Link href="/directory" className={TEXT_LINK_CLASS}>
                {page.directoryCategory} directory
              </Link>
            ) : null}
            {page.slug === "policy" ? (
              <Link href="/policy/alpr" className={TEXT_LINK_CLASS}>
                State ALPR tracker
              </Link>
            ) : null}
            <Link
              href={`/glossary?topic=${page.slug}`}
              className={TEXT_LINK_CLASS}
            >
              Key terms
            </Link>
          </p>

          <div className="mt-6">
            <HorizonChips slug={page.slug} horizon={horizon} />
          </div>

          {error ? (
            <p className="mt-6 break-all text-sm text-red-400">
              Failed to load briefs: {error}
            </p>
          ) : visible.signals.length === 0 ? (
            <EmptySignals
              page={page}
              horizon={horizon}
              windowEmpty={windowed.signals.length === 0}
            />
          ) : (
            <>
              <p className="mt-4 text-sm text-zinc-500">
                {countLabel}
                {visible.capped
                  ? ", the newest 40 in the last 90 days"
                  : " in the last 90 days"}
              </p>
              <SignalList signals={visible.signals} />
            </>
          )}
        </article>
      </PageContainer>
    </div>
  );
}
