import type { ReactNode } from "react";

/** Turn leftover brief markdown into emphasis. Plain text passes through unchanged. */
export function BriefText({ text }: { text: string }) {
  const nodes: ReactNode[] = [];
  const inline =
    /\*\*([^*\n]+)\*\*|__([^_\n]+)__|`([^`\n]+)`|\*([^*\n]+)\*/g;
  let last = 0;
  let index = 0;

  for (const match of text.matchAll(inline)) {
    const start = match.index ?? 0;
    if (start > last) nodes.push(text.slice(last, start));

    const bold = match[1] ?? match[2];
    const code = match[3];
    const italic = match[4];

    if (bold != null) {
      nodes.push(
        <strong key={index} className="font-bold text-zinc-50">
          {bold}
        </strong>,
      );
    } else if (code != null) {
      nodes.push(
        <code key={index} className="font-mono text-[0.92em] text-zinc-100">
          {code}
        </code>,
      );
    } else if (italic != null) {
      nodes.push(<em key={index}>{italic}</em>);
    }

    last = start + match[0].length;
    index += 1;
  }

  if (last < text.length) nodes.push(text.slice(last));
  if (nodes.length === 0) return text;
  return <>{nodes}</>;
}
