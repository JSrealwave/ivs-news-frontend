import { briefDocumentTitle, briefMetaDescription } from "./brief-share";
import type { IvsBriefRow } from "./briefs";
import type { DirectoryProvider } from "./directory";
import type { GlossaryEntry } from "./glossary";
import { CONTACT_EMAIL, SITE_DESCRIPTION, SITE_NAME, SITE_URL } from "./site";

const ORGANIZATION_ID = `${SITE_URL}/#organization`;
const WEBSITE_ID = `${SITE_URL}/#website`;

function clip(text: string, max: number): string {
  const clean = text.replace(/\s+/g, " ").trim();
  if (clean.length <= max) return clean;
  const cut = clean.slice(0, max - 1);
  const lastSpace = cut.lastIndexOf(" ");
  const base = lastSpace > Math.floor(max * 0.6) ? cut.slice(0, lastSpace) : cut;
  return `${base.trim()}…`;
}

export function siteStructuredData() {
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Organization",
        "@id": ORGANIZATION_ID,
        name: SITE_NAME,
        url: SITE_URL,
        description: SITE_DESCRIPTION,
        email: CONTACT_EMAIL,
        logo: {
          "@type": "ImageObject",
          url: `${SITE_URL}/logo/favicon-512.png`,
        },
      },
      {
        "@type": "WebSite",
        "@id": WEBSITE_ID,
        name: SITE_NAME,
        url: SITE_URL,
        description: SITE_DESCRIPTION,
        inLanguage: "en-US",
        publisher: { "@id": ORGANIZATION_ID },
      },
    ],
  };
}

export function briefNewsArticleJsonLd(brief: IvsBriefRow) {
  const url = `${SITE_URL}/briefs/${brief.brief_date}`;
  const published = `${brief.brief_date}T16:00:00.000Z`;
  let modified = published;
  if (brief.updated_at) {
    const parsed = new Date(brief.updated_at);
    if (!Number.isNaN(parsed.getTime())) {
      const iso = parsed.toISOString();
      if (iso > published) modified = iso;
    }
  }

  return {
    "@context": "https://schema.org",
    "@type": "NewsArticle",
    headline: briefDocumentTitle(brief, 110),
    description: briefMetaDescription(brief),
    datePublished: published,
    dateModified: modified,
    inLanguage: "en-US",
    isAccessibleForFree: true,
    url,
    mainEntityOfPage: {
      "@type": "WebPage",
      "@id": url,
    },
    isPartOf: { "@id": WEBSITE_ID },
    image: [
      {
        "@type": "ImageObject",
        url: `${SITE_URL}/briefs/${brief.brief_date}/opengraph-image`,
        width: 1200,
        height: 630,
      },
    ],
    author: {
      "@type": "Organization",
      "@id": ORGANIZATION_ID,
      name: SITE_NAME,
      url: SITE_URL,
    },
    publisher: {
      "@type": "Organization",
      "@id": ORGANIZATION_ID,
      name: SITE_NAME,
      url: SITE_URL,
      logo: {
        "@type": "ImageObject",
        url: `${SITE_URL}/logo/favicon-512.png`,
      },
    },
  };
}

/** Home → section → page. `path` is a site path; `/` is the bare origin. */
export function breadcrumbListJsonLd(items: { name: string; path: string }[]) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: item.name,
      item: item.path === "/" ? SITE_URL : `${SITE_URL}${item.path}`,
    })),
  };
}

/** Glossary DefinedTermSet. Each term URL uses the page anchor (`#id`). */
export function glossaryDefinedTermSetJsonLd(entries: GlossaryEntry[]) {
  const url = `${SITE_URL}/glossary`;
  return {
    "@context": "https://schema.org",
    "@type": "DefinedTermSet",
    name: "IVS & Edge AI Glossary for Specifiers",
    description:
      "Plain-language definitions of intelligent video, ALPR, VMS, edge AI and policy terms used in IVSnews briefs, for integrators, specifiers, MSPs and security leads.",
    url,
    hasDefinedTerm: entries.map((entry) => ({
      "@type": "DefinedTerm",
      name: entry.term,
      description: entry.definition,
      url: `${url}#${entry.id}`,
      inDefinedTermSet: url,
    })),
  };
}

export function directoryItemListJsonLd(providers: DirectoryProvider[]) {
  return {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: "Video Analytics Directory",
    description:
      "Browse video analytics, VMS, facial recognition, LPR, and edge AI providers in the intelligent video surveillance ecosystem.",
    url: `${SITE_URL}/directory`,
    numberOfItems: providers.length,
    itemListElement: providers.map((provider, index) => {
      const item: Record<string, unknown> = {
        "@type": "Organization",
        name: provider.name,
      };
      const website = provider.website?.trim() ?? "";
      if (/^https?:\/\//i.test(website)) item.url = website;
      const description = provider.description?.trim();
      if (description) item.description = clip(description, 200);
      return {
        "@type": "ListItem",
        position: index + 1,
        item,
      };
    }),
  };
}
