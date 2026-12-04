import { NextResponse } from "next/server";
import { connectDB, Event } from "@gearsprint/shared/models";

export const dynamic = "force-dynamic";

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ slug: string }> },
) {
  try {
    const { slug } = await params;
    const cleanSlug = slug.toLowerCase().trim();

    const uri = process.env.MONGODB_URI;
    if (uri) {
      try {
        await connectDB(uri);
        const event = await Event.findOne({
          slug: cleanSlug,
          status: { $ne: "draft" },
          isVisible: { $ne: false },
        })
          .setOptions({ strictQuery: false })
          .lean();
        if (event && (event as { isVisible?: boolean }).isVisible !== false) {
          return NextResponse.json({ event });
        }
      } catch (dbErr) {
        console.warn("[GET /api/events/:slug] DB query failed:", dbErr);
      }
    }

    return NextResponse.json({ error: "Event not found" }, { status: 404 });
  } catch (error: unknown) {
    console.error("[GET /api/events/:slug] Error:", error);
    return NextResponse.json({ error: "Failed to fetch event" }, { status: 500 });
  }
}
