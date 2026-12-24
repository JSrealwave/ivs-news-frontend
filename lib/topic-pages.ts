import {
  briefArchiveHref,
  briefItemDateLabel,
  briefItemFacet,
  briefItemFacetMatches,
  briefItemKeyPoint,
  isBriefSignalItem,
  normalizeBriefItems,
  type BriefItemFacet,
  type IvsBriefItem,
  type IvsBriefRow,
} from "./briefs";
import type { DirectoryCategoryFilter } from "./directory";
import type { NewsHorizonFilter } from "./news-horizons";
import type { NewsTopic } from "./news-topics";

export const TOPIC_SIGNAL_WINDOW_DAYS = 90;
export const TOPIC_SIGNAL_CAP = 40;

export const TOPIC_HORIZON_NOTE =
  "Now = on the truck, in an RFP or in council this quarter. On deck = expected to matter inside a 36–84 month refresh window.";

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

export type TopicLanding = {
  slug: string;
  topic: Exclude<NewsTopic, "Other">;
  intro: string;
  description: string;
  directoryCategory: DirectoryCategoryFilter | null;
};

/** Landing pages. Other stays off this list so `/topics/other` 404s. */
export const TOPIC_LANDINGS: readonly TopicLanding[] = [
  {
    slug: "lpr",
    topic: "LPR",
    intro:
      "License plate recognition and ALPR: deployments, contracts, audits and plate-reader vendors.",
    description:
      "License plate recognition and ALPR signals from published IVS briefs: deployments, contracts, audits, and plate-reader vendors.",
    directoryCategory: "LPR/OCR",
  },
  {
    slug: "vms",
    topic: "VMS",
    intro:
      "Video management, VSaaS, NVRs, forensic search and video platforms.",
    description:
      "Video management signals from published IVS briefs: VSaaS, NVRs, forensic search, and video platforms.",
    directoryCategory: "VMS",
  },
  {
    slug: "edge",
    topic: "Edge",
    intro:
      "Embedded and on-device AI: SoCs, NPUs, Jetson/Hailo/Qualcomm-class edge boxes and camera SDKs.",
    description:
      "Edge AI signals from published IVS briefs: SoCs, NPUs, Jetson, Hailo, and Qualcomm-class boxes, plus camera SDKs.",
    directoryCategory: "Edge AI Hardware",
  },
  {
    slug: "policy",
    topic: "Policy",
    intro:
      "Legislation, council votes, procurement rules, privacy and biometrics regulation.",
    description:
      "Policy signals from published IVS briefs: legislation, council votes, procurement rules, privacy, and biometrics regulation.",
    directoryCategory: null,
  },
  {
    slug: "lab",
    topic: "Lab",
    intro:
      "Research and model releases (papers, YOLO-family drops, VLM/VAD work) that aren't shipping SKUs yet.",
    description:
      "Lab signals from published IVS briefs: research papers, YOLO-family model drops, and VLM/VAD work that is not a shipping SKU yet.",
    directoryCategory: null,
  },
];

const LANDINGS_BY_SLUG = new Map(
  TOPIC_LANDINGS.map((page) => [page.slug, page]),
);

export function topicLandingBySlug(slug: string): TopicLanding | null {
  return LANDINGS_BY_SLUG.get(slug) ?? null;
}

/** Archive link using the brief filter encoding (`topic=lpr`). */
export function topicBriefsHref(topic: TopicLanding["topic"]): string {
  return briefArchiveHref("/briefs", topic, "All");
}

/** Horizon chip link. The topic lives in the path, so the query is horizon only. */
export function topicHorizonHref(
  slug: string,
  horizon: NewsHorizonFilter,
): string {
  return briefArchiveHref(`/topics/${slug}`, "All", horizon);
}

/** UTC calendar day, `days` before `now`, as YYYY-MM-DD. Inclusive window start. */
export function topicSignalCutoff(
  now = new Date(),
  days = TOPIC_SIGNAL_WINDOW_DAYS,
): string {
  const cutoff = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()),
  );
  cutoff.setUTCDate(cutoff.getUTCDate() - days);
  return cutoff.toISOString().slice(0, 10);
}

export type TopicSignal = {
  key: string;
  briefId: string;
  briefDate: string;
  item: IvsBriefItem;
  facet: BriefItemFacet;
  sortDate: string;
  title: string;
  keyPoint: string;
};

export type TopicSignalWindow = {
  signals: TopicSignal[];
  capped: boolean;
};

function signalSortDate(item: IvsBriefItem, briefDate: string): string | null {
  const labeled = briefItemDateLabel(item);
  const candidate = labeled?.dateTime ?? briefDate;
  return ISO_DATE.test(candidate) ? candidate : null;
}

/**
 * Item-level signals for one topic, using `briefItemFacet` / `briefItemFacetMatches`
 * (the same pair `itemMatches` uses for the archive filter).
 * Last 90 days, newest first, then at most 40 — whichever set is smaller.
 */
export function topicSignals(
  briefs: readonly IvsBriefRow[],
  topic: TopicLanding["topic"],
  horizon: NewsHorizonFilter,
  now = new Date(),
): TopicSignalWindow {
  const cutoff = topicSignalCutoff(now);
  const rows: TopicSignal[] = [];

  for (const brief of briefs) {
    const items = normalizeBriefItems(brief.items);
    items.forEach((item, index) => {
      if (!isBriefSignalItem(item)) return;
      const facet = briefItemFacet(item);
      if (!briefItemFacetMatches(facet, topic, horizon)) return;
      const sortDate = signalSortDate(item, brief.brief_date);
      if (!sortDate || sortDate < cutoff) return;
      const rawTitle = typeof item.title === "string" ? item.title.trim() : "";
      const keyPoint = briefItemKeyPoint(item);
      rows.push({
        key: `${brief.id}:${index}`,
        briefId: brief.id,
        briefDate: brief.brief_date,
        item,
        facet,
        sortDate,
        title: rawTitle || keyPoint,
        keyPoint: rawTitle && keyPoint !== rawTitle ? keyPoint : "",
      });
    });
  }

  rows.sort((a, b) =>
    a.sortDate < b.sortDate ? 1 : a.sortDate > b.sortDate ? -1 : 0,
  );
  return {
    signals: rows.slice(0, TOPIC_SIGNAL_CAP),
    capped: rows.length > TOPIC_SIGNAL_CAP,
  };
}
