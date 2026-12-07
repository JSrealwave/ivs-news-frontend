import {
  briefItemKeyPoint,
  formatBriefDate,
  normalizeBriefItems,
  parseAssessmentMd,
  stripBriefMarkdown,
  type IvsBriefRow,
} from "./briefs";
import { SITE_URL } from "./site";

function clip(text: string, max: number): string {
  const clean = text.replace(/\s+/g, " ").trim();
  if (clean.length <= max) return clean;
  const cut = clean.slice(0, max - 1);
  const lastSpace = cut.lastIndexOf(" ");
  const base = lastSpace > Math.floor(max * 0.6) ? cut.slice(0, lastSpace) : cut;
  return `${base.trim()}…`;
}

/** Short lines for the share post and the OG card. Prefer “why it matters”, then titles. */
export function briefHighlights(
  brief: IvsBriefRow,
  limit = 2,
  maxLen = 140,
): string[] {
  const items = normalizeBriefItems(brief.items);
  const lines: string[] = [];

  for (const item of items) {
    const why =
      typeof item.why_it_matters === "string" ? item.why_it_matters.trim() : "";
    const title = typeof item.title === "string" ? item.title.trim() : "";
    const keyPoint = briefItemKeyPoint(item);
    const line = stripBriefMarkdown(why || keyPoint || title);
    if (!line) continue;
    lines.push(clip(line, maxLen));
    if (lines.length >= limit) return lines;
  }

  if (lines.length > 0) return lines;

  const assessment = brief.assessment_md?.trim()
    ? parseAssessmentMd(brief.assessment_md)
    : null;
  const fromAssessment =
    assessment?.signalLevel || assessment?.notableTrends || assessment?.plainFallback;
  if (fromAssessment) return [clip(fromAssessment, 180)];

  const title = brief.title?.trim();
  return title ? [clip(title, 180)] : [];
}

const GENERIC_BRIEF_TITLE = /^ivs\s*\/\s*edge ai research brief$/i;

export function isGenericBriefTitle(title: string): boolean {
  return GENERIC_BRIEF_TITLE.test(title.trim());
}

/** Lead item headlines, in brief order, with markdown stripped. */
export function briefLeadHeadlines(brief: IvsBriefRow, limit = 2): string[] {
  const headlines: string[] = [];
  for (const item of normalizeBriefItems(brief.items)) {
    const raw = typeof item.title === "string" ? item.title.trim() : "";
    if (!raw) continue;
    const clean = stripBriefMarkdown(raw);
    if (!clean || isGenericBriefTitle(clean)) continue;
    headlines.push(clean);
    if (headlines.length >= limit) break;
  }
  return headlines;
}

/**
 * Distinctive document title: the brief date plus the lead headline(s).
 * The stored row title is the same series name on every brief, so it is not used.
 */
export function briefDocumentTitle(brief: IvsBriefRow, maxLen = 140): string {
  const date = formatBriefDate(brief.brief_date);
  const headlines = briefLeadHeadlines(brief, 2);
  const stored = brief.title?.trim() ?? "";
  const primary =
    headlines[0] ?? (stored && !isGenericBriefTitle(stored) ? stored : "");
  if (!primary) return `${date} brief`;

  const withFirst = `${date}: ${primary}`;
  const second = headlines[1];
  if (!second) return clip(withFirst, maxLen);
  const withSecond = `${withFirst}; ${second}`;
  if (withSecond.length <= maxLen) return withSecond;
  return clip(withFirst, maxLen);
}

/** Archive line under the date. One lead headline; the column truncates it. */
export function briefArchiveLabel(brief: IvsBriefRow): string {
  const headline = briefLeadHeadlines(brief, 1)[0];
  if (headline) return headline;
  const stored = brief.title?.trim() ?? "";
  if (stored && !isGenericBriefTitle(stored)) return stored;
  return "Weekday brief";
}

function firstTakeaway(brief: IvsBriefRow, headline?: string): string {
  for (const item of normalizeBriefItems(brief.items)) {
    const why =
      typeof item.why_it_matters === "string" ? item.why_it_matters.trim() : "";
    if (!why) continue;
    const clean = stripBriefMarkdown(why);
    if (!clean) continue;
    if (headline && clean.toLowerCase() === headline.toLowerCase()) continue;
    return clean;
  }

  const highlight = briefHighlights(brief, 1, 180)[0];
  if (!highlight) return "";
  if (headline && highlight.toLowerCase() === headline.toLowerCase()) return "";
  return highlight;
}

/** One-line description for metadata, link previews, and RSS. */
export function briefMetaDescription(brief: IvsBriefRow, maxLen = 200): string {
  const date = formatBriefDate(brief.brief_date);
  const headline = briefLeadHeadlines(brief, 1)[0];
  const signal = brief.signal_level?.trim();
  const takeaway = firstTakeaway(brief, headline);
  const parts = [
    date,
    signal ? `Signal: ${signal}` : null,
    takeaway || headline || null,
  ].filter((part): part is string => Boolean(part));
  if (parts.length === 0) return clip(`${date} brief`, maxLen);
  return clip(parts.join(". "), maxLen);
}

/** Pre-filled X post. The URL is passed separately to the intent endpoint. */
export function briefShareText(brief: IvsBriefRow): string {
  const lines = [
    `IVS / Edge AI Research Brief — ${formatBriefDate(brief.brief_date)}`,
  ];
  const signal = brief.signal_level?.trim();
  if (signal) lines.push(`Signal: ${signal}`);
  lines.push(...briefHighlights(brief, 2, 90));

  while (lines.length > 2 && lines.join("\n").length > 240) {
    lines.pop();
  }

  const text = lines.join("\n");
  if (text.length <= 240) return text;
  return `${text.slice(0, 239).trimEnd()}…`;
}

export function briefPageUrl(briefDate: string): string {
  return `${SITE_URL}/briefs/${briefDate}`;
}
