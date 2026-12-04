import { cache } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connectDB, Event } from "@gearsprint/shared/models";
import { MAIN_SITE_URL, SITE_URL } from "@/components/site/site-data";
import { BreadcrumbStructuredData } from "@/components/site/structured-data";
import { EventDetailPageClient } from "./event-detail-client";

export const revalidate = 60;

export async function generateStaticParams() {
  const uri = process.env.MONGODB_URI;
  if (!uri) {
    return [];
  }

  try {
    await connectDB(uri);
    const events = await Event.find({
      status: { $ne: "draft" },
      isVisible: { $ne: false },
    })
      .setOptions({ strictQuery: false })
      .select("slug isVisible")
      .sort({ isFeatured: -1, startDate: 1 })
      .limit(20)
      .maxTimeMS(3000)
      .lean();

    return events
      .filter(
        (ev) => ev.slug && (ev as { isVisible?: boolean }).isVisible !== false,
      )
      .map((ev) => ({ slug: String(ev.slug) }));
  } catch {
    return [];
  }
}

const getEventBySlug = cache(async (slug: string) => {
  const cleanSlug = slug.toLowerCase().trim();
  const uri = process.env.MONGODB_URI;
  if (uri) {
    try {
      await connectDB(uri);
      const dbEvent = await Event.findOne({
        slug: cleanSlug,
        status: { $ne: "draft" },
        isVisible: { $ne: false },
      })
        .setOptions({ strictQuery: false })
        .maxTimeMS(4000)
        .lean();
      if (dbEvent && (dbEvent as { isVisible?: boolean }).isVisible !== false) {
        return JSON.parse(JSON.stringify(dbEvent));
      }
    } catch (e) {
      console.warn("Error loading event from DB:", e);
    }
  }

  return null;
});

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const event = await getEventBySlug(slug);

  if (!event) {
    return {
      title: { absolute: "Event Not Found | Events" },
    };
  }

  const pageTitle = `${event.title} | Events`;
  const rawDesc = String(event.tagline || event.description || "").trim();
  const description =
    rawDesc.length > 160 ? `${rawDesc.slice(0, 157)}...` : rawDesc;
  const url = `${SITE_URL}/events/${event.slug}`;
  const imageUrl = event.coverImage
    ? event.coverImage.startsWith("http")
      ? event.coverImage
      : `${SITE_URL}${event.coverImage}`
    : `${SITE_URL}/opengraph-image`;

  return {
    title: { absolute: pageTitle },
    description,
    keywords: [
      event.title,
      event.eventType,
      "GearSprint events",
      "hackathon India",
      "Karnataka tech challenge",
    ].filter(Boolean) as string[],
    alternates: {
      canonical: url,
      languages: {
        "en-IN": url,
        "x-default": url,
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
      },
    },
    openGraph: {
      title: pageTitle,
      description,
      url,
      siteName: "GearSprint",
      locale: "en_IN",
      type: "article",
      images: [
        {
          url: imageUrl,
          width: 1200,
          height: 630,
          alt: event.title,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      site: "@gearsprint",
      creator: "@gearsprint",
      title: pageTitle,
      description,
      images: [imageUrl],
    },
  };
}

type TabType =
  | "overview"
  | "problem-statements"
  | "winners"
  | "results"
  | "schedule"
  | "prizes"
  | "rules";

export default async function EventDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams?: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const { slug } = await params;
  const resolvedSearchParams = searchParams ? await searchParams : undefined;
  const tabParam =
    typeof resolvedSearchParams?.tab === "string"
      ? resolvedSearchParams.tab
      : undefined;
  const validTabs: TabType[] = [
    "overview",
    "problem-statements",
    "winners",
    "results",
    "schedule",
    "prizes",
    "rules",
  ];
  const initialTab =
    tabParam && validTabs.includes(tabParam as TabType)
      ? (tabParam as TabType)
      : undefined;

  const event = await getEventBySlug(slug);

  if (!event) {
    notFound();
  }

  const url = `${SITE_URL}/events/${event.slug}`;
  const imageUrl = event.coverImage
    ? event.coverImage.startsWith("http")
      ? event.coverImage
      : `${SITE_URL}${event.coverImage}`
    : `${SITE_URL}/opengraph-image`;

  const eventSchema = {
    "@context": "https://schema.org",
    "@type": "Event",
    name: event.title,
    url,
    description: event.tagline || event.description,
    inLanguage: "en-IN",
    isAccessibleForFree: !(event.entryFee && event.entryFee > 0),
    startDate: event.startDate
      ? new Date(event.startDate).toISOString()
      : undefined,
    endDate: event.endDate ? new Date(event.endDate).toISOString() : undefined,
    eventStatus:
      event.status === "cancelled"
        ? "https://schema.org/EventCancelled"
        : "https://schema.org/EventScheduled",
    eventAttendanceMode:
      event.mode === "online"
        ? "https://schema.org/OnlineEventAttendanceMode"
        : event.mode === "offline"
          ? "https://schema.org/OfflineEventAttendanceMode"
          : "https://schema.org/MixedEventAttendanceMode",
    location:
      event.mode === "online"
        ? {
            "@type": "VirtualLocation",
            url,
          }
        : {
            "@type": "Place",
            name: event.location || "Events HQ",
            address: {
              "@type": "PostalAddress",
              streetAddress: "Opposite HDFC Bank, Solapur Road",
              addressLocality: "Vijayapura",
              addressRegion: "Karnataka",
              postalCode: "586103",
              addressCountry: "IN",
            },
          },
    image: imageUrl,
    organizer: {
      "@id": `${MAIN_SITE_URL}/#organization`,
    },
    offers: {
      "@type": "Offer",
      url,
      price: event.entryFee && event.entryFee > 0 ? String(event.entryFee) : "0",
      priceCurrency: "INR",
      availability: "https://schema.org/InStock",
      ...(event.createdAt
        ? { validFrom: new Date(event.createdAt).toISOString() }
        : {}),
    },
  };

  const validFaqs: Array<{ question: string; answer: string }> = Array.isArray(
    event.faqs,
  )
    ? (event.faqs as unknown[]).filter(
        (item: unknown): item is { question: string; answer: string } =>
          Boolean(
            item &&
              typeof item === "object" &&
              "question" in item &&
              "answer" in item &&
              typeof (item as { question: unknown }).question === "string" &&
              typeof (item as { answer: unknown }).answer === "string" &&
              (item as { question: string }).question.trim() &&
              (item as { answer: string }).answer.trim(),
          ),
      )
    : [];

  const eventFaqSchema =
    validFaqs.length > 0
      ? {
          "@context": "https://schema.org",
          "@type": "FAQPage",
          mainEntity: validFaqs.map((item) => ({
            "@type": "Question",
            name: item.question,
            acceptedAnswer: {
              "@type": "Answer",
              text: item.answer,
            },
          })),
        }
      : null;

  return (
    <>
      <BreadcrumbStructuredData
        items={[
          { name: "Events & Hackathons", path: "/events" },
          { name: event.title, path: `/events/${event.slug}` },
        ]}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(eventSchema).replace(/</g, "\\u003c"),
        }}
      />
      {eventFaqSchema ? (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify(eventFaqSchema).replace(/</g, "\\u003c"),
          }}
        />
      ) : null}
      <EventDetailPageClient event={event} initialTab={initialTab} />
    </>
  );
}
