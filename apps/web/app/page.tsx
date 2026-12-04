import { createMetadata } from "@/components/site/metadata";
import { FaqSection, SectionHeading } from "@/components/site/sections";
import { eventsFaqs, siteConfig } from "@/components/site/site-data";
import {
  BreadcrumbStructuredData,
  EventsCollectionStructuredData,
} from "@/components/site/structured-data";
import { EventsPageClient } from "./events/events-page-client";
import { getInitialEvents } from "@/lib/events";

const EVENTS_DESCRIPTION =
  `Explore & register for software hackathons, coding sprints, and technical challenges hosted or co-created by ${siteConfig.brandName}.`;

export const metadata = createMetadata({
  title: `${siteConfig.name} — Hackathons, Coding Sprints & Challenges`,
  description: EVENTS_DESCRIPTION,
  path: "/",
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

export default async function HomePage() {
  const initialEvents = await getInitialEvents();

  return (
    <>
      <BreadcrumbStructuredData
        items={[{ name: "Events & Hackathons", path: "/" }]}
      />
      <EventsCollectionStructuredData events={initialEvents} path="/" />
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
