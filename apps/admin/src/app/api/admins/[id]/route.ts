import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import bcrypt from "bcryptjs";
import { authOptions } from "@/lib/auth";
import { isSuperAdmin } from "@/lib/permissions";
import { db } from "@/lib/db";
import { Admin, logActivity } from "@gearsprint/shared/models";
import { adminUpdateSchema } from "@gearsprint/shared/schemas";

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const session = await getServerSession(authOptions);
    if (!session || !isSuperAdmin(session)) {
      return NextResponse.json(
        { error: "Forbidden: Superadmin access required." },
        { status: 403 },
      );
    }

    const { id } = await params;
    const json = await req.json();
    const parsed = adminUpdateSchema.safeParse(json);

    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Validation failed",
          details: parsed.error.flatten().fieldErrors,
        },
        { status: 400 },
      );
    }

    await db();

    const updateData: Record<string, any> = {};
    if (parsed.data.name) updateData.name = parsed.data.name.trim();
    if (parsed.data.role) updateData.role = parsed.data.role;
    if (parsed.data.permission) updateData.permission = parsed.data.permission;
    if (parsed.data.status) updateData.status = parsed.data.status;

    if (parsed.data.password) {
      updateData.passwordHash = await bcrypt.hash(parsed.data.password.trim(), 12);
    }

    const updateOps: Record<string, any> = {};
    if (Object.keys(updateData).length > 0) {
      updateOps.$set = updateData;
    }

    if (json.unlock === true) {
      if (!updateOps.$set) updateOps.$set = {};
      updateOps.$set.failedPasswordAttempts = 0;
      updateOps.$unset = { lockoutUntil: 1, loginOtp: 1 };
    }

    const updated = await Admin.findByIdAndUpdate(
      id,
      updateOps,
      { new: true },
    )
      .select("-passwordHash -loginOtp")
      .lean();

    if (!updated) {
      return NextResponse.json({ error: "Admin not found." }, { status: 404 });
    }

    const actorEmail = (session.user as any)?.email || "superadmin";
    setImmediate(() => {
      logActivity({
        action: json.unlock === true ? "admin_unlocked" : "admin_updated",
        actor: actorEmail,
        entityType: "admin",
        entityId: id,
        description: json.unlock === true
          ? `Unlocked admin account for ${updated.name} (${updated.email})`
          : `Updated admin account for ${updated.name} (${updated.email}) - Role: ${updated.role}, Permission: ${updated.permission}, Status: ${updated.status}`,
        details: {
          name: updated.name,
          email: updated.email,
          role: updated.role,
          permission: updated.permission,
          status: updated.status,
          unlocked: json.unlock === true,
          passwordChanged: !!parsed.data.password,
        },
      }).catch((err) => console.error("[PATCH /api/admins/:id] logActivity error:", err));
    });

    return NextResponse.json({ admin: updated });
  } catch (error: any) {
    console.error("[PATCH /api/admins/:id] Error:", error);
    return NextResponse.json(
      { error: "Failed to update admin account." },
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
    if (!session || !isSuperAdmin(session)) {
      return NextResponse.json(
        { error: "Forbidden: Superadmin access required." },
        { status: 403 },
      );
    }

    const { id } = await params;

    // Prevent superadmin from deleting themselves
    const currentUserId = (session.user as any)?.id;
    if (currentUserId && currentUserId === id) {
      return NextResponse.json(
        { error: "Cannot delete your own active superadmin account." },
        { status: 400 },
      );
    }

    await db();

    const deleted = await Admin.findByIdAndDelete(id).lean();
    if (!deleted) {
      return NextResponse.json({ error: "Admin not found." }, { status: 404 });
    }

    const actorEmail = (session.user as any)?.email || "superadmin";
    setImmediate(() => {
      logActivity({
        action: "admin_deleted",
        actor: actorEmail,
        entityType: "admin",
        entityId: id,
        description: `Removed admin account ${deleted.email} (${deleted.name})`,
        details: {
          email: deleted.email,
          name: deleted.name,
          role: deleted.role,
        },
      }).catch((err) => console.error("[DELETE /api/admins/:id] logActivity error:", err));
    });

    return NextResponse.json({ success: true, message: "Admin account removed." });
  } catch (error: any) {
    console.error("[DELETE /api/admins/:id] Error:", error);
    return NextResponse.json(
      { error: "Failed to delete admin account." },
      { status: 500 },
    );
  }
}
