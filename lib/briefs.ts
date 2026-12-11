import {
  classifyNewsHorizon,
  newsHorizonQueryValue,
  parseNewsHorizonParam,
  parseStoredHorizon,
  type NewsHorizon,
  type NewsHorizonFilter,
} from "./news-horizons";
import {
  classifyNewsTopic,
  newsTopicQueryValue,
  parseNewsTopicParam,
  parseStoredTopic,
  type NewsTopic,
  type NewsTopicFilter,
} from "./news-topics";
import { getSupabaseServerClient } from "./supabase/server";

export type IvsBriefSource = {
  label: string;
  url: string;
};

/** One item inside an IVS brief `items` jsonb array. */
export type IvsBriefItem = {
  title?: string;
  summary?: string;
  key_point?: string;
  why_it_matters?: string;
  silicon_note?: string;
  url?: string;
  source?: string;
  sources?: IvsBriefSource[];
  date?: string;
  topic?: string;
  horizon?: string;
  entities?: string[];
  signal_level?: string;
  [key: string]: unknown;
};

/** Row shape for public.ivs_briefs (Supabase select). */
export type IvsBriefRow = {
  id: string;
  brief_date: string; // YYYY-MM-DD
  title: string;
  source: string;
  markdown: string;
  signal_level: string | null;
  assessment_md: string | null;
  items: IvsBriefItem[];
  entity_names: string[] | null;
  published: boolean;
  created_at: string | null;
  updated_at: string | null;
};

export const IVS_BRIEF_SELECT_FIELDS =
  "id,brief_date,title,source,markdown,signal_level,assessment_md,items,entity_names,published,created_at,updated_at";

export type GetLatestBriefResult = {
  brief: IvsBriefRow | null;
  error: string | null;
};

export function formatBriefDate(briefDate: string): string {
  const date = new Date(`${briefDate}T12:00:00`);
  if (Number.isNaN(date.getTime())) return briefDate;
  return date.toLocaleDateString("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
  });
}

export function normalizeBriefItems(items: unknown): IvsBriefItem[] {
  if (!Array.isArray(items)) return [];
  return items.filter(
    (item): item is IvsBriefItem =>
      item != null && typeof item === "object" && !Array.isArray(item),
  );
}

export function briefItemKeyPoint(item: IvsBriefItem): string {
  const keyPoint =
    typeof item.key_point === "string" ? item.key_point.trim() : "";
  if (keyPoint) return keyPoint;
  const summary = typeof item.summary === "string" ? item.summary.trim() : "";
  return summary;
}

function normalizeBriefRow(row: IvsBriefRow): IvsBriefRow {
  return {
    ...row,
    items: normalizeBriefItems(row.items),
  };
}

export async function getLatestBrief(): Promise<GetLatestBriefResult> {
  const supabase = getSupabaseServerClient();
  if (!supabase) {
    return {
      brief: null,
      error:
        "Supabase is not configured. Add SUPABASE_URL/SUPABASE_ANON_KEY or NEXT_PUBLIC_SUPABASE_URL/NEXT_PUBLIC_SUPABASE_ANON_KEY.",
    };
  }

  const { data, error } = await supabase
    .from("ivs_briefs")
    .select(IVS_BRIEF_SELECT_FIELDS)
    .eq("published", true)
    .order("brief_date", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (error) {
    return { brief: null, error: error.message };
  }

  if (!data) {
    return { brief: null, error: null };
  }

  return {
    brief: normalizeBriefRow(data as IvsBriefRow),
    error: null,
  };
}

export type GetPublishedBriefsResult = {
  briefs: IvsBriefRow[];
  error: string | null;
};

export async function getPublishedBriefs(options?: {
  sinceDate?: string;
}): Promise<GetPublishedBriefsResult> {
  const supabase = getSupabaseServerClient();
  if (!supabase) {
    return {
      briefs: [],
      error:
        "Supabase is not configured. Add SUPABASE_URL/SUPABASE_ANON_KEY or NEXT_PUBLIC_SUPABASE_URL/NEXT_PUBLIC_SUPABASE_ANON_KEY.",
    };
  }

  let query = supabase
    .from("ivs_briefs")
    .select(IVS_BRIEF_SELECT_FIELDS)
    .eq("published", true)
    .order("brief_date", { ascending: false });

  if (options?.sinceDate) {
    query = query.gte("brief_date", options.sinceDate);
  }

  const { data, error } = await query;

  if (error) {
    return { briefs: [], error: error.message };
  }

  return {
    briefs: ((data ?? []) as IvsBriefRow[]).map(normalizeBriefRow),
    error: null,
  };
}

export type BriefSitemapEntry = {
  brief_date: string;
  updated_at: string | null;
};

/**
 * Every published brief date, newest first.
 * Pages through PostgREST so a default row cap cannot drop the tail of the archive.
 * Selects only the columns the sitemap needs.
 */
export async function listPublishedBriefSitemapEntries(): Promise<{
  briefs: BriefSitemapEntry[];
  error: string | null;
}> {
  const supabase = getSupabaseServerClient();
  if (!supabase) {
    return {
      briefs: [],
      error:
        "Supabase is not configured. Add SUPABASE_URL/SUPABASE_ANON_KEY or NEXT_PUBLIC_SUPABASE_URL/NEXT_PUBLIC_SUPABASE_ANON_KEY.",
    };
  }

  const pageSize = 1000;
  const briefs: BriefSitemapEntry[] = [];
  const seen = new Set<string>();
  let from = 0;

  for (;;) {
    const { data, error, count } = await supabase
      .from("ivs_briefs")
      .select("brief_date,updated_at", { count: "exact" })
      .eq("published", true)
      .order("brief_date", { ascending: false })
      .range(from, from + pageSize - 1);

    if (error) {
      return { briefs, error: error.message };
    }

    const rows = (data ?? []) as BriefSitemapEntry[];
    const seenBefore = seen.size;
    for (const row of rows) {
      if (!row?.brief_date || seen.has(row.brief_date)) continue;
      seen.add(row.brief_date);
      briefs.push(row);
    }

    // Stop if this page added nothing. A server that repeats the same rows
    // (or ignores the range) must not spin.
    if (rows.length === 0 || seen.size === seenBefore) break;
    const total = typeof count === "number" ? count : null;
    from += rows.length;
    if (total != null && seen.size >= total) break;
    if (total == null && rows.length < pageSize) break;
  }

  return { briefs, error: null };
}

export type GetBriefByDateResult = {
  brief: IvsBriefRow | null;
  error: string | null;
};

export async function getBriefByDate(
  briefDate: string,
): Promise<GetBriefByDateResult> {
  const supabase = getSupabaseServerClient();
  if (!supabase) {
    return {
      brief: null,
      error:
        "Supabase is not configured. Add SUPABASE_URL/SUPABASE_ANON_KEY or NEXT_PUBLIC_SUPABASE_URL/NEXT_PUBLIC_SUPABASE_ANON_KEY.",
    };
  }

  const { data, error } = await supabase
    .from("ivs_briefs")
    .select(IVS_BRIEF_SELECT_FIELDS)
    .eq("published", true)
    .eq("brief_date", briefDate)
    .maybeSingle();

  if (error) {
    return { brief: null, error: error.message };
  }

  if (!data) {
    return { brief: null, error: null };
  }

  return {
    brief: normalizeBriefRow(data as IvsBriefRow),
    error: null,
  };
}

export function briefSignalPillClass(signalLevel: string | null): string {
  const level = (signalLevel ?? "").toLowerCase();
  if (
    level.includes("critical") ||
    level.includes("high") ||
    level.includes("elevated")
  ) {
    return "border-amber-500/40 bg-amber-500/15 text-amber-200";
  }
  if (level.includes("medium") || level.includes("moderate")) {
    return "border-sky-500/40 bg-sky-500/15 text-sky-200";
  }
  if (level.includes("low")) {
    return "border-emerald-500/40 bg-emerald-500/15 text-emerald-200";
  }
  return "border-zinc-600 bg-zinc-800 text-zinc-300";
}

/** Strip common markdown chrome for clean UI text. */
export function stripBriefMarkdown(text: string): string {
  let out = text;
  out = out.replace(/\[([^\]]+)\]\((https?:\/\/[^)]+)\)/g, "$1");
  out = out.replace(/\*\*(.+?)\*\*/g, "$1");
  out = out.replace(/\*(.+?)\*/g, "$1");
  out = out.replace(/`([^`]+)`/g, "$1");
  out = out.replace(/^>\s?/gm, "");
  out = out.replace(/\s+/g, " ").trim();
  return out;
}

/** Remove tool/product sample references from user-visible assessment copy. */
export function sanitizeAssessmentCopy(text: string): string {
  let out = text;
  out = out.replace(/\bin the Tavily sample\b/gi, "in this brief");
  out = out.replace(/\bin this Tavily sample\b/gi, "in this brief");
  out = out.replace(/\bthe Tavily sample\b/gi, "this brief");
  out = out.replace(/\ba Tavily sample\b/gi, "this brief");
  out = out.replace(/\bTavily sample\b/gi, "this brief");
  out = out.replace(/\bTavily\b/gi, "");
  out = out.replace(/\s{2,}/g, " ");
  out = out.replace(/\s+([.,;:!?])/g, "$1");
  return out.trim();
}

function cleanAssessmentText(text: string): string {
  return sanitizeAssessmentCopy(stripBriefMarkdown(text));
}

/**
 * Split inline numbered points ("1) … 2) …") into separate items.
 * Returns a single-item array when no numbered list is detected.
 */
export function splitNumberedAssessmentPoints(text: string): string[] {
  const trimmed = text.trim();
  if (!trimmed) return [];

  const parts = trimmed
    .split(/(?=\b\d+\)\s)/)
    .map((part) => part.trim())
    .filter(Boolean);

  if (parts.length >= 2 && parts.every((part) => /^\d+\)\s/.test(part))) {
    return parts.map((part) => part.replace(/^\d+\)\s*/, "").trim()).filter(Boolean);
  }

  return [trimmed];
}

export type BriefAssessmentSections = {
  signalLevel?: string;
  notableTrends?: string;
  gaps?: string;
  other: { label: string; body: string }[];
  plainFallback?: string;
};

/**
 * Parse Overall assessment markdown (usually a 2-column table) into
 * labeled prose sections with no markdown syntax left for the UI.
 */
export function parseAssessmentMd(md: string): BriefAssessmentSections {
  const raw = md.trim();
  if (!raw) {
    return { other: [] };
  }

  const rows: { label: string; body: string }[] = [];
  for (const line of raw.split("\n")) {
    const trimmed = line.trim();
    if (!trimmed.startsWith("|")) continue;
    if (/^\|\s*[-:|\s]+\|$/.test(trimmed)) continue; // separator
    if (/^\|\s*\|\s*\|$/.test(trimmed)) continue; // empty header row

    const cells = trimmed
      .replace(/^\|/, "")
      .replace(/\|$/, "")
      .split("|")
      .map((cell) => cleanAssessmentText(cell));

    if (cells.length < 2) continue;
    const label = cells[0] ?? "";
    const body = cells.slice(1).join(" ").trim();
    if (!label && !body) continue;
    // Skip decorative empty-label rows without content
    if (!body) continue;
    rows.push({ label: label || "Note", body });
  }

  const result: BriefAssessmentSections = { other: [] };

  for (const row of rows) {
    const key = row.label.toLowerCase();
    if (key.includes("signal")) {
      result.signalLevel = row.body;
    } else if (key.includes("trend")) {
      result.notableTrends = row.body;
    } else if (key.includes("gap")) {
      result.gaps = row.body;
    } else {
      result.other.push(row);
    }
  }

  if (
    !result.signalLevel &&
    !result.notableTrends &&
    !result.gaps &&
    result.other.length === 0
  ) {
    // Non-table assessment: strip markdown and keep as paragraphs.
    const plain = raw
      .split(/\n{2,}/)
      .map((block) => cleanAssessmentText(block.replace(/\n/g, " ")))
      .filter(Boolean)
      .join("\n\n");
    result.plainFallback = plain || cleanAssessmentText(raw);
  }

  return result;
}

export function briefItemSourceLabel(item: IvsBriefItem): string | null {
  if (typeof item.source === "string" && item.source.trim()) {
    return stripBriefMarkdown(item.source);
  }
  return null;
}

const ITEM_ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export function briefItemDateLabel(item: IvsBriefItem): {
  label: string;
  dateTime: string | null;
} | null {
  const raw = typeof item.date === "string" ? item.date.trim() : "";
  if (!raw) return null;
  if (ITEM_ISO_DATE_RE.test(raw)) {
    return { label: formatBriefDate(raw), dateTime: raw };
  }
  return { label: raw, dateTime: null };
}

export function briefItemTopic(item: IvsBriefItem): NewsTopic | null {
  return parseStoredTopic(typeof item.topic === "string" ? item.topic : null);
}

export function briefItemHorizon(item: IvsBriefItem): NewsHorizon | null {
  return parseStoredHorizon(
    typeof item.horizon === "string" ? item.horizon : null,
  );
}

export type BriefItemFacet = {
  topic: NewsTopic;
  horizon: NewsHorizon;
};

export type BriefArchiveSearchParams = {
  topic?: string | string[];
  horizon?: string | string[];
};

/** A signal the brief page lists: a title or a key point. */
function isBriefSignalItem(item: IvsBriefItem): boolean {
  const title = typeof item.title === "string" ? item.title.trim() : "";
  return Boolean(title || briefItemKeyPoint(item));
}

function briefItemEntityTags(item: IvsBriefItem): string[] {
  if (!Array.isArray(item.entities)) return [];
  return item.entities.filter((entry): entry is string => typeof entry === "string");
}

/**
 * Stored `item.topic` / `item.horizon` win. Otherwise classify the title and
 * key point with the same helpers /news uses, including entity tags when the
 * column is empty. Horizon defaults to Now.
 */
function resolveBriefItemFacet(item: IvsBriefItem): BriefItemFacet {
  const title = typeof item.title === "string" ? item.title : "";
  const keyPoint = briefItemKeyPoint(item);
  const entities = briefItemEntityTags(item);
  return {
    topic: briefItemTopic(item) ?? classifyNewsTopic(title, keyPoint, ...entities),
    horizon:
      briefItemHorizon(item) ?? classifyNewsHorizon(title, keyPoint, ...entities),
  };
}

/** Topic/horizon pair for each signal in the brief. */
export function briefFacets(brief: { items?: unknown }): BriefItemFacet[] {
  return normalizeBriefItems(brief.items)
    .filter(isBriefSignalItem)
    .map(resolveBriefItemFacet);
}

export function briefItemFacetMatches(
  facet: BriefItemFacet,
  topic: NewsTopicFilter,
  horizon: NewsHorizonFilter,
): boolean {
  if (topic !== "All" && facet.topic !== topic) return false;
  if (horizon === "Now" && facet.horizon !== "now") return false;
  if (horizon === "On deck" && facet.horizon !== "on_deck") return false;
  return true;
}

/** True when this signal matches both the topic and the horizon. */
export function itemMatches(
  item: IvsBriefItem,
  topic: NewsTopicFilter,
  horizon: NewsHorizonFilter,
): boolean {
  return briefItemFacetMatches(resolveBriefItemFacet(item), topic, horizon);
}

export function briefMatchesFilters(
  brief: { items?: unknown },
  topic: NewsTopicFilter,
  horizon: NewsHorizonFilter,
): boolean {
  if (topic === "All" && horizon === "All") return true;
  return briefFacets(brief).some((facet) =>
    briefItemFacetMatches(facet, topic, horizon),
  );
}

export function briefFiltersFromSearchParams(params: BriefArchiveSearchParams): {
  topic: NewsTopicFilter;
  horizon: NewsHorizonFilter;
} {
  const topic = Array.isArray(params.topic) ? params.topic[0] : params.topic;
  const horizon = Array.isArray(params.horizon)
    ? params.horizon[0]
    : params.horizon;
  return {
    topic: parseNewsTopicParam(topic),
    horizon: parseNewsHorizonParam(horizon),
  };
}

/** Filter query for archive links. All/All omits the query string. */
export function briefArchiveHref(
  path: string,
  topic: NewsTopicFilter,
  horizon: NewsHorizonFilter,
): string {
  const params = new URLSearchParams();
  const topicValue = newsTopicQueryValue(topic);
  const horizonValue = newsHorizonQueryValue(horizon);
  if (topicValue) params.set("topic", topicValue);
  if (horizonValue) params.set("horizon", horizonValue);
  const query = params.toString();
  return query ? `${path}?${query}` : path;
}

export function briefItemSiliconNote(item: IvsBriefItem): string | null {
  const note =
    typeof item.silicon_note === "string" ? item.silicon_note.trim() : "";
  return note || null;
}

function isIpvmUrl(url: string): boolean {
  try {
    let host = new URL(url).hostname.toLowerCase();
    if (host.startsWith("www.")) host = host.slice(4);
    return host === "ipvm.com" || host.endsWith(".ipvm.com");
  } catch {
    return false;
  }
}

/** Clickable sources. `sources` wins; older items fall back to the single `url`. */
export function briefItemLinks(item: IvsBriefItem): IvsBriefSource[] {
  if (Array.isArray(item.sources)) {
    const links: IvsBriefSource[] = [];
    for (const entry of item.sources) {
      if (entry == null || typeof entry !== "object" || Array.isArray(entry)) {
        continue;
      }
      const record = entry as { label?: unknown; url?: unknown };
      const url = typeof record.url === "string" ? record.url.trim() : "";
      if (!url || isIpvmUrl(url)) continue;
      const label =
        typeof record.label === "string" && record.label.trim()
          ? stripBriefMarkdown(record.label)
          : "View source";
      links.push({ label: label || "View source", url });
    }
    return links;
  }

  const url = typeof item.url === "string" ? item.url.trim() : "";
  if (!url || isIpvmUrl(url)) return [];
  return [{ label: briefItemSourceLabel(item) || "View source", url }];
}

export function briefItemPrimaryUrl(item: IvsBriefItem): string | null {
  return briefItemLinks(item)[0]?.url ?? null;
}

/** Source text with no link, for older items that stored a label and no URL. */
export function briefItemUnlinkedSource(item: IvsBriefItem): string | null {
  if (Array.isArray(item.sources) || briefItemLinks(item).length > 0) {
    return null;
  }
  const url = typeof item.url === "string" ? item.url.trim() : "";
  if (url && isIpvmUrl(url)) return null;
  return briefItemSourceLabel(item);
}
