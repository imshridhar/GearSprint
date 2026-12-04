import { createMetadata } from "@/components/site/metadata";
import { FaqSection, SectionHeading } from "@/components/site/sections";
import { eventsFaqs, siteConfig } from "@/components/site/site-data";
import {
  BreadcrumbStructuredData,
  EventsCollectionStructuredData,
} from "@/components/site/structured-data";
import { EventsPageClient } from "./events-page-client";
import { getInitialEvents } from "@/lib/events";

const EVENTS_DESCRIPTION =
  `Explore & register for software hackathons, AI build sprints, and systems architecture challenges hosted or co-created by ${siteConfig.brandName}.`;

export const metadata = createMetadata({
  title: "Events & Hackathons | Flagship Tech Challenges & Sprints",
  description: EVENTS_DESCRIPTION,
  path: "/events",
  keywords: [
    "tech hackathons",
    "AI software hackathon",
    "systems architecture challenges",
    "full stack coding sprints",
    "developer events",
    `${siteConfig.brandName} events`,
  ],
});

export const revalidate = 60;

export default async function EventsPage() {
  const initialEvents = await getInitialEvents();

  return (
    <>
      <BreadcrumbStructuredData
        items={[{ name: "Events & Hackathons", path: "/events" }]}
      />
      <EventsCollectionStructuredData events={initialEvents} path="/events" />
      <EventsPageClient
        initialEvents={initialEvents}
        bottomSlot={
          <section key="events-faq" style={{ marginTop: "4rem" }} id="events-faq">
            <SectionHeading
              kicker="Events FAQ"
              title="Participation, registration & hosting"
              description={`Common questions about joining ${siteConfig.brandName} hackathons, sprints, and partner challenges.`}
            />
            <FaqSection items={eventsFaqs} />
          </section>
        }
      />
    </>
  );
}
