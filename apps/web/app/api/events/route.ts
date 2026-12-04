import { NextResponse } from "next/server";
import { connectDB, Event } from "@gearsprint/shared/models";

export const dynamic = "force-dynamic";

const RESPONSE_HEADERS = {
  "Cache-Control": "no-store, max-age=0",
};

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const eventType = searchParams.get("type") || "all";
    const hostingType = searchParams.get("hosting") || "all";
    const status = searchParams.get("status") || "all";
    const search = searchParams.get("search")?.trim().toLowerCase() || "";

    let events: unknown[] = [];

    const uri = process.env.MONGODB_URI;
    if (uri) {
      try {
        await connectDB(uri);

        const query: Record<string, unknown> = {
          status: { $ne: "draft" },
          isVisible: { $ne: false },
        };

        if (status !== "all" && status !== "draft") {
          query.status = status;
        }
        if (eventType !== "all") {
          query.eventType = eventType;
        }
        if (hostingType !== "all") {
          if (hostingType === "hosted_by") {
            query.hostingType = { $in: ["hosted_by", "own_host"] };
          } else {
            query.hostingType = hostingType;
          }
        }
        if (search) {
          const searchRegex = new RegExp(escapeRegExp(search), "i");
          query.$or = [
            { title: searchRegex },
            { tagline: searchRegex },
            { venue: searchRegex },
            { partnerName: searchRegex },
          ];
        }

        const dbEvents = await Event.find(query)
          .setOptions({ strictQuery: false })
          .select("-schedule -prizes -rules -faqs -evaluationConfig -winners.images -winners.projectDescription -winners.members")
          .sort({ isFeatured: -1, startDate: 1, createdAt: -1 })
          .limit(48)
          .maxTimeMS(4000)
          .lean();

        const visibleEvents = (dbEvents || []).filter(
          (ev) => (ev as { isVisible?: boolean }).isVisible !== false,
        );

        if (visibleEvents.length > 0) {
          events = visibleEvents;
        }

        const payload = { events, total: events.length };
        return NextResponse.json(payload, { headers: RESPONSE_HEADERS });
      } catch (dbErr) {
        console.warn("[GET /api/events] DB query error:", dbErr);
      }
    }

    return NextResponse.json({ events, total: events.length }, { headers: RESPONSE_HEADERS });
  } catch (error: unknown) {
    console.error("[GET /api/events] Error:", error);
    return NextResponse.json({ events: [], total: 0 });
  }
}
