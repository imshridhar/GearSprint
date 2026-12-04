import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { canWrite } from "@/lib/permissions";
import { db } from "@/lib/db";
import { CoHostInquiry, logActivity } from "@gearsprint/shared/models";
import { coHostInquiryUpdateSchema } from "@gearsprint/shared/schemas";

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
        { error: "Forbidden: Write permission required." },
        { status: 403 },
      );
    }

    await db();
    const { id } = await params;

    const json = await req.json();
    const parsed = coHostInquiryUpdateSchema.safeParse(json);

    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Validation failed",
          details: parsed.error.flatten().fieldErrors,
        },
        { status: 400 },
      );
    }

    const actor = session.user?.email || session.user?.name || "admin";
    const updateData: Record<string, unknown> = {
      ...parsed.data,
      reviewedBy: actor,
      reviewedAt: new Date(),
    };

    const updated = await CoHostInquiry.findByIdAndUpdate(
      id,
      { $set: updateData },
      { new: true, runValidators: true },
    ).lean();

    if (!updated) {
      return NextResponse.json({ error: "Inquiry not found" }, { status: 404 });
    }

    void logActivity({
      action: "cohost_inquiry.updated",
      actor,
      entityType: "event",
      entityId: String(id),
      description: `Updated co-host inquiry ${updated.referenceId} (${updated.organization}) to status "${updated.status}"`,
      details: {
        referenceId: updated.referenceId,
        status: updated.status,
      },
    });

    return NextResponse.json({ inquiry: updated });
  } catch (error) {
    console.error("[PATCH /api/co-host/:id] Error:", error);
    return NextResponse.json(
      { error: "Failed to update co-host inquiry" },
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
        { error: "Forbidden: Write permission required." },
        { status: 403 },
      );
    }

    await db();
    const { id } = await params;

    const deleted = await CoHostInquiry.findByIdAndDelete(id).lean();
    if (!deleted) {
      return NextResponse.json({ error: "Inquiry not found" }, { status: 404 });
    }

    const actor = session.user?.email || session.user?.name || "admin";
    void logActivity({
      action: "cohost_inquiry.deleted",
      actor,
      entityType: "event",
      entityId: String(id),
      description: `Deleted co-host inquiry ${deleted.referenceId} (${deleted.organization})`,
      details: {
        referenceId: deleted.referenceId,
        email: deleted.email,
      },
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("[DELETE /api/co-host/:id] Error:", error);
    return NextResponse.json(
      { error: "Failed to delete co-host inquiry" },
      { status: 500 },
    );
  }
}
