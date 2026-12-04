import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { canWrite } from "@/lib/permissions";
import { db } from "@/lib/db";
import {
  Event,
  Evaluator,
  EvaluationSubmission,
  EventRegistration,
  logActivity,
  mongoose,
} from "@gearsprint/shared/models";
import { generateEvaluatorCode } from "@gearsprint/shared/constants";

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

    const eventObjectId = mongoose.Types.ObjectId.isValid(id)
      ? new mongoose.Types.ObjectId(id)
      : id;

    const [evaluators, submissions, totalTeams] = await Promise.all([
      Evaluator.find({ eventId: id })
        .select("-loginOtp")
        .sort({ createdAt: -1 })
        .maxTimeMS(5000)
        .lean(),
      EvaluationSubmission.aggregate([
        { $match: { eventId: eventObjectId } },
        { $group: { _id: "$evaluatorId", count: { $sum: 1 } } },
      ]),
      EventRegistration.countDocuments({
        eventId: id,
        status: { $in: ["confirmed", "attended"] },
      }),
    ]);

    const submissionMap = new Map<string, number>();
    for (const s of submissions) {
      submissionMap.set(String(s._id), s.count);
    }

    const enriched = evaluators.map((e: any) => {
      const now = Date.now();
      const expiresAtMs = new Date(e.expiresAt).getTime();
      let status = e.status;
      if (status === "active" && expiresAtMs < now) {
        status = "expired";
      }

      const evaluatedCount = submissionMap.get(String(e._id)) || 0;

      return {
        ...e,
        status,
        evaluatedCount,
        totalTeams,
        isExpired: expiresAtMs < now,
      };
    });

    return NextResponse.json({
      evaluators: enriched,
      totalTeams,
    });
  } catch (error: any) {
    console.error("[GET /api/events/:id/evaluation/evaluators] Error:", error);
    return NextResponse.json(
      { error: "Failed to fetch evaluators" },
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
        { error: "Forbidden: Write permission required to create evaluators." },
        { status: 403 },
      );
    }

    await db();
    const { id } = await params;

    const event = await Event.findById(id).select("title slug").lean();
    if (!event) {
      return NextResponse.json({ error: "Event not found" }, { status: 404 });
    }

    const body = await req.json();
    const name = String(body.name || "").trim();
    if (!name) {
      return NextResponse.json(
        { error: "Evaluator / Judge name is required" },
        { status: 400 },
      );
    }

    const email = String(body.email || "").trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json(
        { error: "A valid evaluator email address is required for OTP verification" },
        { status: 400 },
      );
    }

    const role = String(body.role || "Judge").trim();
    const organization = String(body.organization || "").trim();
    const assignedTrack = String(body.assignedTrack || "").trim();
    const notes = String(body.notes || "").trim();
    const durationHours = Math.max(1, Math.min(720, Number(body.durationHours) || 48));

    // Expiration timestamp
    const expiresAt = new Date(Date.now() + durationHours * 3600 * 1000);

    // Generate unique passcode
    let accessCode = body.customCode ? String(body.customCode).trim().toUpperCase() : "";
    if (accessCode) {
      const existing = await Evaluator.findOne({ accessCode });
      if (existing) {
        return NextResponse.json(
          { error: `The access code "${accessCode}" is already in use. Please choose another.` },
          { status: 400 },
        );
      }
    } else {
      let unique = false;
      let attempts = 0;
      while (!unique && attempts < 10) {
        accessCode = generateEvaluatorCode("EVAL");
        const existing = await Evaluator.findOne({ accessCode });
        if (!existing) unique = true;
        attempts++;
      }
    }

    const newEvaluator = await Evaluator.create({
      accessCode,
      eventId: id,
      eventSlug: event.slug,
      eventTitle: event.title,
      name,
      email,
      emailVerified: false,
      role,
      organization,
      assignedTrack,
      status: "active",
      expiresAt,
      createdBy: (session.user as any)?.id,
      notes,
    });

    await logActivity({
      action: "evaluator_created",
      actor: (session.user as any)?.email || "admin",
      entityType: "event",
      entityId: id,
      description: `Created temporary evaluator passcode ${accessCode} for judge "${name}" (${email}, ${role}) in event "${event.title}"`,
      details: {
        accessCode,
        email,
        evaluatorId: String(newEvaluator._id),
        expiresAt: expiresAt.toISOString(),
      },
    });

    return NextResponse.json({
      success: true,
      evaluator: newEvaluator,
      message: `Temporary Evaluator ID ${accessCode} created successfully!`,
    });
  } catch (error: any) {
    console.error("[POST /api/events/:id/evaluation/evaluators] Error:", error);
    return NextResponse.json(
      { error: "Failed to create temporary evaluator" },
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
        { error: "Forbidden: Write permission required." },
        { status: 403 },
      );
    }

    await db();
    const { id } = await params;
    const body = await req.json();
    const { evaluatorId, action } = body;

    if (!evaluatorId) {
      return NextResponse.json({ error: "Evaluator ID is required" }, { status: 400 });
    }

    const evaluator = await Evaluator.findOne({ _id: evaluatorId, eventId: id });
    if (!evaluator) {
      return NextResponse.json({ error: "Evaluator not found" }, { status: 404 });
    }

    if (action === "toggle_status") {
      const nextStatus = evaluator.status === "active" ? "revoked" : "active";
      evaluator.status = nextStatus as any;
      await evaluator.save();

      return NextResponse.json({
        success: true,
        evaluator,
        message: `Evaluator passcode is now ${nextStatus}`,
      });
    }

    if (action === "extend_time") {
      const additionalHours = Number(body.hours) || 24;
      const currentExpiry = new Date(evaluator.expiresAt).getTime();
      const baseTime = currentExpiry > Date.now() ? currentExpiry : Date.now();
      evaluator.expiresAt = new Date(baseTime + additionalHours * 3600 * 1000);
      evaluator.status = "active";
      await evaluator.save();

      return NextResponse.json({
        success: true,
        evaluator,
        message: `Passcode validity extended by ${additionalHours} hours`,
      });
    }

    if (action === "regenerate_code") {
      let accessCode = "";
      let unique = false;
      let attempts = 0;
      while (!unique && attempts < 10) {
        accessCode = generateEvaluatorCode("EVAL");
        const existing = await Evaluator.findOne({ accessCode });
        if (!existing) unique = true;
        attempts++;
      }
      evaluator.accessCode = accessCode;
      evaluator.status = "active";
      evaluator.emailVerified = false;
      evaluator.loginOtp = undefined;
      await evaluator.save();

      return NextResponse.json({
        success: true,
        evaluator,
        message: `New passcode ${accessCode} generated successfully`,
      });
    }

    if (action === "update_email") {
      const nextEmail = String(body.email || "").trim().toLowerCase();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(nextEmail)) {
        return NextResponse.json(
          { error: "Please provide a valid email address" },
          { status: 400 },
        );
      }
      evaluator.email = nextEmail;
      evaluator.emailVerified = false;
      evaluator.loginOtp = undefined;
      await evaluator.save();

      return NextResponse.json({
        success: true,
        evaluator,
        message: `Verification email updated to ${nextEmail}`,
      });
    }

    // Generic update
    if (body.name) evaluator.name = String(body.name).trim();
    if (body.role) evaluator.role = String(body.role).trim();
    if (body.email !== undefined) {
      const nextEmail = String(body.email || "").trim().toLowerCase();
      if (nextEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(nextEmail)) {
        return NextResponse.json({ error: "Invalid email address" }, { status: 400 });
      }
      if (nextEmail !== evaluator.email) {
        evaluator.email = nextEmail;
        evaluator.emailVerified = false;
        evaluator.loginOtp = undefined;
      }
    }
    if (body.assignedTrack !== undefined) evaluator.assignedTrack = String(body.assignedTrack).trim();
    if (body.notes !== undefined) evaluator.notes = String(body.notes).trim();
    await evaluator.save();

    return NextResponse.json({
      success: true,
      evaluator,
      message: "Evaluator updated successfully",
    });
  } catch (error: any) {
    console.error("[PATCH /api/events/:id/evaluation/evaluators] Error:", error);
    return NextResponse.json(
      { error: "Failed to update evaluator" },
      { status: 500 },
    );
  }
}

export async function DELETE(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const session = await getServerSession(authOptions);
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    if (!canWrite(session)) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    await db();
    const { id } = await params;
    const url = new URL(req.url);
    const evaluatorId = url.searchParams.get("evaluatorId");

    if (!evaluatorId) {
      return NextResponse.json({ error: "evaluatorId is required" }, { status: 400 });
    }

    await Evaluator.deleteOne({ _id: evaluatorId, eventId: id });

    return NextResponse.json({
      success: true,
      message: "Evaluator deleted successfully",
    });
  } catch (error: any) {
    console.error("[DELETE /api/events/:id/evaluation/evaluators] Error:", error);
    return NextResponse.json(
      { error: "Failed to delete evaluator" },
      { status: 500 },
    );
  }
}
