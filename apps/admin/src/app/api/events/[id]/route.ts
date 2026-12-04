import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { canWrite } from "@/lib/permissions";
import { db } from "@/lib/db";
import {
  Event,
  EventRegistration,
  Evaluator,
  EvaluationSubmission,
  logActivity,
} from "@gearsprint/shared/models";
import { eventUpdateSchema } from "@gearsprint/shared/schemas";
import { triggerWebRevalidation } from "@/lib/revalidate-web";

// Clean slug generator (synchronized with updated shared types)
function slugify(text: string): string {
  return text
    .toString()
    .toLowerCase()
    .trim()
    .replace(/\s+/g, "-")
    .replace(/[^\w\-]+/g, "")
    .replace(/\-\-+/g, "-")
    .replace(/^-+/, "")
    .replace(/-+$/, "");
}

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const session = await getServerSession(authOptions);
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    await db();
    const { id } = await params;

    const [event, regCount] = await Promise.all([
      Event.findById(id).maxTimeMS(5000).lean(),
      EventRegistration.countDocuments({ eventId: id }),
    ]);
    if (!event) {
      return NextResponse.json({ error: "Event not found" }, { status: 404 });
    }

    return NextResponse.json({
      event: {
        ...event,
        registrationCount: regCount,
      },
    });
  } catch (error: any) {
    console.error("[GET /api/events/:id] Error:", error);
    return NextResponse.json(
      { error: "Failed to fetch event" },
      { status: 500 },
    );
  }
}

export async function PATCH(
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
        { error: "Forbidden: Write permission required to edit events." },
        { status: 403 },
      );
    }

    await db();
    const { id } = await params;

    const existing = await Event.findById(id);
    if (!existing) {
      return NextResponse.json({ error: "Event not found" }, { status: 404 });
    }

    const json = await req.json();
    if (json && json.hostingType === "own_host") {
      json.hostingType = "hosted_by";
    }
    const parsed = eventUpdateSchema.safeParse(json);

    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Validation failed",
          details: parsed.error.flatten().fieldErrors,
        },
        { status: 400 },
      );
    }

    const updateData: Record<string, any> = {};
    if (json && typeof json === "object") {
      for (const [key, value] of Object.entries(parsed.data)) {
        if (key in json && value !== undefined) {
          updateData[key] = value;
        }
      }
      if (typeof json.isVisible === "boolean") {
        updateData.isVisible = json.isVisible;
      }
    }

    // If slug is being updated, verify uniqueness
    if (updateData.slug && updateData.slug !== existing.slug) {
      const cleanSlug = slugify(updateData.slug);
      const duplicate = await Event.findOne({ slug: cleanSlug, _id: { $ne: id } });
      if (duplicate) {
        return NextResponse.json(
          { error: "An event with this URL slug already exists. Please pick a distinct slug." },
          { status: 409 },
        );
      }
      updateData.slug = cleanSlug;
    }

    if (updateData.startDate) {
      updateData.startDate = new Date(updateData.startDate);
    }
    if (updateData.endDate) {
      updateData.endDate = new Date(updateData.endDate);
    }
    if (updateData.registrationDeadline) {
      updateData.registrationDeadline = new Date(updateData.registrationDeadline);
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

    const updated = (await Event.findByIdAndUpdate(
      id,
      { $set: updateData },
      { new: true, runValidators: false, strict: false },
    ).lean()) as Record<string, any> | null;

    if (!updated) {
      return NextResponse.json({ error: "Event not found" }, { status: 404 });
    }

    const isVisibilityOnlyUpdate =
      Object.keys(updateData).length === 1 && "isVisible" in updateData;

    triggerWebRevalidation(updated.slug);

    setImmediate(() => {
      logActivity({
        action: isVisibilityOnlyUpdate ? "event_visibility_updated" : "event_updated",
        actor: (session.user as any)?.email || "admin",
        entityType: "event",
        entityId: id,
        description: isVisibilityOnlyUpdate
          ? `${updated.isVisible === false ? "Hidden" : "Shown"} event on user events page: "${updated.title}"`
          : `Updated event: "${updated.title}" - Status: ${updated.status}`,
        details: {
          title: updated.title,
          status: updated.status,
          hostingType: updated.hostingType,
          isVisible: updated.isVisible !== false,
        },
      }).catch(() => {});
    });

    return NextResponse.json({ event: updated });
  } catch (error: any) {
    console.error("[PATCH /api/events/:id] Error:", error);
    return NextResponse.json(
      { error: "Failed to update event" },
      { status: 500 },
    );
  }
}

export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const session = await getServerSession(authOptions);
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    if (!canWrite(session)) {
      return NextResponse.json(
        { error: "Forbidden: Write permission required to delete events." },
        { status: 403 },
      );
    }

    await db();
    const { id } = await params;

    const deleted = await Event.findByIdAndDelete(id).select("title slug").lean();
    if (!deleted) {
      return NextResponse.json({ error: "Event not found" }, { status: 404 });
    }

    const [regDelete] = await Promise.all([
      EventRegistration.deleteMany({ eventId: id }),
      Evaluator.deleteMany({ eventId: id }),
      EvaluationSubmission.deleteMany({ eventId: id }),
    ]);

    triggerWebRevalidation(deleted.slug);

    setImmediate(() => {
      logActivity({
        action: "event_deleted",
        actor: (session.user as any)?.email || "admin",
        entityType: "event",
        entityId: id,
        description: `Deleted event: "${deleted.title}" and pruned ${regDelete.deletedCount} associated registrations.`,
        details: {
          title: deleted.title,
          slug: deleted.slug,
          prunedRegistrations: regDelete.deletedCount,
        },
      }).catch(() => {});
    });

    return NextResponse.json({ success: true, message: "Event and registrations deleted successfully" });
  } catch (error: any) {
    console.error("[DELETE /api/events/:id] Error:", error);
    return NextResponse.json(
      { error: "Failed to delete event" },
      { status: 500 },
    );
  }
}
