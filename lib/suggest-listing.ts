import { DIRECTORY_CATEGORIES, type DirectoryCategoryFilter } from "./directory";
import { CONTACT_EMAIL } from "./site";

export const DESCRIPTION_MAX = 300;

/** Directory filters a suggestion may use. "All" is a sidebar filter, not a listing category. */
export const SUGGEST_LISTING_CATEGORIES = DIRECTORY_CATEGORIES.filter(
  (category): category is Exclude<DirectoryCategoryFilter, "All"> =>
    category !== "All",
);

export const REQUEST_TYPES = [
  {
    value: "suggest",
    label: "Suggest a new provider",
    subjectVerb: "Suggest",
  },
  {
    value: "claim",
    label: "Claim or correct an existing listing",
    subjectVerb: "Claim",
  },
] as const;

export const RELATIONSHIPS = [
  "I work for this company",
  "Integrator/consultant",
  "Reader",
] as const;

export type SuggestRequestType = (typeof REQUEST_TYPES)[number]["value"];
export type SuggestRelationship = (typeof RELATIONSHIPS)[number];
export type SuggestListingCategory = (typeof SUGGEST_LISTING_CATEGORIES)[number];

export type ListingSuggestion = {
  requestType: SuggestRequestType | "";
  company: string;
  website: string;
  categories: readonly string[];
  description: string;
  source: string;
  name: string;
  email: string;
  role: string;
  relationship: SuggestRelationship | "";
};

export type ListingSuggestionField = keyof ListingSuggestion;
export type ListingSuggestionErrors = Partial<
  Record<ListingSuggestionField, string>
>;

const REQUEST_TYPE_VALUES = new Set<string>(
  REQUEST_TYPES.map((type) => type.value),
);
const RELATIONSHIP_VALUES = new Set<string>(RELATIONSHIPS);
const CATEGORY_VALUES = new Set<string>(SUGGEST_LISTING_CATEGORIES);

function isHttpUrl(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed) return false;
  try {
    const url = new URL(trimmed);
    return (
      (url.protocol === "http:" || url.protocol === "https:") &&
      url.hostname.includes(".")
    );
  } catch {
    return false;
  }
}

function isWorkEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());
}

export function validateListingSuggestion(
  input: ListingSuggestion,
): ListingSuggestionErrors {
  const errors: ListingSuggestionErrors = {};

  if (!REQUEST_TYPE_VALUES.has(input.requestType)) {
    errors.requestType =
      "Choose whether this is a new provider or a claim or correction.";
  }

  if (!input.company.trim()) {
    errors.company = "Enter the company name.";
  }

  if (!isHttpUrl(input.website)) {
    errors.website =
      "Enter a public website URL that starts with http:// or https://.";
  }

  const unknownCategories = input.categories.filter(
    (category) => !CATEGORY_VALUES.has(category),
  );
  if (unknownCategories.length > 0) {
    errors.categories = "Choose categories from the directory list.";
  }

  if (input.description.length > DESCRIPTION_MAX) {
    errors.description = `Keep the description to ${DESCRIPTION_MAX} characters or fewer.`;
  }

  if (input.source.trim() && !isHttpUrl(input.source)) {
    errors.source =
      "Enter a source URL that starts with http:// or https://, or leave it blank.";
  }

  if (!input.name.trim()) {
    errors.name = "Enter your name.";
  }

  if (!isWorkEmail(input.email)) {
    errors.email = "Enter a work email address, such as name@company.com.";
  }

  if (!RELATIONSHIP_VALUES.has(input.relationship)) {
    errors.relationship = "Choose how you are connected to this company.";
  }

  return errors;
}

function oneLine(value: string): string {
  return value.trim().replace(/\s+/g, " ");
}

function provided(value: string): string {
  const trimmed = value.trim();
  return trimmed || "(not provided)";
}

export function listingSuggestionSubject(input: ListingSuggestion): string {
  const verb =
    REQUEST_TYPES.find((type) => type.value === input.requestType)
      ?.subjectVerb ?? "Suggest";
  return `[Directory] ${verb}: ${oneLine(input.company)}`;
}

export function listingSuggestionBody(input: ListingSuggestion): string {
  const requestLabel =
    REQUEST_TYPES.find((type) => type.value === input.requestType)?.label ??
    input.requestType;
  const selected = new Set(input.categories);
  const categories = SUGGEST_LISTING_CATEGORIES.filter((category) =>
    selected.has(category),
  );

  return [
    `Request: ${requestLabel}`,
    `Company: ${oneLine(input.company)}`,
    `Website: ${input.website.trim()}`,
    `Categories: ${categories.length > 0 ? categories.join(", ") : "(not provided)"}`,
    `Description: ${provided(input.description)}`,
    `Primary source: ${provided(input.source)}`,
    `Name: ${oneLine(input.name)}`,
    `Work email: ${input.email.trim()}`,
    `Role/company: ${provided(input.role)}`,
    `Relationship: ${input.relationship}`,
  ].join("\r\n");
}

export function listingSuggestionMailto(input: ListingSuggestion): string {
  const subject = encodeURIComponent(listingSuggestionSubject(input));
  const body = encodeURIComponent(listingSuggestionBody(input));
  return `mailto:${CONTACT_EMAIL}?subject=${subject}&body=${body}`;
}
