import { ExternalLink } from "lucide-react";

import {
  briefItemDateLabel,
  briefItemHorizon,
  briefItemLinks,
  briefItemSiliconNote,
  briefItemTopic,
  briefItemUnlinkedSource,
  type IvsBriefItem,
  type IvsBriefSource,
} from "../lib/briefs";
import { BriefText } from "./BriefText";
import { NewsHorizonChip, NewsTopicChip } from "./NewsChips";

export function BriefItemMeta({ item }: { item: IvsBriefItem }) {
  const date = briefItemDateLabel(item);
  const topic = briefItemTopic(item);
  const horizon = briefItemHorizon(item);
  if (!date && !topic && !horizon) return null;

  return (
    <div className="mt-2 flex flex-wrap items-center gap-2">
      {date ? (
        <time
          dateTime={date.dateTime ?? undefined}
          className="text-xs text-zinc-400"
        >
          {date.label}
        </time>
      ) : null}
      {topic ? <NewsTopicChip topic={topic} /> : null}
      {horizon ? <NewsHorizonChip horizon={horizon} /> : null}
    </div>
  );
}

export function BriefSiliconNote({ item }: { item: IvsBriefItem }) {
  const note = briefItemSiliconNote(item);
  if (!note) return null;
  return (
    <p className="mt-2 text-sm leading-relaxed text-zinc-500">
      <span className="font-medium text-zinc-400">Silicon note: </span>
      <BriefText text={note} />
    </p>
  );
}

function BriefSourceAnchor({
  source,
  briefId,
}: {
  source: IvsBriefSource;
  briefId: string;
}) {
  return (
    <a
      href={source.url}
      target="_blank"
      rel="noopener noreferrer"
      data-ivs-entity="brief"
      data-ivs-id={briefId}
      className="inline-flex max-w-full items-start gap-2 text-sm font-medium text-zinc-300 transition hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-400"
    >
      <ExternalLink className="mt-0.5 size-4 shrink-0" aria-hidden />
      <span className="break-words">{source.label}</span>
    </a>
  );
}

export function BriefItemSourceList({
  item,
  briefId,
}: {
  item: IvsBriefItem;
  briefId: string;
}) {
  const links = briefItemLinks(item);
  const unlinked = briefItemUnlinkedSource(item);
  if (links.length === 0 && !unlinked) return null;

  return (
    <div className="mt-4">
      <p className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
        {links.length > 1 ? "Sources" : "Source"}
      </p>
      {links.length > 0 ? (
        <ul className="mt-2 space-y-1.5">
          {links.map((source, index) => (
            <li key={`${source.url}-${index}`}>
              <BriefSourceAnchor source={source} briefId={briefId} />
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-2 text-sm text-zinc-400">{unlinked}</p>
      )}
    </div>
  );
}
