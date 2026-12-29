import trackerData from "../data/alpr-state-tracker.json";

export const ALPR_MEASURE_TYPES = [
  "Enacted law",
  "Bill",
  "State policy action",
] as const;

export type AlprMeasureType = (typeof ALPR_MEASURE_TYPES)[number];

export const ALPR_TYPE_FILTERS = ["All", ...ALPR_MEASURE_TYPES] as const;

export type AlprTypeFilter = (typeof ALPR_TYPE_FILTERS)[number];

export type AlprSource = {
  label: string;
  url: string;
};

export type AlprTrackerEntry = {
  state: string;
  stateCode: string;
  measure: string;
  title: string;
  type: AlprMeasureType;
  status: string;
  keyDates: string[];
  whatItDoes: string[];
  whyItMatters: string;
  primarySource: AlprSource;
  additionalSources?: AlprSource[];
  lastVerified: string;
  sponsor?: string;
  primaryTextPending?: boolean;
};

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
const MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
] as const;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function requiredString(value: unknown, field: string): string {
  if (typeof value !== "string" || !value.trim()) {
    throw new Error(`ALPR tracker: missing ${field}`);
  }
  return value.trim();
}

function requiredStringList(value: unknown, field: string): string[] {
  if (!Array.isArray(value) || value.length === 0) {
    throw new Error(`ALPR tracker: missing ${field}`);
  }
  return value.map((item, index) => requiredString(item, `${field}[${index}]`));
}

function parseSource(value: unknown, field: string): AlprSource {
  if (!isRecord(value)) {
    throw new Error(`ALPR tracker: missing ${field}`);
  }
  const url = requiredString(value.url, `${field}.url`);
  if (!/^https:\/\//i.test(url)) {
    throw new Error(`ALPR tracker: ${field}.url must be https`);
  }
  return {
    label: requiredString(value.label, `${field}.label`),
    url,
  };
}

function parseMeasureType(value: unknown): AlprMeasureType {
  const type = requiredString(value, "type");
  if ((ALPR_MEASURE_TYPES as readonly string[]).includes(type)) {
    return type as AlprMeasureType;
  }
  throw new Error(`ALPR tracker: unknown type ${type}`);
}

function parseEntry(value: unknown, index: number): AlprTrackerEntry {
  if (!isRecord(value)) {
    throw new Error(`ALPR tracker: entry ${index} is not an object`);
  }

  const lastVerified = requiredString(value.lastVerified, "lastVerified");
  if (!ISO_DATE.test(lastVerified)) {
    throw new Error(`ALPR tracker: lastVerified must be YYYY-MM-DD`);
  }

  const additionalSources = Array.isArray(value.additionalSources)
    ? value.additionalSources.map((source, sourceIndex) =>
        parseSource(source, `additionalSources[${sourceIndex}]`),
      )
    : undefined;

  const sponsor =
    typeof value.sponsor === "string" && value.sponsor.trim()
      ? value.sponsor.trim()
      : undefined;

  return {
    state: requiredString(value.state, "state"),
    stateCode: requiredString(value.stateCode, "stateCode"),
    measure: requiredString(value.measure, "measure"),
    title: requiredString(value.title, "title"),
    type: parseMeasureType(value.type),
    status: requiredString(value.status, "status"),
    keyDates: requiredStringList(value.keyDates, "keyDates"),
    whatItDoes: requiredStringList(value.whatItDoes, "whatItDoes"),
    whyItMatters: requiredString(value.whyItMatters, "whyItMatters"),
    primarySource: parseSource(value.primarySource, "primarySource"),
    ...(additionalSources && additionalSources.length > 0
      ? { additionalSources }
      : {}),
    lastVerified,
    ...(sponsor ? { sponsor } : {}),
    ...(value.primaryTextPending === true ? { primaryTextPending: true } : {}),
  };
}

function loadEntries(): AlprTrackerEntry[] {
  if (!isRecord(trackerData) || !Array.isArray(trackerData.entries)) {
    throw new Error("ALPR tracker: JSON must contain an entries array");
  }
  return trackerData.entries
    .map((entry, index) => parseEntry(entry, index))
    .sort((a, b) => a.state.localeCompare(b.state));
}

const ENTRIES = loadEntries();

/** Tracker rows sorted by state name. */
export function getAlprTrackerEntries(): AlprTrackerEntry[] {
  return ENTRIES;
}

/** Latest `lastVerified` date across entries, as YYYY-MM-DD. */
export function alprTrackerLastVerified(
  entries: readonly AlprTrackerEntry[] = ENTRIES,
): string {
  return entries.reduce(
    (latest, entry) =>
      entry.lastVerified > latest ? entry.lastVerified : latest,
    entries[0]?.lastVerified ?? "",
  );
}

/** `2026-12-28` → `Dec 28, 2026`. */
export function formatAlprTrackerDate(isoDate: string): string {
  if (!ISO_DATE.test(isoDate)) return isoDate;
  const [year, month, day] = isoDate.split("-");
  const monthLabel = MONTHS[Number(month) - 1];
  if (!monthLabel) return isoDate;
  return `${monthLabel} ${Number(day)}, ${year}`;
}

export function alprEntryMatchesType(
  entry: AlprTrackerEntry,
  filter: AlprTypeFilter,
): boolean {
  return filter === "All" || entry.type === filter;
}
