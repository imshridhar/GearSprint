import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { canWrite } from "@/lib/permissions";
import { db } from "@/lib/db";
import { Event, EventRegistration, logActivity } from "@gearsprint/shared/models";
import { eventRegistrationCreateSchema } from "@gearsprint/shared/schemas";

function escapeCsvField(field: unknown): string {
  if (field === null || field === undefined) return '""';
  let str = String(field);
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  return `"${str.replace(/"/g, '""')}"`;
}

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export async function GET(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const session = await getServerSession(authOptions);
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    await db();
    const { id } = await params;

    const { searchParams } = new URL(req.url);
    const format = searchParams.get("format");
    const status = searchParams.get("status");
    const search = searchParams.get("search")?.trim();

    const query: Record<string, any> = { eventId: id };
    if (status && status !== "all") {
      query.status = status;
    }
    if (search) {
      const searchRegex = new RegExp(escapeRegExp(search), "i");
      query.$or = [
        { fullName: searchRegex },
        { email: searchRegex },
        { phone: searchRegex },
        { teamName: searchRegex },
        { organization: searchRegex },
        { referenceId: searchRegex },
      ];
    }

    const [event, registrations] = await Promise.all([
      Event.findById(id)
        .select("title slug hostingType partnerName")
        .maxTimeMS(5000)
        .lean(),
      EventRegistration.find(query)
        .sort({ createdAt: -1 })
        .maxTimeMS(5000)
        .lean(),
    ]);

    if (!event) {
      return NextResponse.json({ error: "Event not found" }, { status: 404 });
    }

    // Check if CSV export is requested
    if (format === "csv") {
      const headers = [
        "Reference ID",
        "Status",
        "Full Name",
        "USN / Student ID",
        "Email",
        "Phone",
        "Organization / College",
        "Branch / Dept",
        "Semester / Year",
        "Role",
        "City",
        "Is Team?",
        "Team Name",
        "Team Size",
        "Teammates",
        "Project Title",
        "Declared Problem Statement",
        "Track Preference",
        "GitHub URL",
        "LinkedIn URL",
        "Portfolio URL",
        "Resume URL",
        "Experience Level",
        "T-Shirt Size",
        "Mentor / Faculty Guide",
        "Project Idea / Pitch",
        "Registered At",
      ];

      const rows = registrations.map((r: any) => {
        const teammatesSummary = (r.teammates || [])
          .map((t: any) => `${t.name} (${t.email}${t.usn ? ` | USN: ${t.usn}` : ""}${t.phone ? ` | ${t.phone}` : ""}${t.branch ? ` | ${t.branch}` : ""}${t.role ? ` | ${t.role}` : ""})`)
          .join(" ; ");

        return [
          escapeCsvField(r.referenceId),
          escapeCsvField(r.status),
          escapeCsvField(r.fullName),
          escapeCsvField(r.usn || ""),
          escapeCsvField(r.email),
          escapeCsvField(r.phone || ""),
          escapeCsvField(r.organization || ""),
          escapeCsvField(r.branch || ""),
          escapeCsvField(r.semester || ""),
          escapeCsvField(r.participantType || ""),
          escapeCsvField(r.city || ""),
          escapeCsvField(r.isTeam ? "Yes" : "Solo"),
          escapeCsvField(r.teamName || ""),
          escapeCsvField(r.teamSize || 1),
          escapeCsvField(teammatesSummary),
          escapeCsvField(r.projectTitle || ""),
          escapeCsvField(r.problemStatement || ""),
          escapeCsvField(r.trackPreference || ""),
          escapeCsvField(r.githubUrl || ""),
          escapeCsvField(r.linkedinUrl || ""),
          escapeCsvField(r.portfolioUrl || ""),
          escapeCsvField(r.resumeUrl || ""),
          escapeCsvField(r.experienceLevel || ""),
          escapeCsvField(r.tshirtSize || ""),
          escapeCsvField(r.mentor || ""),
          escapeCsvField(r.projectIdea || ""),
          escapeCsvField(new Date(r.createdAt).toISOString()),
        ].join(",");
      });

      const csvContent = [headers.join(","), ...rows].join("\n");
      const filename = `${event.slug || "event"}-registrations-${new Date().toISOString().slice(0, 10)}.csv`;

      return new Response(csvContent, {
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": `attachment; filename="${filename}"`,
        },
      });
    }

    return NextResponse.json({
      event: {
        _id: event._id,
        title: event.title,
        slug: event.slug,
        hostingType: event.hostingType,
        eventType: event.eventType,
        formConfig: event.formConfig,
      },
      registrations,
      total: registrations.length,
    });
  } catch (error: any) {
    console.error("[GET /api/events/:id/registrations] Error:", error);
    return NextResponse.json(
      { error: "Failed to fetch event registrations" },
      { status: 500 },
    );
  }
}

export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const session = await getServerSession(authOptions);
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    if (!canWrite(session)) {
      return NextResponse.json(
        { error: "Forbidden: Write permission required to add registrations." },
        { status: 403 },
      );
    }

    await db();
    const { id } = await params;

    const event = await Event.findById(id);
    if (!event) {
      return NextResponse.json({ error: "Event not found" }, { status: 404 });
    }

    const json = await req.json();
    const parsed = eventRegistrationCreateSchema.safeParse({
      ...json,
      eventId: id,
    });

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

    // Check for duplicate registration by email for this event (if email provided)
    if (data.email) {
      const existing = await EventRegistration.findOne({
        eventId: id,
        email: data.email.toLowerCase(),
      });

      if (existing) {
        return NextResponse.json(
          { error: "A registration with this email address already exists for this event." },
          { status: 409 },
        );
      }
    }

    const registration = await EventRegistration.create({
      ...data,
      eventId: event._id,
      eventSlug: event.slug,
      eventTitle: event.title,
      status: "confirmed",
    });

    // Increment registration count
    await Event.findByIdAndUpdate(id, { $inc: { registrationCount: 1 } });

    await logActivity({
      action: "event_registration_manual",
      actor: (session.user as any)?.email || "admin",
      entityType: "event",
      entityId: String(registration._id),
      description: `Admin registered participant "${registration.fullName}" for event "${event.title}"`,
      details: {
        eventId: id,
        eventTitle: event.title,
        participantName: registration.fullName,
        email: registration.email,
        isTeam: registration.isTeam,
      },
    });

    return NextResponse.json({ registration }, { status: 201 });
  } catch (error: any) {
    console.error("[POST /api/events/:id/registrations] Error:", error);
    return NextResponse.json(
      { error: "Failed to record registration" },
      { status: 500 },
    );
  }
}
