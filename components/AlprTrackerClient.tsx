"use client";

import { ExternalLink } from "lucide-react";
import { useMemo, useState } from "react";

import {
  ALPR_TYPE_FILTERS,
  alprEntryMatchesType,
  type AlprSource,
  type AlprTrackerEntry,
  type AlprTypeFilter,
} from "../lib/alpr-tracker";

const CHIP_CLASS =
  "rounded-lg px-3 py-2 text-left text-sm font-medium transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-400";

function SourceLink({ source }: { source: AlprSource }) {
  return (
    <a
      href={source.url}
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex max-w-full items-start gap-2 text-sm font-medium text-zinc-300 transition hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-400"
    >
      <ExternalLink className="mt-0.5 size-4 shrink-0" aria-hidden />
      <span className="break-words">{source.label}</span>
    </a>
  );
}

function EntryCard({ entry }: { entry: AlprTrackerEntry }) {
  const sources = [entry.primarySource, ...(entry.additionalSources ?? [])];

  return (
    <article className="rounded-2xl border border-zinc-800 bg-zinc-900/70 p-5 sm:p-6">
      <div className="flex flex-wrap items-center gap-2">
        <p className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
          {entry.state} · {entry.stateCode}
        </p>
        <span className="rounded-full border border-zinc-700 bg-zinc-950 px-2.5 py-0.5 text-xs text-zinc-300">
          {entry.type}
        </span>
        {entry.primaryTextPending ? (
          <span className="rounded-full border border-amber-700/80 bg-amber-950/80 px-2.5 py-0.5 text-xs font-medium text-amber-200">
            Primary text pending
          </span>
        ) : null}
      </div>
      <h2 className="mt-3 text-xl font-semibold tracking-tight text-white">
        {entry.title}
      </h2>
      <p className="mt-1 text-sm text-zinc-400">{entry.measure}</p>
      {entry.sponsor ? (
        <p className="mt-1 text-sm text-zinc-500">{entry.sponsor}</p>
      ) : null}

      <dl className="mt-4 space-y-3 text-sm leading-relaxed text-zinc-300 sm:text-base">
        <div>
          <dt className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
            Status
          </dt>
          <dd className="mt-1">{entry.status}</dd>
        </div>
        <div>
          <dt className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
            Key dates
          </dt>
          <dd className="mt-1">
            <ul className="list-disc space-y-1 pl-5">
              {entry.keyDates.map((date) => (
                <li key={date}>{date}</li>
              ))}
            </ul>
          </dd>
        </div>
      </dl>

      <div className="mt-4">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
          What it does
        </h3>
        <ul className="mt-2 list-disc space-y-1.5 pl-5 text-sm leading-relaxed text-zinc-300 sm:text-base">
          {entry.whatItDoes.map((bullet) => (
            <li key={bullet}>{bullet}</li>
          ))}
        </ul>
      </div>

      <p className="mt-4 text-sm leading-relaxed text-zinc-300 sm:text-base">
        <span className="font-medium text-zinc-100">Why it matters: </span>
        {entry.whyItMatters}
      </p>

      <div className="mt-4">
        <p className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
          {sources.length > 1 ? "Sources" : "Source"}
        </p>
        <ul className="mt-2 space-y-1.5">
          {sources.map((source) => (
            <li key={source.url}>
              <SourceLink source={source} />
            </li>
          ))}
        </ul>
      </div>
    </article>
  );
}

export default function AlprTrackerClient({
  entries,
}: {
  entries: AlprTrackerEntry[];
}) {
  const [type, setType] = useState<AlprTypeFilter>("All");

  const filtered = useMemo(
    () => entries.filter((entry) => alprEntryMatchesType(entry, type)),
    [entries, type],
  );

  return (
    <div>
      <div
        role="group"
        aria-label="Filter by type"
        className="flex flex-wrap gap-2"
      >
        {ALPR_TYPE_FILTERS.map((filter) => {
          const selected = type === filter;
          return (
            <button
              key={filter}
              type="button"
              onClick={() => setType(filter)}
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
        {entries.length === 1 ? "entry" : "entries"}
      </p>

      {filtered.length === 0 ? (
        <p className="mt-6 text-base leading-relaxed text-zinc-300">
          No entries match this type.
        </p>
      ) : (
        <ol className="mt-6 space-y-4">
          {filtered.map((entry) => (
            <li key={`${entry.stateCode}-${entry.measure}`}>
              <EntryCard entry={entry} />
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
