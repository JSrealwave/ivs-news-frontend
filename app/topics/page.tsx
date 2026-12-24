import type { Metadata } from "next";
import Link from "next/link";

import JsonLd from "../../components/JsonLd";
import { PageContainer } from "../../components/PageContainer";
import { getPublishedBriefs } from "../../lib/briefs";
import { pageMetadata } from "../../lib/seo";
import { breadcrumbListJsonLd } from "../../lib/structured-data";
import { TOPIC_LANDINGS, topicSignals } from "../../lib/topic-pages";

export const metadata: Metadata = pageMetadata({
  title: "Topics",
  description:
    "LPR, VMS, Edge, Policy, and Lab signals from published IVS briefs, newest first.",
  path: "/topics",
});

export const revalidate = 3600;

export default async function TopicsIndexPage() {
  const { briefs, error } = await getPublishedBriefs();

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-200">
      <JsonLd
        data={breadcrumbListJsonLd([
          { name: "Home", path: "/" },
          { name: "Topics", path: "/topics" },
        ])}
      />
      <PageContainer className="pb-16">
        <div className="max-w-5xl">
          <h1 className="text-3xl font-bold tracking-tight text-white sm:text-4xl">
            Topics
          </h1>
          <p className="mt-4 max-w-3xl text-base leading-relaxed text-zinc-300 sm:text-lg">
            Item-level signals from published briefs, one taxonomy topic at a
            time. Newest first, from the last 90 days.
          </p>

          {error ? (
            <p className="mt-6 break-all text-sm text-red-400">
              Failed to load briefs: {error}
            </p>
          ) : null}

          <ul className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {TOPIC_LANDINGS.map((page) => {
              const { signals, capped } = topicSignals(briefs, page.topic, "All");
              const count = signals.length;
              const countLabel = error
                ? "Count unavailable"
                : capped
                  ? "40 signals in the last 90 days"
                  : count === 1
                    ? "1 signal in the last 90 days"
                    : `${count} signals in the last 90 days`;

              return (
                <li key={page.slug}>
                  <Link
                    href={`/topics/${page.slug}`}
                    className="flex h-full flex-col rounded-2xl border border-zinc-800 bg-zinc-900/70 p-5 transition hover:border-zinc-600 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-400"
                  >
                    <h2 className="text-xl font-semibold tracking-tight text-white">
                      {page.topic}
                    </h2>
                    <p className="mt-2 flex-1 text-sm leading-relaxed text-zinc-400">
                      {page.intro}
                    </p>
                    <p className="mt-4 text-sm font-medium text-zinc-200">
                      {countLabel}
                    </p>
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      </PageContainer>
    </div>
  );
}
