export type DirectoryProvider = {
  id: string;
  name: string;
  categories: string[];
  description: string;
  website: string;
  logoUrl?: string | null;
  thumbnailUrl?: string | null;
};

export type DirectoryData = {
  updatedAt: string;
  providers: DirectoryProvider[];
};

/** Sidebar filter labels (stable order). */
export const DIRECTORY_CATEGORIES = [
  "All",
  "Facial Recognition",
  "LPR/OCR",
  "Object Recognition",
  "VMS",
  "Edge AI Hardware",
  "3D / LiDAR Sensing",
  "AI Video Intelligence",
] as const;

export type DirectoryCategoryFilter = (typeof DIRECTORY_CATEGORIES)[number];

const DIRECTORY_CATEGORY_SET = new Set<string>(DIRECTORY_CATEGORIES);

function isDirectoryCategoryFilter(
  value: string,
): value is DirectoryCategoryFilter {
  return DIRECTORY_CATEGORY_SET.has(value);
}

/**
 * Parse `?category=` into a sidebar filter.
 * Exact match first, then case-insensitive, then known aliases
 * (`lpr`, `lidar`, `vms`, …). Invalid or missing values return `"All"`.
 */
export function parseDirectoryCategoryParam(
  raw: string | null,
): DirectoryCategoryFilter {
  if (raw == null) return "All";
  const value = raw.trim();
  if (!value) return "All";

  if (isDirectoryCategoryFilter(value)) return value;

  const lower = value.toLowerCase();
  for (const category of DIRECTORY_CATEGORIES) {
    if (category.toLowerCase() === lower) return category;
  }

  const normalized = normalizeDirectoryCategory(value);
  if (
    normalized &&
    isDirectoryCategoryFilter(normalized) &&
    normalized !== "All"
  ) {
    return normalized;
  }

  return "All";
}

/**
 * Map a free-text category token onto a directory filter label.
 * AI Video Intelligence: canonical label only (checked first so later rules
 * cannot remap it). Definition: Software built around foundation models,
 * including vision-language models, that understands video together with other
 * inputs and uses AI agents to investigate, answer questions about, or act on
 * events. Intelligence, not recording, is the core product.
 * LiDAR aliases: "lidar", "3d sensing", "lidar/3d", and the canonical label.
 * Seed and fallback scripts apply the same rules before upsert or JSON build.
 */
export function normalizeDirectoryCategory(raw: string): string | null {
  const value = raw.trim();
  if (!value) return null;
  if (/^ai video intelligence$/i.test(value)) return "AI Video Intelligence";
  if (/vms|video management/i.test(value)) return "VMS";
  if (/facial/i.test(value)) return "Facial Recognition";
  if (/lpr|ocr/i.test(value)) return "LPR/OCR";
  if (/edge ai/i.test(value)) return "Edge AI Hardware";
  if (/\blidar\b|3d sensing|lidar\s*\/\s*3d/i.test(value)) {
    return "3D / LiDAR Sensing";
  }
  if (
    /object recognition|video analytics|behavior analytics|anomaly detection/i.test(
      value,
    )
  ) {
    return "Object Recognition";
  }
  return value;
}

export function normalizeDirectoryCategories(
  categories: readonly string[] | null | undefined,
): string[] {
  if (!categories) return [];
  return [
    ...new Set(
      categories
        .map((category) => normalizeDirectoryCategory(category))
        .filter((category): category is string => Boolean(category)),
    ),
  ];
}

export function providerMatchesCategory(
  provider: DirectoryProvider,
  filter: DirectoryCategoryFilter
): boolean {
  if (filter === "All") return true;
  return normalizeDirectoryCategories(provider.categories).includes(filter);
}

export function providerMatchesSearch(
  provider: DirectoryProvider,
  query: string
): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  const haystack = [
    provider.name,
    provider.description,
    ...provider.categories,
  ]
    .join(" ")
    .toLowerCase();
  return haystack.includes(q);
}
