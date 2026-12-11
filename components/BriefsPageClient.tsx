"use client";

import { ExternalLink } from "lucide-react";
import Link from "next/link";

import BriefContinueRow from "./BriefContinueRow";
import {
  briefArchiveHref,
  briefItemFacetMatches,
  briefItemKeyPoint,
  briefItemPrimaryUrl,
  briefItemSiliconNote,
  briefSignalPillClass,
  formatBriefDate,
  itemMatches,
  normalizeBriefItems,
  parseAssessmentMd,
  splitNumberedAssessmentPoints,
  stripBriefMarkdown,
  type BriefItemFacet,
  type IvsBriefRow,
} from "../lib/briefs";
import {
  BriefItemMeta,
  BriefItemSourceList,
  BriefSiliconNote,
} from "./BriefItemMeta";
import { buildBriefContinue } from "../lib/brief-continue";
import { briefPageUrl, briefShareText } from "../lib/brief-share";
import BriefShare from "./BriefShare";
import { BriefText } from "./BriefText";
import { newsTopicChipClass } from "./NewsChips";
import { PageContainer } from "./PageContainer";
import {
  NEWS_HORIZON_FILTERS,
  type NewsHorizonFilter,
} from "../lib/news-horizons";
import {
  NEWS_TOPIC_FILTERS,
  type NewsTopicFilter,
} from "../lib/news-topics";

export type BriefSidebarItem = {
  id: string;
  brief_date: string;
  title: string;
  signal_level: string | null;
  facets: BriefItemFacet[];
};

const FILTER_CHIP_CLASS =
  "rounded-full px-3 py-1.5 text-sm font-medium transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-400";
const FILTER_CHIP_SELECTED = "bg-white text-zinc-950";
const FILTER_CHIP_IDLE =
  "border border-zinc-800 bg-zinc-900 text-zinc-300 hover:border-zinc-600 hover:text-white";

function topicChipClass(filter: NewsTopicFilter, selected: boolean): string {
  if (selected) return `${FILTER_CHIP_CLASS} ${FILTER_CHIP_SELECTED}`;
  if (filter === "All") return `${FILTER_CHIP_CLASS} ${FILTER_CHIP_IDLE}`;
  return `${FILTER_CHIP_CLASS} border ${newsTopicChipClass(filter)} hover:opacity-90`;
}

function horizonChipClass(selected: boolean): string {
  return `${FILTER_CHIP_CLASS} ${selected ? FILTER_CHIP_SELECTED : FILTER_CHIP_IDLE}`;
}

function formatBriefDateShort(briefDate: string): string {
  const date = new Date(`${briefDate}T12:00:00`);
  if (Number.isNaN(date.getTime())) return briefDate;
  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function AssessmentBlock({
  label,
  body,
}: {
  label: string;
  body: string;
}) {
  const isSignalLevel = label.toLowerCase().includes("signal");
  const points = isSignalLevel ? [body] : splitNumberedAssessmentPoints(body);
  const asList = !isSignalLevel && points.length >= 2;

  return (
    <div>
      <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
        {label}
      </h3>
      {asList ? (
        <ol className="mt-2 list-decimal space-y-2 pl-5 text-base leading-relaxed text-zinc-300">
          {points.map((point, index) => (
            <li key={`${label}-${index}`}>{point}</li>
          ))}
        </ol>
      ) : (
        <p className="mt-1.5 text-base leading-relaxed text-zinc-300">{body}</p>
      )}
    </div>
  );
}

function BriefDetail({
  brief,
  showContinue = false,
  topic,
  horizon,
}: {
  brief: IvsBriefRow;
  showContinue?: boolean;
  topic: NewsTopicFilter;
  horizon: NewsHorizonFilter;
}) {
  const items = normalizeBriefItems(brief.items).filter((item) => {
    const title = typeof item.title === "string" ? item.title.trim() : "";
    return Boolean(title || briefItemKeyPoint(item));
  });
  const signal = brief.signal_level?.trim() || null;
  const assessmentRaw = brief.assessment_md?.trim() || "";
  const assessment = assessmentRaw ? parseAssessmentMd(assessmentRaw) : null;

  const assessmentSections: { label: string; body: string }[] = [];
  if (assessment?.signalLevel) {
    assessmentSections.push({
      label: "Signal level",
      body: assessment.signalLevel,
    });
  }
  if (assessment?.notableTrends) {
    assessmentSections.push({
      label: "Notable trends",
      body: assessment.notableTrends,
    });
  }
  if (assessment?.gaps) {
    assessmentSections.push({ label: "Gaps", body: assessment.gaps });
  }
  if (assessment) {
    for (const row of assessment.other) {
      assessmentSections.push(row);
    }
    if (assessmentSections.length === 0 && assessment.plainFallback) {
      assessmentSections.push({
        label: "Assessment",
        body: assessment.plainFallback,
      });
    }
  }

  const continueModel = showContinue ? buildBriefContinue(brief) : null;
  const filterActive = topic !== "All" || horizon !== "All";
  const matchCount = filterActive
    ? items.filter((item) => itemMatches(item, topic, horizon)).length
    : items.length;

  return (
    <article className="overflow-hidden rounded-2xl border border-zinc-700/80 bg-zinc-900/70">
      <div aria-hidden className="h-0.5 w-full bg-blue-600" />

      <div className="px-5 py-6 sm:px-7 sm:py-8">
        <header>
          <p className="mb-3 text-xs font-semibold uppercase tracking-wider text-zinc-500">
            IVS Briefs
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <time
              dateTime={brief.brief_date}
              className="rounded-full border border-zinc-700 bg-zinc-950/60 px-3 py-1 font-mono text-xs text-zinc-300 sm:text-sm"
            >
              {formatBriefDate(brief.brief_date)}
            </time>
            {signal && (
              <span
                className={`rounded-full border px-3 py-1 text-xs font-semibold uppercase tracking-wide sm:text-sm ${briefSignalPillClass(signal)}`}
              >
                {signal}
              </span>
            )}
            <div className="ml-auto">
              <BriefShare
                text={briefShareText(brief)}
                url={briefPageUrl(brief.brief_date)}
              />
            </div>
          </div>
          <h1 className="mt-4 text-3xl font-bold tracking-tight text-white sm:text-4xl">
            {brief.title}
          </h1>
        </header>

        {assessmentSections.length > 0 && (
          <section className="mt-6 border-t border-zinc-800 pt-6">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
              Overall assessment
            </h2>
            <div className="mt-4 space-y-4">
              {assessmentSections.map((section) => (
                <AssessmentBlock
                  key={section.label}
                  label={section.label}
                  body={section.body}
                />
              ))}
            </div>
          </section>
        )}

        <section className="mt-6">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
            Signals ({items.length})
          </h2>
          {filterActive ? (
            <p className="mt-2 text-sm text-zinc-400">
              {matchCount} of {items.length} signals match {topic} · {horizon}
            </p>
          ) : null}

          {items.length === 0 ? (
            <p className="mt-4 text-base text-zinc-400">
              No structured items for this brief.
            </p>
          ) : (
            <ol className="mt-2 divide-y divide-zinc-800 border-t border-zinc-800">
              {items.map((item, index) => {
                const title =
                  (typeof item.title === "string" && item.title.trim()) ||
                  `Signal ${index + 1}`;
                const keyPoint = briefItemKeyPoint(item);
                const why =
                  typeof item.why_it_matters === "string"
                    ? item.why_it_matters.trim()
                    : "";
                const silicon = briefItemSiliconNote(item);
                const url = briefItemPrimaryUrl(item);
                const matches =
                  !filterActive || itemMatches(item, topic, horizon);

                return (
                  <li
                    key={`${title}-${index}`}
                    className={
                      matches ? "py-5 first:pt-5" : "py-5 first:pt-5 opacity-40"
                    }
                  >
                    <div className="flex items-start gap-3 sm:gap-4">
                      <span className="w-6 shrink-0 pt-0.5 font-mono text-sm text-zinc-500">
                        {index + 1}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-start justify-between gap-3">
                          <h3 className="text-lg font-medium tracking-tight text-zinc-100 sm:text-xl">
                            <BriefText text={title} />
                          </h3>
                          {url && (
                            <a
                              href={url}
                              target="_blank"
                              rel="noopener noreferrer"
                              data-ivs-entity="brief"
                              data-ivs-id={brief.id}
                              aria-label={`Open source for ${stripBriefMarkdown(title)}`}
                              className="shrink-0 rounded-lg border border-zinc-700 bg-zinc-950 p-2 text-zinc-300 transition hover:border-zinc-500 hover:text-zinc-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-400"
                            >
                              <ExternalLink
                                className="size-4"
                                aria-hidden
                              />
                            </a>
                          )}
                        </div>

                        <BriefItemMeta item={item} />

                        {keyPoint && (
                          <div className="mt-3">
                            <p className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
                              Key point
                            </p>
                            <p className="mt-1.5 text-base leading-relaxed text-zinc-300">
                              <BriefText text={keyPoint} />
                            </p>
                          </div>
                        )}

                        {(why || silicon) && (
                          <div className="mt-3">
                            {why ? (
                              <>
                                <p className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
                                  Why it matters
                                </p>
                                <p className="mt-1.5 text-base leading-relaxed text-zinc-300">
                                  <BriefText text={why} />
                                </p>
                              </>
                            ) : null}
                            <BriefSiliconNote item={item} />
                          </div>
                        )}

                        <BriefItemSourceList item={item} briefId={brief.id} />
                      </div>
                    </div>
                  </li>
                );
              })}
            </ol>
          )}
        </section>

        {continueModel ? <BriefContinueRow model={continueModel} /> : null}
      </div>
    </article>
  );
}

export default function BriefsPageClient({
  briefs,
  selectedBrief,
  loadError = null,
  showContinue = false,
  topic = "All",
  horizon = "All",
  archivePath = "/briefs",
}: {
  briefs: BriefSidebarItem[];
  selectedBrief: IvsBriefRow | null;
  loadError?: string | null;
  showContinue?: boolean;
  topic?: NewsTopicFilter;
  horizon?: NewsHorizonFilter;
  archivePath?: string;
}) {
  const selectedDate = selectedBrief?.brief_date ?? null;
  const filterActive = topic !== "All" || horizon !== "All";
  const visibleBriefs = filterActive
    ? briefs.filter((brief) =>
        brief.facets.some((facet) =>
          briefItemFacetMatches(facet, topic, horizon),
        ),
      )
    : briefs;
  const briefCountLabel = `${visibleBriefs.length} ${
    visibleBriefs.length === 1 ? "brief" : "briefs"
  }`;

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-200">
      <PageContainer className="pb-16">
        {loadError && (
          <p className="mb-6 text-sm text-red-400">
            Failed to load briefs: {loadError}
          </p>
        )}

        {!loadError && briefs.length === 0 && (
          <div className="max-w-3xl">
            <h1 className="text-3xl font-bold tracking-tight text-white sm:text-4xl">
              IVS Briefs
            </h1>
            <p className="mt-3 text-base text-zinc-400 sm:text-lg">
              No briefs published yet.
            </p>
          </div>
        )}

        {briefs.length > 0 && (
          <div className="flex flex-col gap-8 lg:flex-row lg:gap-10">
            <aside
              className="w-full min-w-0 overflow-hidden lg:w-64 lg:shrink-0"
              aria-label="Brief archive"
            >
              <div className="mb-4 flex flex-col gap-2">
                <div
                  role="group"
                  aria-label="Topic"
                  className="flex flex-wrap gap-2"
                >
                  {NEWS_TOPIC_FILTERS.map((filter) => {
                    const selected = topic === filter;
                    return (
                      <Link
                        key={filter}
                        href={briefArchiveHref(archivePath, filter, horizon)}
                        scroll={false}
                        aria-current={selected ? "page" : undefined}
                        className={topicChipClass(filter, selected)}
                      >
                        {filter}
                      </Link>
                    );
                  })}
                </div>
                <div
                  role="group"
                  aria-label="Horizon"
                  className="flex flex-wrap gap-2"
                >
                  {NEWS_HORIZON_FILTERS.map((filter) => {
                    const selected = horizon === filter;
                    return (
                      <Link
                        key={filter}
                        href={briefArchiveHref(archivePath, topic, filter)}
                        scroll={false}
                        aria-current={selected ? "page" : undefined}
                        className={horizonChipClass(selected)}
                      >
                        {filter}
                      </Link>
                    );
                  })}
                </div>
              </div>
              <p className="mb-3 text-xs text-zinc-500">{briefCountLabel}</p>
              <h2 className="mb-3 text-xs font-semibold uppercase tracking-wider text-zinc-500">
                Archive
              </h2>
              {visibleBriefs.length === 0 ? (
                <p className="text-sm leading-relaxed text-zinc-400">
                  No briefs match this topic and horizon.{" "}
                  <Link
                    href={archivePath}
                    className="font-medium text-zinc-100 underline decoration-zinc-600 underline-offset-2 hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-400"
                  >
                    Clear filters
                  </Link>
                </p>
              ) : (
                <nav
                  aria-label="Prior briefs"
                  className="flex w-full min-w-0 flex-wrap gap-2 lg:flex-col lg:gap-1"
                >
                  {visibleBriefs.map((brief) => {
                    const selected = brief.brief_date === selectedDate;
                    return (
                      <Link
                        key={brief.id}
                        href={briefArchiveHref(
                          `/briefs/${brief.brief_date}`,
                          topic,
                          horizon,
                        )}
                        aria-current={selected ? "page" : undefined}
                        className={[
                          "block w-full min-w-0 max-w-full overflow-hidden rounded-lg px-3 py-2 text-left transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-400",
                          selected
                            ? "bg-white text-zinc-950"
                            : "text-zinc-300 hover:bg-zinc-800 hover:text-white",
                        ].join(" ")}
                      >
                        <span
                          className={[
                            "block font-mono text-xs",
                            selected ? "text-zinc-600" : "text-zinc-500",
                          ].join(" ")}
                        >
                          {formatBriefDateShort(brief.brief_date)}
                        </span>
                        <span
                          className="mt-0.5 block truncate text-sm font-medium"
                          title={brief.title}
                        >
                          {brief.title}
                        </span>
                      </Link>
                    );
                  })}
                </nav>
              )}
            </aside>

            <main className="min-w-0 flex-1">
              {selectedBrief ? (
                <BriefDetail
                  brief={selectedBrief}
                  showContinue={showContinue}
                  topic={topic}
                  horizon={horizon}
                />
              ) : filterActive ? (
                <p className="text-base text-zinc-400">
                  No briefs match this topic and horizon.{" "}
                  <Link
                    href={archivePath}
                    className="font-medium text-zinc-100 underline decoration-zinc-600 underline-offset-2 hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-400"
                  >
                    Clear filters
                  </Link>
                </p>
              ) : (
                <p className="text-base text-zinc-400">
                  Select a brief from the archive.
                </p>
              )}
            </main>
          </div>
        )}
      </PageContainer>
    </div>
  );
}
