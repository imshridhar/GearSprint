import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { canWrite } from "@/lib/permissions";
import { db } from "@/lib/db";
import { triggerWebRevalidation } from "@/lib/revalidate-web";
import { Event, EventRegistration, logActivity } from "@gearsprint/shared/models";
import { eventRegistrationUpdateSchema } from "@gearsprint/shared/schemas";

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string; regId: string }> },
) {
  try {
    const session = await getServerSession(authOptions);
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    if (!canWrite(session)) {
      return NextResponse.json(
        { error: "Forbidden: Write permission required." },
        { status: 403 },
      );
    }

    await db();
    const { id, regId } = await params;

    const json = await req.json();
    const parsed = eventRegistrationUpdateSchema.safeParse(json);

    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Validation failed",
          details: parsed.error.flatten().fieldErrors,
        },
        { status: 400 },
      );
    }

    const updateData: Record<string, any> = { ...parsed.data };
    if (updateData.checkInAt) {
      updateData.checkInAt = new Date(updateData.checkInAt);
    }

    const updated = await EventRegistration.findOneAndUpdate(
      { _id: regId, eventId: id },
      { $set: updateData },
      { new: true, runValidators: true },
    ).lean();

    if (!updated) {
      return NextResponse.json({ error: "Registration not found" }, { status: 404 });
    }

    const actorEmail = (session.user as any)?.email || "admin";
    setImmediate(() => {
      logActivity({
        action: "event_registration_updated",
        actor: actorEmail,
        entityType: "event",
        entityId: regId,
        description: `Updated registration ${updated.referenceId} for "${updated.fullName}" - Status: ${updated.status}`,
        details: {
          eventId: id,
          referenceId: updated.referenceId,
          newStatus: updated.status,
        },
      }).catch((err) => console.error("[PATCH /api/events/:id/registrations/:regId] logActivity error:", err));
    });

    return NextResponse.json({ registration: updated });
  } catch (error: any) {
    console.error("[PATCH /api/events/:id/registrations/:regId] Error:", error);
    return NextResponse.json(
      { error: "Failed to update registration" },
      { status: 500 },
    );
  }
}

export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string; regId: string }> },
) {
  try {
    const session = await getServerSession(authOptions);
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    if (!canWrite(session)) {
      return NextResponse.json(
        { error: "Forbidden: Write permission required." },
        { status: 403 },
      );
    }

    await db();
    const { id, regId } = await params;

    const registration = await EventRegistration.findOneAndDelete({
      _id: regId,
      eventId: id,
    }).lean();
    if (!registration) {
      return NextResponse.json({ error: "Registration not found" }, { status: 404 });
    }

    const updatedEvent = await Event.findOneAndUpdate(
      { _id: id, registrationCount: { $gt: 0 } },
      { $inc: { registrationCount: -1 } },
      { new: false, select: "slug" },
    ).lean();

    triggerWebRevalidation(updatedEvent?.slug);

    const actorEmail = (session.user as any)?.email || "admin";
    setImmediate(() => {
      logActivity({
        action: "event_registration_deleted",
        actor: actorEmail,
        entityType: "event",
        entityId: regId,
        description: `Deleted registration ${registration.referenceId} (${registration.fullName}) from event "${registration.eventTitle}"`,
        details: {
          eventId: id,
          referenceId: registration.referenceId,
          participantName: registration.fullName,
        },
      }).catch((err) => console.error("[DELETE /api/events/:id/registrations/:regId] logActivity error:", err));
    });

    return NextResponse.json({ success: true, message: "Registration deleted successfully" });
  } catch (error: any) {
    console.error("[DELETE /api/events/:id/registrations/:regId] Error:", error);
    return NextResponse.json(
      { error: "Failed to delete registration" },
      { status: 500 },
    );
  }
}
