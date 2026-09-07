export const NEWS_HORIZONS = ["now", "on_deck"] as const;

export type NewsHorizon = (typeof NEWS_HORIZONS)[number];

export const NEWS_HORIZON_FILTERS = ["All", "Now", "On deck"] as const;

export type NewsHorizonFilter = (typeof NEWS_HORIZON_FILTERS)[number];

const HORIZON_TAG_RE = /^horizon:(now|on_deck)$/i;

/** Obvious future silicon / lab R&D — default is now. */
const ON_DECK_TERMS = [
  "orin nano 2",
  "h1 2027",
  "h2 2027",
  "coming 2027",
  "ships 2027",
  "internvideo",
  "csi-vad",
  "tapvid",
  "world labs",
  "worldlabs",
];

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function haystackHasTerm(haystack: string, term: string): boolean {
  const needle = term.toLowerCase();
  if (needle.includes(" ")) {
    return haystack.includes(needle);
  }
  const pattern = new RegExp(`\\b${escapeRegExp(needle)}\\b`, "i");
  return pattern.test(haystack);
}

export function newsHorizonFromEntities(
  entities: (string | null | undefined)[] | null | undefined,
): NewsHorizon | null {
  if (!entities) return null;
  for (const raw of entities) {
    if (typeof raw !== "string") continue;
    const match = HORIZON_TAG_RE.exec(raw.trim());
    if (!match) continue;
    return match[1].toLowerCase() === "on_deck" ? "on_deck" : "now";
  }
  return null;
}

export function parseNewsHorizonParam(
  value: string | null | undefined,
): NewsHorizonFilter {
  if (!value) return "All";
  switch (value.trim().toLowerCase().replace(/[\s-]+/g, "_")) {
    case "all":
      return "All";
    case "now":
      return "Now";
    case "on_deck":
      return "On deck";
    default:
      return "All";
  }
}

export function newsHorizonQueryValue(
  horizon: NewsHorizonFilter,
): string | null {
  if (horizon === "All") return null;
  return horizon === "On deck" ? "on_deck" : "now";
}

export function newsHorizonLabel(horizon: NewsHorizon): "Now" | "On deck" {
  return horizon === "on_deck" ? "On deck" : "Now";
}

export function parseStoredHorizon(
  value: string | null | undefined,
): NewsHorizon | null {
  if (!value) return null;
  switch (value.trim().toLowerCase().replace(/[\s-]+/g, "_")) {
    case "now":
      return "now";
    case "on_deck":
      return "on_deck";
    default:
      return null;
  }
}

export function classifyNewsHorizon(
  ...parts: (string | null | undefined)[]
): NewsHorizon {
  const stored = newsHorizonFromEntities(parts);
  if (stored) return stored;

  const haystack = parts
    .filter((part): part is string => typeof part === "string" && part.trim().length > 0)
    .join(" ")
    .toLowerCase();

  if (!haystack.trim()) return "now";
  if (ON_DECK_TERMS.some((term) => haystackHasTerm(haystack, term))) {
    return "on_deck";
  }
  return "now";
}

export function resolveNewsHorizon(options: {
  stored?: string | null;
  entities?: (string | null | undefined)[] | null;
  title?: string | null;
  domain?: string | null;
}): NewsHorizon {
  const fromColumn = parseStoredHorizon(options.stored);
  if (fromColumn) return fromColumn;
  const fromEntities = newsHorizonFromEntities(options.entities);
  if (fromEntities) return fromEntities;
  return classifyNewsHorizon(options.title, options.domain);
}
