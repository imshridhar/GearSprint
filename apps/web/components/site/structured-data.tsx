import {
  SITE_LAST_MODIFIED,
  siteConfig,
} from "./site-data";

function JsonLd({ data }: { data: unknown }) {
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{
        __html: JSON.stringify(data).replace(/</g, "\\u003c"),
      }}
    />
  );
}

const globalStructuredData = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "Organization",
      "@id": `${siteConfig.mainSiteUrl}/#organization`,
      name: siteConfig.brandName,
      url: siteConfig.mainSiteUrl,
      logo: {
        "@type": "ImageObject",
        url: `${siteConfig.url}/icons/icon-512.png`,
        width: 512,
        height: 512,
        caption: `${siteConfig.brandName} Logo`,
      },
      email: siteConfig.email,
      telephone: siteConfig.phone,
      sameAs: [siteConfig.instagramHref, siteConfig.xHref],
      address: {
        "@type": "PostalAddress",
        streetAddress: siteConfig.address,
      },
    },
    {
      "@type": "WebSite",
      "@id": `${siteConfig.url}/#website`,
      url: siteConfig.url,
      name: siteConfig.name,
      description: siteConfig.shortDescription,
      publisher: {
        "@id": `${siteConfig.mainSiteUrl}/#organization`,
      },
      inLanguage: "en-IN",
    },
  ],
};

export function GlobalStructuredData() {
  return <JsonLd data={globalStructuredData} />;
}

export function BreadcrumbStructuredData({
  items,
}: {
  items: { name: string; path: string }[];
}) {
  const breadcrumbList = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      {
        "@type": "ListItem",
        position: 1,
        name: "Events",
        item: siteConfig.url,
      },
      ...items.map((item, index) => ({
        "@type": "ListItem",
        position: index + 2,
        name: item.name,
        item: `${siteConfig.url}${item.path === "/" ? "" : item.path}`,
      })),
    ],
  };

  return <JsonLd data={breadcrumbList} />;
}

export function EventsCollectionStructuredData({
  events,
  path = "/",
}: {
  events: Array<{
    slug: string;
    title: string;
    tagline?: string;
    description?: string;
    startDate?: string;
    endDate?: string;
    mode?: string;
    location?: string;
    coverImage?: string;
    status?: string;
  }>;
  path?: string;
}) {
  const pageUrl = path === "/" ? siteConfig.url : `${siteConfig.url}${path}`;
  const schema = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    "@id": `${pageUrl}#webpage`,
    url: pageUrl,
    name: siteConfig.name,
    description:
      `Explore and register for hackathons, coding sprints, and technical challenges hosted or powered by ${siteConfig.brandName}.`,
    isPartOf: {
      "@id": `${siteConfig.url}/#website`,
    },
    about: {
      "@id": `${siteConfig.mainSiteUrl}/#organization`,
    },
    inLanguage: "en-IN",
    dateModified: SITE_LAST_MODIFIED,
    speakable: {
      "@type": "SpeakableSpecification",
      cssSelector: ["h1", ".faq-answer"],
    },
    mainEntity: {
      "@type": "ItemList",
      numberOfItems: events.length,
      itemListElement: events.map((ev, index) => ({
        "@type": "ListItem",
        position: index + 1,
        url: `${siteConfig.url}/events/${ev.slug}`,
        item: {
          "@type": "Event",
          name: ev.title,
          description: ev.tagline || ev.description || ev.title,
          url: `${siteConfig.url}/events/${ev.slug}`,
          ...(ev.startDate
            ? { startDate: new Date(ev.startDate).toISOString() }
            : {}),
          ...(ev.endDate ? { endDate: new Date(ev.endDate).toISOString() } : {}),
          organizer: {
            "@id": `${siteConfig.mainSiteUrl}/#organization`,
          },
        },
      })),
    },
  };

  return <JsonLd data={schema} />;
}
