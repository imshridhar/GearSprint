import type { Metadata } from "next";
import { siteConfig } from "./site-data";

type MetadataInput = {
  title: string;
  description: string;
  path: string;
  keywords?: string[];
  noIndex?: boolean;
};

const defaultKeywords = [
  `${siteConfig.brandName} events`,
  "tech hackathons",
  "AI software hackathon",
  "coding sprints",
  "systems architecture challenges",
  "student builder challenges",
  "hackathon registration portal",
  "live event leaderboard",
];

export function createMetadata({
  title,
  description,
  path,
  keywords = [],
  noIndex = false,
}: MetadataInput): Metadata {
  const canonicalUrl =
    path === "/" ? siteConfig.url : `${siteConfig.url}${path}`;

  const mergedKeywords = Array.from(new Set([...keywords, ...defaultKeywords]));
  const hasBrand = title.toLowerCase().includes(siteConfig.brandName.toLowerCase());
  const fullTitle = hasBrand ? title : `${title} | ${siteConfig.name}`;
  const resolvedTitle: Metadata["title"] = hasBrand ? { absolute: title } : title;

  if (noIndex) {
    return {
      title: resolvedTitle,
      description,
      robots: {
        index: false,
        follow: false,
        noarchive: true,
        nocache: true,
      },
    };
  }

  return {
    title: resolvedTitle,
    description,
    keywords: mergedKeywords,
    alternates: {
      canonical: canonicalUrl,
      languages: {
        "en-IN": canonicalUrl,
        "x-default": canonicalUrl,
      },
    },
    robots: {
      index: true,
      follow: true,
      googleBot: {
        index: true,
        follow: true,
        "max-image-preview": "large",
        "max-snippet": -1,
        "max-video-preview": -1,
      },
    },
    other: {
      "DC.title": fullTitle,
      "DC.creator": siteConfig.brandName,
      "DC.description": description,
      rating: "General",
    },
    openGraph: {
      title: fullTitle,
      description,
      url: canonicalUrl,
      siteName: siteConfig.name,
      locale: "en_IN",
      type: "website",
      images: [
        {
          url: `${siteConfig.url}/opengraph-image`,
          width: 1200,
          height: 630,
          type: "image/png",
          alt: `${fullTitle} — ${siteConfig.name}`,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      site: siteConfig.x,
      creator: siteConfig.x,
      title: fullTitle,
      description,
      images: [
        {
          url: `${siteConfig.url}/twitter-image`,
          width: 1200,
          height: 630,
          alt: `${fullTitle} — ${siteConfig.name}`,
        },
      ],
    },
  };
}
