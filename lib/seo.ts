import type { Metadata } from "next";

import { SITE_NAME, SITE_URL } from "./site";

/** Absolute https://www.ivsnews.com URL. Home is the bare origin, no trailing slash. */
export function absoluteUrl(path = "/"): string {
  if (!path || path === "/") return SITE_URL;
  return `${SITE_URL}${path.startsWith("/") ? path : `/${path}`}`;
}

type SocialImage = {
  url: string;
  width: number;
  height: number;
  alt: string;
};

/**
 * Page metadata with a www canonical and matching Open Graph URL.
 * Nested `openGraph` / `alternates` replace the root layout's values, so
 * locale, site name, and the RSS alternate are set again here.
 */
export function pageMetadata(options: {
  title: string;
  description: string;
  path: string;
  absoluteTitle?: boolean;
  openGraphType?: "website" | "article";
  image?: SocialImage;
}): Metadata {
  const url = absoluteUrl(options.path);
  const socialTitle = options.absoluteTitle
    ? options.title
    : `${options.title} | ${SITE_NAME}`;
  // Setting openGraph replaces file-based images, so keep the site card unless
  // the page supplies its own (brief permalinks do).
  const image = options.image ?? {
    url: "/opengraph-image",
    width: 1200,
    height: 630,
    alt: SITE_NAME,
  };
  const openGraphType = options.openGraphType ?? "website";

  return {
    title: options.absoluteTitle ? { absolute: options.title } : options.title,
    description: options.description,
    alternates: {
      canonical: url,
      types: {
        "application/rss+xml": `${SITE_URL}/feed.xml`,
      },
    },
    openGraph: {
      title: socialTitle,
      description: options.description,
      url,
      siteName: SITE_NAME,
      locale: "en_US",
      type: openGraphType,
      ...(image
        ? {
            images: [
              {
                url: image.url,
                width: image.width,
                height: image.height,
                alt: image.alt,
              },
            ],
          }
        : {}),
    },
    twitter: {
      card: "summary_large_image",
      title: socialTitle,
      description: options.description,
      ...(image ? { images: [image.url] } : {}),
    },
  };
}
