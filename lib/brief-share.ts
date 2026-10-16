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

/** One-line description for metadata and link previews. */
export function briefMetaDescription(brief: IvsBriefRow): string {
  const signal = brief.signal_level?.trim();
  const highlight = briefHighlights(brief, 1)[0];
  const parts = [signal ? `Signal: ${signal}` : null, highlight].filter(
    (part): part is string => Boolean(part),
  );
  if (parts.length === 0) return clip(brief.title || "IVS / Edge AI Research Brief", 200);
  return clip(parts.join(" — "), 200);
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

  let text = lines.join("\n");
  if (text.length <= 240) return text;
  return `${text.slice(0, 239).trimEnd()}…`;
}

export function briefPageUrl(briefDate: string): string {
  return `${SITE_URL}/briefs/${briefDate}`;
}
