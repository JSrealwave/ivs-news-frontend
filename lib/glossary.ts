import glossaryData from "../data/glossary.json";
import {
  DIRECTORY_CATEGORIES,
  type DirectoryCategoryFilter,
} from "./directory";

export const GLOSSARY_TOPICS = ["LPR", "VMS", "Edge", "Policy", "Lab"] as const;

export type GlossaryTopic = (typeof GLOSSARY_TOPICS)[number];

export const GLOSSARY_TOPIC_FILTERS = ["All", ...GLOSSARY_TOPICS] as const;

export type GlossaryTopicFilter = (typeof GLOSSARY_TOPIC_FILTERS)[number];

export type GlossaryDirectoryCategory = Exclude<DirectoryCategoryFilter, "All">;

export type GlossarySource = {
  label: string;
  url: string;
};

export type GlossaryEntry = {
  id: string;
  term: string;
  aliases?: string[];
  topic: GlossaryTopic;
  definition: string;
  whyItMatters?: string;
  related?: string[];
  directoryCategory?: GlossaryDirectoryCategory;
  source?: GlossarySource;
};

const ID_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const DIRECTORY_CATEGORY_SET = new Set<string>(
  DIRECTORY_CATEGORIES.filter((category) => category !== "All"),
);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function requiredString(value: unknown, field: string): string {
  if (typeof value !== "string" || !value.trim()) {
    throw new Error(`Glossary: missing ${field}`);
  }
  return value.trim();
}

function optionalStringList(value: unknown, field: string): string[] | undefined {
  if (value === undefined) return undefined;
  if (!Array.isArray(value) || value.length === 0) {
    throw new Error(`Glossary: ${field} must be a non-empty string array`);
  }
  return value.map((item, index) => requiredString(item, `${field}[${index}]`));
}

function parseTopic(value: unknown): GlossaryTopic {
  const topic = requiredString(value, "topic");
  if ((GLOSSARY_TOPICS as readonly string[]).includes(topic)) {
    return topic as GlossaryTopic;
  }
  throw new Error(`Glossary: unknown topic ${topic}`);
}

function parseDirectoryCategory(
  value: unknown,
): GlossaryDirectoryCategory | undefined {
  if (value === undefined) return undefined;
  const category = requiredString(value, "directoryCategory");
  if (!DIRECTORY_CATEGORY_SET.has(category)) {
    throw new Error(`Glossary: unknown directoryCategory ${category}`);
  }
  return category as GlossaryDirectoryCategory;
}

function parseSource(value: unknown): GlossarySource | undefined {
  if (value === undefined) return undefined;
  if (!isRecord(value)) {
    throw new Error("Glossary: source must be an object");
  }
  const url = requiredString(value.url, "source.url");
  if (!/^https:\/\//i.test(url)) {
    throw new Error("Glossary: source.url must be https");
  }
  if (/ipvm\.com/i.test(url)) {
    throw new Error("Glossary: source.url must not cite IPVM");
  }
  return {
    label: requiredString(value.label, "source.label"),
    url,
  };
}

function parseEntry(value: unknown, index: number): GlossaryEntry {
  if (!isRecord(value)) {
    throw new Error(`Glossary: entry ${index} is not an object`);
  }

  const id = requiredString(value.id, "id");
  if (!ID_PATTERN.test(id)) {
    throw new Error(`Glossary: id ${id} must be a lowercase slug`);
  }

  const aliases = optionalStringList(value.aliases, "aliases");
  const related = optionalStringList(value.related, "related");
  const whyItMatters =
    typeof value.whyItMatters === "string" && value.whyItMatters.trim()
      ? value.whyItMatters.trim()
      : undefined;
  const directoryCategory = parseDirectoryCategory(value.directoryCategory);
  const source = parseSource(value.source);

  return {
    id,
    term: requiredString(value.term, "term"),
    topic: parseTopic(value.topic),
    definition: requiredString(value.definition, "definition"),
    ...(aliases ? { aliases } : {}),
    ...(whyItMatters ? { whyItMatters } : {}),
    ...(related ? { related } : {}),
    ...(directoryCategory ? { directoryCategory } : {}),
    ...(source ? { source } : {}),
  };
}

function loadEntries(): GlossaryEntry[] {
  if (!Array.isArray(glossaryData)) {
    throw new Error("Glossary: JSON must be an array of terms");
  }

  const entries = glossaryData.map((entry, index) => parseEntry(entry, index));
  const ids = new Set<string>();
  const terms = new Set<string>();

  for (const entry of entries) {
    if (ids.has(entry.id)) {
      throw new Error(`Glossary: duplicate id ${entry.id}`);
    }
    ids.add(entry.id);
    const termKey = entry.term.toLowerCase();
    if (terms.has(termKey)) {
      throw new Error(`Glossary: duplicate term ${entry.term}`);
    }
    terms.add(termKey);
  }

  for (const entry of entries) {
    for (const relatedId of entry.related ?? []) {
      if (relatedId === entry.id) {
        throw new Error(`Glossary: ${entry.id} cannot relate to itself`);
      }
      if (!ids.has(relatedId)) {
        throw new Error(
          `Glossary: ${entry.id} related id ${relatedId} does not exist`,
        );
      }
    }
  }

  return entries.sort((a, b) => a.term.localeCompare(b.term, "en"));
}

const ENTRIES = loadEntries();
const ENTRIES_BY_ID = new Map(ENTRIES.map((entry) => [entry.id, entry]));

/** Glossary terms sorted alphabetically by term. */
export function getGlossaryEntries(): GlossaryEntry[] {
  return ENTRIES;
}

export function glossaryEntryById(id: string): GlossaryEntry | null {
  return ENTRIES_BY_ID.get(id) ?? null;
}

export function glossaryTopicSlug(topic: GlossaryTopic): string {
  return topic.toLowerCase();
}

/** `?topic=` slug. Invalid or missing values fall back to All. */
export function parseGlossaryTopicParam(
  value: string | null | undefined,
): GlossaryTopicFilter {
  if (!value) return "All";
  switch (value.trim().toLowerCase()) {
    case "all":
      return "All";
    case "lpr":
      return "LPR";
    case "vms":
      return "VMS";
    case "edge":
      return "Edge";
    case "policy":
      return "Policy";
    case "lab":
      return "Lab";
    default:
      return "All";
  }
}

export function glossaryTopicQueryValue(
  topic: GlossaryTopicFilter,
): string | null {
  if (topic === "All") return null;
  return glossaryTopicSlug(topic);
}

export function glossaryHref(topic: GlossaryTopicFilter = "All"): string {
  const query = glossaryTopicQueryValue(topic);
  return query ? `/glossary?topic=${query}` : "/glossary";
}

export function glossaryEntryMatchesTopic(
  entry: GlossaryEntry,
  filter: GlossaryTopicFilter,
): boolean {
  return filter === "All" || entry.topic === filter;
}

export function glossaryEntryMatchesSearch(
  entry: GlossaryEntry,
  query: string,
): boolean {
  const needle = query.trim().toLowerCase();
  if (!needle) return true;
  const haystack = [entry.term, ...(entry.aliases ?? []), entry.definition]
    .join(" ")
    .toLowerCase();
  return haystack.includes(needle);
}

/**
 * Directory already uses `?category=` on continue chips.
 * Fall back to `/directory` when a term has no directory category.
 */
export function glossaryDirectoryHref(
  category: GlossaryDirectoryCategory | undefined,
): string {
  if (!category) return "/directory";
  return `/directory?category=${encodeURIComponent(category)}`;
}

export function glossaryLetter(term: string): string {
  const letter = term.trim().charAt(0).toUpperCase();
  return /[A-Z]/.test(letter) ? letter : "#";
}
