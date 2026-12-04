import { NextResponse } from "next/server";
import {
  connectDB,
  CoHostInquiry,
  logActivity,
  notifyAdmins,
  mongoose,
} from "@gearsprint/shared/models";
import { generateReferenceId } from "@gearsprint/shared/constants";
import { coHostInquiryCreateSchema } from "@gearsprint/shared/schemas";
import { createRateLimiter } from "@/lib/rate-limit";

const coHostLimiter = createRateLimiter({
  maxRequests: 8,
  windowMs: 15 * 60 * 1000,
});

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  try {
    const ip =
      req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
    if (!coHostLimiter.isAllowed(ip)) {
      return NextResponse.json(
        {
          error:
            "Too many inquiries submitted from this device. Please wait a few minutes before trying again.",
        },
        { status: 429 },
      );
    }

    let body: unknown;
    try {
      body = await req.json();
    } catch {
      return NextResponse.json(
        { error: "Invalid request payload." },
        { status: 400 },
      );
    }

    const parsed = coHostInquiryCreateSchema.safeParse(body);
    if (!parsed.success) {
      const firstIssue = parsed.error.issues[0];
      return NextResponse.json(
        {
          error: firstIssue?.message || "Please check all required fields.",
          issues: parsed.error.issues,
        },
        { status: 400 },
      );
    }

    const uri = process.env.MONGODB_URI;
    if (!uri) {
      return NextResponse.json(
        { error: "Database configuration missing on server." },
        { status: 500 },
      );
    }

    try {
      await connectDB(uri);
    } catch (connErr: unknown) {
      console.warn(
        "[POST /api/co-host] Initial connectDB retry:",
        connErr instanceof Error ? connErr.message : String(connErr),
      );
      try {
        await mongoose.disconnect();
      } catch {}
      await connectDB(uri);
    }

    const data = parsed.data;
    const referenceId = generateReferenceId("COH");
    const userAgent = req.headers.get("user-agent") || "";

    const inquiry = await CoHostInquiry.create({
      referenceId,
      name: data.name,
      email: data.email.toLowerCase(),
      phone: data.phone,
      organization: data.organization,
      roleTitle: data.roleTitle,
      partnershipType: data.partnershipType,
      eventTitle: data.eventTitle,
      eventMode: data.eventMode,
      expectedParticipants: data.expectedParticipants,
      preferredTimeline: data.preferredTimeline,
      city: data.city,
      websiteUrl: data.websiteUrl,
      message: data.message,
      status: "new",
      ip,
      userAgent,
    });

    await Promise.allSettled([
      logActivity({
        action: "cohost_inquiry.submitted",
        actor: data.email.toLowerCase(),
        entityType: "event",
        entityId: String(inquiry._id),
        description: `New ${data.partnershipType.replace(/_/g, " ")} inquiry from ${data.name} (${data.organization})`,
        details: {
          referenceId,
          organization: data.organization,
          partnershipType: data.partnershipType,
          eventTitle: data.eventTitle,
        },
      }),
      notifyAdmins({
        title: "New Co-Host Inquiry",
        body: `${data.name} (${data.organization}) submitted a ${data.partnershipType.replace(/_/g, " ")} request.`,
        url: "/co-host",
        data: { referenceId, inquiryId: String(inquiry._id) },
      }),
    ]);

    return NextResponse.json(
      {
        success: true,
        referenceId,
        message:
          "Your co-host inquiry has been received. Our team will reach out shortly.",
      },
      { status: 201 },
    );
  } catch (error: unknown) {
    console.error("[POST /api/co-host] Error:", error);
    return NextResponse.json(
      { error: "Unable to submit your inquiry right now. Please try again." },
      { status: 500 },
    );
  }
}
