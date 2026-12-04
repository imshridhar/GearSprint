import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { canWrite } from "@/lib/permissions";
import { db } from "@/lib/db";
import { Event, logActivity } from "@gearsprint/shared/models";
import { eventCreateSchema } from "@gearsprint/shared/schemas";
import { triggerWebRevalidation } from "@/lib/revalidate-web";

// Clean slug generator (synchronized with updated shared types)

function slugify(text: string): string {
  return text
    .toString()
    .toLowerCase()
    .trim()
    .replace(/\s+/g, "-") // Replace spaces with -
    .replace(/[^\w\-]+/g, "") // Remove all non-word chars
    .replace(/\-\-+/g, "-") // Replace multiple - with single -
    .replace(/^-+/, "") // Trim - from start of text
    .replace(/-+$/, ""); // Trim - from end of text
}

export async function GET(req: Request) {
  try {
    const session = await getServerSession(authOptions);
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    await db();

    const { searchParams } = new URL(req.url);
    const status = searchParams.get("status");
    const hostingType = searchParams.get("hostingType");
    const eventType = searchParams.get("eventType");
    const visibility = searchParams.get("visibility");
    const search = searchParams.get("search")?.trim();

    const query: Record<string, any> = {};
    if (status && status !== "all") {
      query.status = status;
    }
    if (visibility === "visible") {
      query.isVisible = { $ne: false };
    } else if (visibility === "hidden") {
      query.isVisible = false;
    }
    if (hostingType && hostingType !== "all") {
      if (hostingType === "hosted_by") {
        query.hostingType = { $in: ["hosted_by", "own_host"] };
      } else {
        query.hostingType = hostingType;
      }
    }
    if (eventType && eventType !== "all") {
      query.eventType = eventType;
    }
    if (search) {
      const escaped = search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const searchRegex = new RegExp(escaped, "i");
      query.$or = [
        { title: searchRegex },
        { tagline: searchRegex },
        { venue: searchRegex },
        { partnerName: searchRegex },
      ];
    }

    const events = await Event.find(query)
      .setOptions({ strictQuery: false })
      .select("-evaluationConfig")
      .sort({ isFeatured: -1, startDate: 1, createdAt: -1 })
      .limit(100)
      .maxTimeMS(5000)
      .lean();

    return NextResponse.json({ events });
  } catch (error: any) {
    console.error("[GET /api/events] Error:", error);
    return NextResponse.json(
      { error: "Failed to fetch events" },
      { status: 500 },
    );
  }
}

export async function POST(req: Request) {
  try {
    const session = await getServerSession(authOptions);
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    if (!canWrite(session)) {
      return NextResponse.json(
        { error: "Forbidden: Write permission required to create events." },
        { status: 403 },
      );
    }

    await db();

    const json = await req.json();
    if (json && json.hostingType === "own_host") {
      json.hostingType = "hosted_by";
    }
    const parsed = eventCreateSchema.safeParse(json);

    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Validation failed",
          details: parsed.error.flatten().fieldErrors,
        },
        { status: 400 },
      );
    }

    const data = parsed.data;

    // Generate or format slug
    let baseSlug = data.slug ? slugify(data.slug) : slugify(data.title);
    if (!baseSlug) {
      baseSlug = `event-${Date.now().toString(36)}`;
    }

    // Ensure slug uniqueness
    let slug = baseSlug;
    let counter = 1;
    while (await Event.exists({ slug })) {
      slug = `${baseSlug}-${counter}`;
      counter++;
    }

    if (!Event.schema.paths.problemStatements) {
      Event.schema.add({
        showProblemStatements: { type: Boolean, default: true },
        problemStatements: [{ type: String }],
      });
    }
    if (!Event.schema.paths.isVisible) {
      Event.schema.add({
        isVisible: { type: Boolean, default: true, index: true },
      });
    }

    const resolvedVisible =
      typeof json?.isVisible === "boolean"
        ? json.isVisible
        : data.isVisible !== false;

    const newEvent = await Event.create({
      ...data,
      isVisible: resolvedVisible,
      slug,
      startDate: new Date(data.startDate),
      endDate: new Date(data.endDate),
      registrationDeadline: data.registrationDeadline
        ? new Date(data.registrationDeadline)
        : undefined,
    });

    triggerWebRevalidation(newEvent.slug);

    setImmediate(() => {
      logActivity({
        action: "event_created",
        actor: (session.user as any)?.email || "admin",
        entityType: "event",
        entityId: String(newEvent._id),
        description: `Created new event: "${newEvent.title}" (${newEvent.eventType} · ${newEvent.hostingType})`,
        details: {
          title: newEvent.title,
          slug: newEvent.slug,
          eventType: newEvent.eventType,
          hostingType: newEvent.hostingType,
          mode: newEvent.mode,
          isVisible: resolvedVisible,
        },
      }).catch(() => {});
    });

    return NextResponse.json({ event: newEvent }, { status: 201 });
  } catch (error: any) {
    console.error("[POST /api/events] Error:", error);
    return NextResponse.json(
      { error: "Failed to create event" },
      { status: 500 },
    );
  }
}
