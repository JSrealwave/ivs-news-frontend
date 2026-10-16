import { ImageResponse } from "next/og";

import { formatBriefDate, type IvsBriefRow } from "./briefs";
import { briefHighlights } from "./brief-share";

export const ogSize = { width: 1200, height: 630 };
export const ogContentType = "image/png";

function signalTone(signal: string): { border: string; color: string } {
  const level = signal.toLowerCase();
  if (
    level.includes("critical") ||
    level.includes("high") ||
    level.includes("elevated")
  ) {
    return { border: "#f59e0b", color: "#fcd34d" };
  }
  if (level.includes("medium") || level.includes("moderate")) {
    return { border: "#38bdf8", color: "#bae6fd" };
  }
  if (level.includes("low")) {
    return { border: "#34d399", color: "#a7f3d0" };
  }
  return { border: "#52525b", color: "#e4e4e7" };
}

export function briefOgImage(brief: IvsBriefRow | null) {
  const date = brief ? formatBriefDate(brief.brief_date) : "Weekday brief";
  const signal = brief?.signal_level?.trim() || null;
  const tone = signalTone(signal ?? "");
  const lines = brief
    ? briefHighlights(brief, 2)
    : ["AI and edge video for people who specify and deploy it."];

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          background: "#09090b",
          color: "#fafafa",
          padding: "64px 72px",
        }}
      >
        <div
          style={{
            width: 148,
            height: 6,
            background: "#2563eb",
            marginBottom: 36,
          }}
        />
        <div
          style={{
            fontSize: 26,
            letterSpacing: 3,
            textTransform: "uppercase",
            color: "#a1a1aa",
          }}
        >
          IVS / Edge AI Research Brief
        </div>
        <div
          style={{
            marginTop: 22,
            fontSize: 64,
            fontWeight: 700,
            letterSpacing: -1,
            lineHeight: 1.05,
          }}
        >
          {date}
        </div>
        {signal ? (
          <div style={{ display: "flex", marginTop: 28 }}>
            <div
              style={{
                display: "flex",
                border: `2px solid ${tone.border}`,
                color: tone.color,
                borderRadius: 999,
                padding: "8px 18px",
                fontSize: 24,
                fontWeight: 700,
                letterSpacing: 1,
                textTransform: "uppercase",
              }}
            >
              {signal}
            </div>
          </div>
        ) : null}
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            marginTop: 40,
          }}
        >
          {lines.map((line) => (
            <div
              key={line}
              style={{
                fontSize: 30,
                lineHeight: 1.35,
                color: "#e4e4e7",
                marginBottom: 14,
              }}
            >
              {line}
            </div>
          ))}
        </div>
        <div
          style={{
            marginTop: "auto",
            fontSize: 24,
            color: "#71717a",
          }}
        >
          ivsnews.com
        </div>
      </div>
    ),
    { ...ogSize },
  );
}
