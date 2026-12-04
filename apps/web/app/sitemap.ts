import type { MetadataRoute } from "next";
import {
  SITE_LAST_MODIFIED,
  SITE_URL,
} from "@/components/site/site-data";
import { connectDB, Event } from "@gearsprint/shared/models";

export const revalidate = 300;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  let eventsLastModified = SITE_LAST_MODIFIED;
  const eventEntries: MetadataRoute.Sitemap = [];

  const uri = process.env.MONGODB_URI;
  if (uri) {
    try {
      await connectDB(uri);
      const events = await Event.find({
        status: { $ne: "draft" },
        isVisible: { $ne: false },
      })
        .setOptions({ strictQuery: false })
        .select("slug updatedAt coverImage isVisible")
        .sort({ updatedAt: -1 })
        .maxTimeMS(3000)
        .lean();

      for (const ev of events) {
        if ((ev as { isVisible?: boolean }).isVisible === false) continue;
        const evModified = ev.updatedAt
          ? new Date(ev.updatedAt).toISOString().split("T")[0]
          : undefined;

        if (evModified && evModified > eventsLastModified) {
          eventsLastModified = evModified;
        }

        if (ev.slug) {
          eventEntries.push({
            url: `${SITE_URL}/events/${ev.slug}`,
            ...(evModified ? { lastModified: evModified } : {}),
            changeFrequency: "weekly",
            priority: 0.85,
            images: ev.coverImage
              ? [
                  ev.coverImage.startsWith("http")
                    ? ev.coverImage
                    : `${SITE_URL}${ev.coverImage}`,
                ]
              : [`${SITE_URL}/opengraph-image`],
          });
        }
      }
    } catch (e) {
      console.warn("[sitemap] Could not fetch dynamic events for sitemap:", e);
    }
  }

  return [
    {
      url: SITE_URL,
      lastModified: eventsLastModified,
      changeFrequency: "weekly",
      priority: 1.0,
      images: [`${SITE_URL}/opengraph-image`, `${SITE_URL}/icons/icon-512.png`],
    },
    {
      url: `${SITE_URL}/events`,
      lastModified: eventsLastModified,
      changeFrequency: "weekly",
      priority: 0.9,
      images: [`${SITE_URL}/opengraph-image`],
    },
    {
      url: `${SITE_URL}/co-host`,
      lastModified: eventsLastModified,
      changeFrequency: "monthly",
      priority: 0.8,
      images: [`${SITE_URL}/opengraph-image`],
    },
    ...eventEntries,
  ];
}
