"use client";

import { ExternalLink, Search } from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useState, useSyncExternalStore } from "react";

import { newsTopicChipClass } from "./NewsChips";
import {
  GLOSSARY_TOPIC_FILTERS,
  glossaryDirectoryHref,
  glossaryEntryById,
  glossaryEntryMatchesSearch,
  glossaryEntryMatchesTopic,
  glossaryLetter,
  glossaryTopicQueryValue,
  glossaryTopicSlug,
  parseGlossaryTopicParam,
  type GlossaryEntry,
  type GlossaryTopicFilter,
} from "../lib/glossary";

const CHIP_CLASS =
  "rounded-lg px-3 py-2 text-left text-sm font-medium transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-400";

const TEXT_LINK_CLASS =
  "font-medium text-zinc-100 underline decoration-zinc-600 underline-offset-4 hover:text-white hover:decoration-zinc-300 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-400";

const topicListeners = new Set<() => void>();

function emitTopicChange() {
  topicListeners.forEach((listener) => listener());
}

function subscribeTopic(onStoreChange: () => void) {
  topicListeners.add(onStoreChange);
  window.addEventListener("popstate", onStoreChange);
  return () => {
    topicListeners.delete(onStoreChange);
    window.removeEventListener("popstate", onStoreChange);
  };
}

function getTopicSnapshot(): GlossaryTopicFilter {
  return parseGlossaryTopicParam(
    new URLSearchParams(window.location.search).get("topic"),
  );
}

function getTopicServerSnapshot(): GlossaryTopicFilter {
  return "All";
}

function writeTopicToLocation(topic: GlossaryTopicFilter) {
  const url = new URL(window.location.href);
  const query = glossaryTopicQueryValue(topic);
  if (query) url.searchParams.set("topic", query);
  else url.searchParams.delete("topic");
  window.history.replaceState(
    null,
    "",
    `${url.pathname}${url.search}${url.hash}`,
  );
  emitTopicChange();
}

function GlossaryEntryCard({
  entry,
  onRelatedClick,
}: {
  entry: GlossaryEntry;
  onRelatedClick: (id: string) => void;
}) {
  const related = (entry.related ?? [])
    .map((id) => glossaryEntryById(id))
    .filter((item): item is GlossaryEntry => item !== null);

  return (
    <article
      id={entry.id}
      className="scroll-mt-28 rounded-2xl border border-zinc-800 bg-zinc-900/70 p-5 sm:p-6"
    >
      <div className="flex flex-wrap items-center gap-2">
        <Link
          href={`/topics/${glossaryTopicSlug(entry.topic)}`}
          className={`rounded-full border px-2.5 py-0.5 text-xs font-medium focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-400 ${newsTopicChipClass(entry.topic)}`}
        >
          {entry.topic}
        </Link>
        {entry.aliases && entry.aliases.length > 0 ? (
          <p className="text-xs text-zinc-500">
            Also: {entry.aliases.join(", ")}
          </p>
        ) : null}
      </div>
      <h3 className="mt-3 text-xl font-semibold tracking-tight text-white">
        <a
          href={`#${entry.id}`}
          className="rounded-sm hover:text-zinc-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-400"
        >
          {entry.term}
        </a>
      </h3>
      <p className="mt-3 text-sm leading-relaxed text-zinc-300 sm:text-base">
        {entry.definition}
      </p>
      {entry.whyItMatters ? (
        <p className="mt-3 text-sm leading-relaxed text-zinc-300 sm:text-base">
          <span className="font-medium text-zinc-100">Why it matters: </span>
          {entry.whyItMatters}
        </p>
      ) : null}
      {entry.source ? (
        <p className="mt-3">
          <a
            href={entry.source.url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex max-w-full items-start gap-2 text-sm font-medium text-zinc-300 transition hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-400"
          >
            <ExternalLink className="mt-0.5 size-4 shrink-0" aria-hidden />
            <span className="break-words">{entry.source.label}</span>
          </a>
        </p>
      ) : null}
      <p className="mt-4 flex flex-col gap-2 text-sm sm:flex-row sm:flex-wrap sm:gap-x-5 sm:gap-y-2">
        {entry.directoryCategory ? (
          <Link
            href={glossaryDirectoryHref(entry.directoryCategory)}
            className={TEXT_LINK_CLASS}
          >
            See providers
          </Link>
        ) : null}
        {related.length > 0 ? (
          <span className="text-zinc-400">
            Related:{" "}
            {related.map((item, index) => (
              <span key={item.id}>
                {index > 0 ? ", " : null}
                <a
                  href={`#${item.id}`}
                  className={TEXT_LINK_CLASS}
                  onClick={() => onRelatedClick(item.id)}
                >
                  {item.term}
                </a>
              </span>
            ))}
          </span>
        ) : null}
      </p>
    </article>
  );
}

export default function GlossaryClient({
  entries,
}: {
  entries: GlossaryEntry[];
}) {
  const [query, setQuery] = useState("");
  const topic = useSyncExternalStore(
    subscribeTopic,
    getTopicSnapshot,
    getTopicServerSnapshot,
  );

  useEffect(() => {
    const hash = window.location.hash.replace(/^#/, "");
    if (!hash) return;
    const target = document.getElementById(hash);
    target?.scrollIntoView();
  }, [topic, query]);

  const filtered = useMemo(
    () =>
      entries.filter(
        (entry) =>
          glossaryEntryMatchesTopic(entry, topic) &&
          glossaryEntryMatchesSearch(entry, query),
      ),
    [entries, query, topic],
  );

  const grouped = useMemo(() => {
    const groups: { letter: string; entries: GlossaryEntry[] }[] = [];
    for (const entry of filtered) {
      const letter = glossaryLetter(entry.term);
      const last = groups[groups.length - 1];
      if (last && last.letter === letter) last.entries.push(entry);
      else groups.push({ letter, entries: [entry] });
    }
    return groups;
  }, [filtered]);

  function selectTopic(next: GlossaryTopicFilter) {
    writeTopicToLocation(next);
  }

  function revealRelated(id: string) {
    const target = glossaryEntryById(id);
    if (!target) return;
    const hiddenByTopic = topic !== "All" && target.topic !== topic;
    const hiddenBySearch = !glossaryEntryMatchesSearch(target, query);
    if (hiddenByTopic) writeTopicToLocation("All");
    if (hiddenBySearch) setQuery("");
  }

  return (
    <div>
      <label htmlFor="glossary-search" className="sr-only">
        Search glossary terms
      </label>
      <div className="relative max-w-xl">
        <Search
          className="pointer-events-none absolute left-3 top-1/2 size-5 -translate-y-1/2 text-zinc-500"
          aria-hidden
        />
        <input
          id="glossary-search"
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search terms, aliases, and definitions…"
          className="w-full rounded-xl border border-zinc-800 bg-zinc-900 py-3 pl-11 pr-4 text-sm text-zinc-100 placeholder:text-zinc-500 focus-visible:border-blue-500 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-blue-500/40"
        />
      </div>

      <div
        role="group"
        aria-label="Filter by topic"
        className="mt-4 flex flex-wrap gap-2"
      >
        {GLOSSARY_TOPIC_FILTERS.map((filter) => {
          const selected = topic === filter;
          return (
            <button
              key={filter}
              type="button"
              onClick={() => selectTopic(filter)}
              aria-pressed={selected}
              className={[
                CHIP_CLASS,
                selected
                  ? "bg-white text-zinc-950"
                  : "text-zinc-300 hover:bg-zinc-800",
              ].join(" ")}
            >
              {filter}
            </button>
          );
        })}
      </div>

      <p className="mt-4 text-sm text-zinc-500" role="status">
        Showing {filtered.length} of {entries.length}{" "}
        {entries.length === 1 ? "term" : "terms"}
      </p>

      {filtered.length === 0 ? (
        <p className="mt-6 text-base leading-relaxed text-zinc-300">
          No terms match this search and topic.
        </p>
      ) : (
        <div className="mt-6 space-y-8">
          {grouped.map((group) => (
            <section key={group.letter} aria-labelledby={`glossary-${group.letter}`}>
              <h2
                id={`glossary-${group.letter}`}
                className="text-sm font-semibold uppercase tracking-wider text-zinc-500"
              >
                {group.letter}
              </h2>
              <ol className="mt-3 space-y-4">
                {group.entries.map((entry) => (
                  <li key={entry.id}>
                    <GlossaryEntryCard
                      entry={entry}
                      onRelatedClick={revealRelated}
                    />
                  </li>
                ))}
              </ol>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
