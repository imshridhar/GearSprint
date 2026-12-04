import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { authOptions } from "@/lib/auth";
import { db } from "@/lib/db";
import { Event } from "@gearsprint/shared/models";
import { EventsDashboard, type EventItem } from "@/components/events-dashboard";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Events & Hackathons Management | GearSprint Admin",
};

async function getAdminInitialEvents(): Promise<EventItem[] | undefined> {
  try {
    await db();
    const docs = await Event.find({})
      .setOptions({ strictQuery: false })
      .select("-evaluationConfig")
      .sort({ isFeatured: -1, startDate: 1, createdAt: -1 })
      .limit(100)
      .maxTimeMS(5000)
      .lean();
    return JSON.parse(JSON.stringify(docs)) as EventItem[];
  } catch (e) {
    console.warn("[Admin EventsPage] SSR event prefetch failed:", e);
    return undefined;
  }
}

export default async function EventsPage() {
  const session = await getServerSession(authOptions);

  if (!session) {
    redirect("/login");
  }

  const initialEvents = await getAdminInitialEvents();

  return <EventsDashboard initialEvents={initialEvents} />;
}
