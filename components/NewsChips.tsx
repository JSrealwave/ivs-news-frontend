import { newsHorizonLabel, type NewsHorizon } from "../lib/news-horizons";
import type { NewsTopic } from "../lib/news-topics";

const TOPIC_CHIP_CLASS: Record<NewsTopic, string> = {
  LPR: "border-sky-700/80 bg-sky-950/80 text-sky-200",
  VMS: "border-violet-700/80 bg-violet-950/80 text-violet-200",
  Edge: "border-emerald-700/80 bg-emerald-950/80 text-emerald-200",
  Policy: "border-amber-700/80 bg-amber-950/80 text-amber-200",
  Lab: "border-rose-700/80 bg-rose-950/80 text-rose-200",
  Other: "border-zinc-700 bg-zinc-900 text-zinc-300",
};

export function newsTopicChipClass(topic: NewsTopic): string {
  return TOPIC_CHIP_CLASS[topic];
}

export function NewsTopicChip({ topic }: { topic: NewsTopic }) {
  return (
    <span
      className={`rounded-full border px-2.5 py-0.5 text-xs font-medium ${TOPIC_CHIP_CLASS[topic]}`}
    >
      {topic}
    </span>
  );
}

export function NewsHorizonChip({ horizon }: { horizon: NewsHorizon }) {
  return (
    <span className="rounded-full border border-zinc-700 bg-zinc-950 px-2.5 py-0.5 text-xs text-zinc-400">
      {newsHorizonLabel(horizon)}
    </span>
  );
}
