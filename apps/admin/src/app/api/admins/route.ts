import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import bcrypt from "bcryptjs";
import { authOptions } from "@/lib/auth";
import { isSuperAdmin } from "@/lib/permissions";
import { db } from "@/lib/db";
import { Admin, logActivity } from "@gearsprint/shared/models";
import { adminCreateSchema } from "@gearsprint/shared/schemas";

export async function GET() {
  try {
    const session = await getServerSession(authOptions);
    if (!session || !isSuperAdmin(session)) {
      return NextResponse.json(
        { error: "Forbidden: Superadmin access required." },
        { status: 403 },
      );
    }

    await db();

    const admins = await Admin.find({})
      .select("-passwordHash -loginOtp")
      .sort({ createdAt: -1 })
      .maxTimeMS(5000)
      .lean();

    return NextResponse.json({ admins });
  } catch (error: any) {
    console.error("[GET /api/admins] Error:", error);
    return NextResponse.json(
      { error: "Failed to fetch admin accounts." },
      { status: 500 },
    );
  }
}

export async function POST(req: Request) {
  try {
    const session = await getServerSession(authOptions);
    if (!session || !isSuperAdmin(session)) {
      return NextResponse.json(
        { error: "Forbidden: Superadmin access required." },
        { status: 403 },
      );
    }

    const json = await req.json();
    const parsed = adminCreateSchema.safeParse(json);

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

    const cleanEmail = parsed.data.email.toLowerCase().trim();
    const existing = await Admin.findOne({ email: cleanEmail });
    if (existing) {
      return NextResponse.json(
        { error: "An admin with this email address already exists." },
        { status: 409 },
      );
    }

    const passwordHash = await bcrypt.hash(parsed.data.password.trim(), 12);

    const currentUserId = (session.user as any)?.id;
    const createdBy =
      currentUserId && /^[0-9a-fA-F]{24}$/.test(currentUserId) ? currentUserId : undefined;

    const insertDoc: any = {
      name: parsed.data.name.trim(),
      email: cleanEmail,
      passwordHash,
      role: parsed.data.role || "admin",
      permission: parsed.data.permission || "write",
      status: parsed.data.status || "active",
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    if (createdBy) {
      insertDoc.createdBy = createdBy;
    }

    const result = await Admin.collection.insertOne(insertDoc);

    const adminResponse = {
      _id: String(result.insertedId),
      name: insertDoc.name,
      email: insertDoc.email,
      role: insertDoc.role,
      permission: insertDoc.permission,
      status: insertDoc.status,
      createdAt: insertDoc.createdAt,
    };

    await logActivity({
      action: "admin_created",
      actor: (session.user as any)?.email || "superadmin",
      entityType: "admin",
      entityId: String(result.insertedId),
      description: `Created admin account for ${insertDoc.name} (${insertDoc.email}) - Role: ${insertDoc.role}, Permission: ${insertDoc.permission}`,
      details: {
        name: insertDoc.name,
        email: insertDoc.email,
        role: insertDoc.role,
        permission: insertDoc.permission,
        status: insertDoc.status,
      },
    });

    return NextResponse.json({ admin: adminResponse }, { status: 201 });
  } catch (error: any) {
    console.error("[POST /api/admins] Error:", error);
    return NextResponse.json(
      { error: error?.message || "Failed to create admin user." },
      { status: 500 },
    );
  }
}
