export const NEWS_TOPICS = [
  "LPR",
  "VMS",
  "Edge",
  "Policy",
  "Lab",
  "Other",
] as const;

export type NewsTopic = (typeof NEWS_TOPICS)[number];

export const NEWS_TOPIC_FILTERS = ["All", ...NEWS_TOPICS] as const;

export type NewsTopicFilter = (typeof NEWS_TOPIC_FILTERS)[number];

const TOPIC_TAG_RE = /^topic:(lpr|vms|edge|policy|lab|other)$/i;

/** First match wins. Stored `topic:*` entity tags beat the heuristic. */
const TOPIC_TERMS: { topic: Exclude<NewsTopic, "Other">; terms: string[] }[] = [
  {
    topic: "LPR",
    terms: [
      "lpr",
      "alpr",
      "flock",
      "license plate",
      "license-plate",
      "plate",
      "vigilant",
      "autovu",
      "genetec autovu",
      "plate reader",
      "plate readers",
    ],
  },
  {
    topic: "VMS",
    terms: [
      "synology dva",
      "axis camera station",
      "march networks",
      "nl search",
      "video wall",
      "vsaas",
      "vms",
      "nvr",
      "forensic",
      "ambient",
      "genetec",
      "milestone",
    ],
  },
  {
    topic: "Edge",
    terms: [
      "camera sdk",
      "edge box",
      "dragonwing",
      "qualcomm",
      "imsdk",
      "jetson",
      "ambarella",
      "silicon",
      "soc",
      "hailo",
      "orin",
      "npu",
      "on-device",
      "on device",
      "embedded",
    ],
  },
  {
    topic: "Policy",
    terms: [
      "flock contract",
      "santa barbara",
      "ai act",
      "desantis",
      "hawley",
      "biometrics",
      "privacy",
      "ndaa",
      "council",
      "tempe",
      "cancel",
      "city",
    ],
  },
];

/** Papers / model drops — beat LPR/VMS/Edge. */
const LAB_PRIMARY_TERMS = [
  "yolo26",
  "yolo-e",
  "yoloe",
  "yolov8",
  "yolov9",
  "yolov11",
  "yolo11",
  "internvideo",
  "internvideo3",
  "csi-vad",
  "tapvid",
  "tapvid-mv",
  "world labs",
  "worldlabs",
  "gaussian splat",
  "gaussian splatting",
  "spatial intelligence",
  "video anomaly",
  "nms-free",
  "ultralytics",
  "qwen3-vl",
  "qwen-vl",
];

/** Weaker lab signals — lose to a shipping LPR/VMS/Edge SKU. */
const LAB_SECONDARY_TERMS = [
  "vlm",
  "vlms",
  "vision-language",
  "vision language",
  "agentic video",
];

const LAB_PATTERNS: RegExp[] = [/\byolov?\d/i, /\barxiv\b/i];

const SHIPPING_SKU_RE =
  /\b(now shipping|kit shipping|available to order|dealer program|launches|deploys|hit anz)\b/i;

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

function looksLikeArxivDomain(...parts: (string | null | undefined)[]): boolean {
  return parts.some((part) => {
    if (!part) return false;
    const value = part.trim().toLowerCase();
    return (
      value === "arxiv.org" ||
      value.endsWith(".arxiv.org") ||
      value.includes("arxiv.org/")
    );
  });
}

export function newsTopicFromEntities(
  entities: (string | null | undefined)[] | null | undefined,
): NewsTopic | null {
  if (!entities) return null;
  for (const raw of entities) {
    if (typeof raw !== "string") continue;
    const match = TOPIC_TAG_RE.exec(raw.trim());
    if (!match) continue;
    switch (match[1].toLowerCase()) {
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
      case "other":
        return "Other";
      default:
        break;
    }
  }
  return null;
}

/**
 * Buyer-topic heuristic on headline + domain. Stored topic:* tags win.
 * Lab (papers / models / VLMs / VAD / spatial) beats LPR/VMS/Edge/Policy
 * unless a SKU is shipping. Do not pass Key point / Why-it-matters.
 */
/** Stored brief/article topic. Unrecognized values are not a chip. */
export function parseStoredTopic(
  value: string | null | undefined,
): NewsTopic | null {
  if (!value) return null;
  switch (value.trim().toLowerCase()) {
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
    case "other":
      return "Other";
    default:
      return null;
  }
}

export function parseNewsTopicParam(
  value: string | null | undefined,
): NewsTopicFilter {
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
    case "other":
      return "Other";
    default:
      return "All";
  }
}

export function newsTopicQueryValue(topic: NewsTopicFilter): string | null {
  if (topic === "All") return null;
  return topic.toLowerCase();
}

export function classifyNewsTopic(
  ...parts: (string | null | undefined)[]
): NewsTopic {
  const stored = newsTopicFromEntities(parts);
  if (stored) return stored;

  const haystack = parts
    .filter((part): part is string => typeof part === "string" && part.trim().length > 0)
    .join(" ")
    .toLowerCase();

  if (!haystack.trim()) return "Other";

  const shippingSku = SHIPPING_SKU_RE.test(haystack);
  const labPrimary =
    looksLikeArxivDomain(...parts) ||
    LAB_PRIMARY_TERMS.some((term) => haystackHasTerm(haystack, term)) ||
    LAB_PATTERNS.some((pattern) => pattern.test(haystack));
  const labSecondary = LAB_SECONDARY_TERMS.some((term) =>
    haystackHasTerm(haystack, term),
  );

  if (labPrimary && !shippingSku) return "Lab";

  if (
    haystackHasTerm(haystack, "sb 1013") ||
    haystackHasTerm(haystack, "sb 274")
  ) {
    return "Policy";
  }

  for (const { topic, terms } of TOPIC_TERMS) {
    if (terms.some((term) => haystackHasTerm(haystack, term))) {
      return topic;
    }
  }

  if ((labPrimary || labSecondary) && !shippingSku) return "Lab";
  if (labPrimary || labSecondary) return "Lab";
  return "Other";
}
