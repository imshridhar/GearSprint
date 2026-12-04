import { NextResponse } from "next/server";
import {
  connectDB,
  Event,
  EventRegistration,
  notifyAdmins,
  logActivity,
  mongoose,
  type EventRegistrationDocument,
} from "@gearsprint/shared/models";
import { generateReferenceId } from "@gearsprint/shared/constants";
import { createRateLimiter } from "@/lib/rate-limit";

const registrationLimiter = createRateLimiter({
  maxRequests: 10,
  windowMs: 15 * 60 * 1000,
});

export const dynamic = "force-dynamic";

export async function POST(
  req: Request,
  { params }: { params: Promise<{ slug: string }> },
) {
  try {
    const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
    if (!registrationLimiter.isAllowed(ip)) {
      return NextResponse.json(
        { error: "Too many registration attempts from this device. Please wait a few minutes." },
        { status: 429 },
      );
    }

    const { slug } = await params;
    const cleanSlug = slug.toLowerCase().trim();

    const uri = process.env.MONGODB_URI;
    if (!uri) {
      return NextResponse.json(
        { error: "Database configuration missing on server." },
        { status: 500 },
      );
    }

    // Connect with auto-reconnect fallback if previous socket was stale
    try {
      await connectDB(uri);
    } catch (connErr: unknown) {
      console.warn(
        "[POST /api/events/:slug/register] Initial connectDB retry:",
        connErr instanceof Error ? connErr.message : String(connErr),
      );
      try {
        await mongoose.disconnect();
      } catch {}
      await connectDB(uri);
    }

    // Find the event in the database (selecting only fields required for registration)
    const escapedSlug = cleanSlug.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    let event = await Event.findOne({ slug: cleanSlug })
      .setOptions({ strictQuery: false })
      .select("_id slug title status isVisible maxParticipants registrationCount eventType mode venue formConfig")
      .maxTimeMS(4000)
      .lean();
    if (!event) {
      event = await Event.findOne({ slug: new RegExp(`^${escapedSlug}$`, "i") })
        .setOptions({ strictQuery: false })
        .select("_id slug title status isVisible maxParticipants registrationCount eventType mode venue formConfig")
        .maxTimeMS(4000)
        .lean();
    }

    if (!event || event.status === "draft" || (event as { isVisible?: boolean }).isVisible === false) {
      return NextResponse.json({ error: "Event not found" }, { status: 404 });
    }

    if (event.status === "completed" || event.status === "cancelled") {
      return NextResponse.json(
        { error: `Registration for this event is closed because the event is ${event.status}.` },
        { status: 400 },
      );
    }

    // Check capacity
    if (event.maxParticipants > 0 && event.registrationCount >= event.maxParticipants) {
      return NextResponse.json(
        { error: "This event has reached maximum participant capacity. Registration is closed." },
        { status: 400 },
      );
    }

    const body = await req.json();

    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return NextResponse.json({ error: "Invalid request payload." }, { status: 400 });
    }

    if (typeof body.fullName === "string" && body.fullName.length > 160) {
      return NextResponse.json({ error: "Full name must be 160 characters or fewer." }, { status: 400 });
    }
    if (typeof body.projectIdea === "string" && body.projectIdea.length > 4000) {
      return NextResponse.json({ error: "Project pitch must be 4000 characters or fewer." }, { status: 400 });
    }
    if (body.customAnswers && JSON.stringify(body.customAnswers).length > 16384) {
      return NextResponse.json({ error: "Custom answers payload is too large." }, { status: 400 });
    }

    // -------------------------------------------------------------------------
    // Dynamic Form Fields Validation (based on event.formConfig)
    // -------------------------------------------------------------------------
    const formConfig = event.formConfig || {};

    // 1. Full Name & Email (based on formConfig)
    if (!body.fullName || typeof body.fullName !== "string" || body.fullName.trim().length < 2) {
      return NextResponse.json({ error: "Please provide your full name (at least 2 characters)." }, { status: 400 });
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    const emailConfig = formConfig.email ?? { enabled: true, required: true };
    const emailEnabled = emailConfig.enabled !== false;
    const emailRequired = emailConfig.required !== false;

    let cleanEmail = "";
    if (emailEnabled) {
      if (emailRequired) {
        if (!body.email || !emailRegex.test(body.email.trim())) {
          return NextResponse.json({ error: "Please provide a valid email address." }, { status: 400 });
        }
        cleanEmail = body.email.trim().toLowerCase();
      } else if (body.email && typeof body.email === "string" && body.email.trim().length > 0) {
        if (!emailRegex.test(body.email.trim())) {
          return NextResponse.json({ error: "Please provide a valid email address or leave it blank." }, { status: 400 });
        }
        cleanEmail = body.email.trim().toLowerCase();
      }
    } else if (body.email && typeof body.email === "string" && emailRegex.test(body.email.trim())) {
      cleanEmail = body.email.trim().toLowerCase();
    }

    // Check if email already registered for this event (only if cleanEmail is provided)
    if (cleanEmail) {
      const duplicate = await EventRegistration.findOne({
        eventId: event._id,
        email: cleanEmail,
      })
        .select("_id referenceId")
        .maxTimeMS(4000)
        .lean();
      if (duplicate) {
        return NextResponse.json(
          {
            error: "You are already registered for this event! Check your email or use Reference ID: " + duplicate.referenceId,
            referenceId: duplicate.referenceId,
          },
          { status: 409 },
        );
      }
    }

    // 2. USN / Roll Number / Student ID
    if (formConfig.usn?.enabled && formConfig.usn?.required) {
      if (!body.usn || body.usn.trim().length < 2) {
        return NextResponse.json({ error: "Please provide your USN / Roll Number / Student ID." }, { status: 400 });
      }
    }

    // 3. Phone / WhatsApp
    if (formConfig.phone?.enabled && formConfig.phone?.required) {
      if (!body.phone || body.phone.trim().length < 8) {
        return NextResponse.json({ error: "Please provide a valid phone / WhatsApp number." }, { status: 400 });
      }
    }

    // 4. Organization / College
    if (formConfig.organization?.enabled && formConfig.organization?.required) {
      if (!body.organization || body.organization.trim().length < 2) {
        return NextResponse.json({ error: "Please specify your College, University, or Company name." }, { status: 400 });
      }
    }

    // 5. Branch / Department
    if (formConfig.branch?.enabled && formConfig.branch?.required) {
      if (!body.branch || body.branch.trim().length < 2) {
        return NextResponse.json({ error: "Please specify your Branch / Department." }, { status: 400 });
      }
    }

    // 6. Semester / Academic Year
    if (formConfig.semester?.enabled && formConfig.semester?.required) {
      if (!body.semester || body.semester.trim().length < 1) {
        return NextResponse.json({ error: "Please specify your Semester / Year." }, { status: 400 });
      }
    }

    // 7. Team Registration validation
    const teamCfg = formConfig.teamRegistration || {};
    const isTeam = Boolean(body.isTeam);

    if (isTeam && !teamCfg.enabled) {
      return NextResponse.json({ error: "Team registration is not enabled for this event." }, { status: 400 });
    }

    if (!isTeam && teamCfg.enabled && !teamCfg.allowSolo) {
      return NextResponse.json(
        { error: `This hackathon requires a team submission (minimum ${teamCfg.minTeamSize || 2} members). Solo registrations are disabled.` },
        { status: 400 },
      );
    }

    if (isTeam) {
      if (teamCfg.requireTeamName !== false && (!body.teamName || body.teamName.trim().length < 2)) {
        return NextResponse.json({ error: "Please provide a valid team name (at least 2 characters)." }, { status: 400 });
      }

      const teammates = Array.isArray(body.teammates) ? body.teammates : [];
      const totalTeamSize = 1 + teammates.length; // Leader + Teammates

      const minSize = teamCfg.minTeamSize || 2;
      const maxSize = teamCfg.maxTeamSize || 4;

      if (totalTeamSize < minSize) {
        return NextResponse.json(
          { error: `Minimum team size is ${minSize} members. Please add at least ${minSize - 1} teammate(s).` },
          { status: 400 },
        );
      }
      if (totalTeamSize > maxSize) {
        return NextResponse.json(
          { error: `Maximum team size is ${maxSize} members.` },
          { status: 400 },
        );
      }

      const canCollectTeammateEmail = formConfig.email?.enabled !== false && teamCfg.collectTeammateEmail !== false;
      const canCollectTeammateUsn = formConfig.usn?.enabled !== false && Boolean(teamCfg.collectTeammateUsn);
      const canCollectTeammatePhone = formConfig.phone?.enabled !== false && Boolean(teamCfg.collectTeammatePhone);

      // Validate each teammate
      for (let i = 0; i < teammates.length; i++) {
        const tm = teammates[i];
        if (!tm.name || tm.name.trim().length < 1) {
          return NextResponse.json({ error: `Teammate #${i + 2} must have a valid full name.` }, { status: 400 });
        }
        if (canCollectTeammateEmail) {
          if (!tm.email || !emailRegex.test(tm.email.trim())) {
            return NextResponse.json({ error: `Teammate #${i + 2} must have a valid email address.` }, { status: 400 });
          }
        }
        if (canCollectTeammateUsn && (!tm.usn || tm.usn.trim().length < 2)) {
          return NextResponse.json({ error: `Please provide USN / Roll Number for Teammate #${i + 2} (${tm.name || "Member"}).` }, { status: 400 });
        }
        if (canCollectTeammatePhone && (!tm.phone || tm.phone.trim().length < 8)) {
          return NextResponse.json({ error: `Please provide a phone / WhatsApp number for Teammate #${i + 2}.` }, { status: 400 });
        }
      }
    }

    // 8. Project Title
    if (formConfig.projectTitle?.enabled && formConfig.projectTitle?.required) {
      if (!body.projectTitle || body.projectTitle.trim().length < 2) {
        return NextResponse.json({ error: "Please provide a Project / Prototype Title." }, { status: 400 });
      }
    }

    // Declared Problem Statement
    if (formConfig.problemStatement?.enabled && formConfig.problemStatement?.required) {
      if (!body.problemStatement || body.problemStatement.trim().length < 2) {
        return NextResponse.json({ error: "Please declare or select your Problem Statement / Challenge." }, { status: 400 });
      }
    }

    // 9. GitHub Profile
    if (formConfig.githubUrl?.enabled && formConfig.githubUrl?.required) {
      if (!body.githubUrl || !body.githubUrl.includes("github.com/")) {
        return NextResponse.json({ error: "Please provide a valid GitHub profile link (https://github.com/username)." }, { status: 400 });
      }
    }

    // 10. Track Preference
    if (formConfig.trackPreference?.enabled && formConfig.trackPreference?.required) {
      if (!body.trackPreference || body.trackPreference.trim().length < 2) {
        return NextResponse.json({ error: "Please select your preferred track / challenge theme." }, { status: 400 });
      }
    }

    // 11. Project Pitch / Synopsis
    if (formConfig.projectIdea?.enabled && formConfig.projectIdea?.required) {
      if (!body.projectIdea || body.projectIdea.trim().length < 10) {
        return NextResponse.json({ error: "Please provide a brief project pitch / synopsis (minimum 10 characters)." }, { status: 400 });
      }
    }

    // 12. T-Shirt Size
    if (formConfig.tshirtSize?.enabled && formConfig.tshirtSize?.required) {
      if (!body.tshirtSize) {
        return NextResponse.json({ error: "Please select your T-shirt size." }, { status: 400 });
      }
    }

    // 13. Mentor / Faculty Guide / Advisor
    if (formConfig.mentor?.enabled && formConfig.mentor?.required) {
      if (!body.mentor || body.mentor.trim().length < 2) {
        return NextResponse.json({ error: "Please provide your Mentor / Faculty Guide or Advisor's name." }, { status: 400 });
      }
    }

    // -------------------------------------------------------------------------
    // Create the Registration Record (with retry protection for reference ID collision)
    // -------------------------------------------------------------------------
    const referencePrefix = event.eventType === "hackathon" ? "GFZ-HACK" : "GFZ-EVT";
    let referenceId = generateReferenceId(referencePrefix);
    type FullRegistration = EventRegistrationDocument & {
      _id: mongoose.Types.ObjectId;
      createdAt: Date;
      problemStatement?: string;
    };
    let registration: FullRegistration | null = null;
    let attempts = 0;

    while (attempts < 3) {
      try {
        registration = (await EventRegistration.create({
          referenceId,
          eventId: event._id,
          eventSlug: event.slug,
          eventTitle: event.title,
          status: "confirmed",
          fullName: body.fullName.trim(),
          usn: body.usn?.trim() || "",
          email: cleanEmail,
          phone: body.phone?.trim() || "",
          organization: body.organization?.trim() || "",
          branch: body.branch?.trim() || "",
          semester: body.semester?.trim() || "",
          participantType: body.participantType?.trim() || "",
          city: body.city?.trim() || "",
          isTeam,
          teamName: isTeam ? body.teamName?.trim() : "",
          teamSize: isTeam ? 1 + (body.teammates?.length || 0) : 1,
          teammates: isTeam
            ? (body.teammates || []).map((t: {
                name?: string;
                email?: string;
                usn?: string;
                phone?: string;
                branch?: string;
                semester?: string;
                college?: string;
                role?: string;
                github?: string;
              }) => ({
                name: t.name?.trim() || "",
                email: t.email?.trim().toLowerCase() || "",
                usn: t.usn?.trim() || "",
                phone: t.phone?.trim() || "",
                branch: t.branch?.trim() || "",
                semester: t.semester?.trim() || "",
                college: t.college?.trim() || "",
                role: t.role?.trim() || "",
                github: t.github?.trim() || "",
              }))
            : [],
          projectTitle: body.projectTitle?.trim() || "",
          problemStatement: body.problemStatement?.trim() || "",
          githubUrl: body.githubUrl?.trim() || "",
          linkedinUrl: body.linkedinUrl?.trim() || "",
          portfolioUrl: body.portfolioUrl?.trim() || "",
          resumeUrl: body.resumeUrl?.trim() || "",
          experienceLevel: body.experienceLevel || "",
          trackPreference: formConfig.trackPreference?.enabled !== false ? (body.trackPreference?.trim() || "") : "",
          projectIdea: body.projectIdea?.trim() || "",
          tshirtSize: body.tshirtSize || "",
          mentor: body.mentor?.trim() || "",
          customAnswers: body.customAnswers || {},
          ip,
          userAgent: req.headers.get("user-agent") || "",
        })) as unknown as FullRegistration;
        break;
      } catch (err: unknown) {
        const mongoErr = err as { code?: number; keyPattern?: { referenceId?: number } };
        if (mongoErr?.code === 11000 && mongoErr?.keyPattern?.referenceId && attempts < 2) {
          attempts++;
          referenceId = generateReferenceId(referencePrefix);
          continue;
        }
        throw err;
      }
    }

    if (!registration) {
      throw new Error("Unable to create registration record in database.");
    }

    // Fire-and-forget count increment
    Event.updateOne({ _id: event._id }, { $inc: { registrationCount: 1 } }).exec().catch((err) =>
      console.warn("[POST /api/events/:slug/register] Count increment non-fatal error:", err),
    );

    // Completely detach activity log & admin push notification from request lifecycle
    setImmediate(() => {
      Promise.allSettled([
        logActivity({
          action: "event_registration_submitted",
          actor: cleanEmail || registration.fullName || "anonymous",
          entityType: "event",
          entityId: String(registration._id),
          description: `New registration for "${event.title}": ${isTeam ? `Team ${registration.teamName} (${registration.fullName})` : registration.fullName}`,
          details: {
            eventId: String(event._id),
            eventTitle: event.title,
            referenceId,
            participantName: registration.fullName,
            email: cleanEmail,
            isTeam,
            teamName: registration.teamName,
            trackPreference: registration.trackPreference,
          },
        }),
        notifyAdmins({
          title: `New Registration: ${event.title}`,
          body: `${isTeam ? `Team "${registration.teamName}" (${registration.fullName})` : registration.fullName} just registered! Ref: ${referenceId}`,
          url: `/events`,
          data: {
            eventId: String(event._id),
            referenceId,
          },
        }),
      ]).catch((err) =>
        console.warn("[POST /api/events/:slug/register] Background notification non-fatal error:", err),
      );
    });

    return NextResponse.json(
      {
        success: true,
        referenceId: registration.referenceId,
        registration: {
          _id: registration._id,
          referenceId: registration.referenceId,
          eventTitle: registration.eventTitle,
          fullName: registration.fullName,
          email: registration.email,
          isTeam: registration.isTeam,
          teamName: registration.teamName,
          trackPreference: formConfig.trackPreference?.enabled !== false ? (registration.trackPreference || "") : "",
          problemStatement: registration.problemStatement || "",
          mentor: registration.mentor || "",
          status: registration.status,
          createdAt: registration.createdAt,
          whatsappGroup:
            event.formConfig?.whatsappGroup?.enabled && event.formConfig?.whatsappGroup?.url
              ? {
                  enabled: true,
                  url: event.formConfig.whatsappGroup.url,
                  title: event.formConfig.whatsappGroup.title || "Join Official WhatsApp Group",
                  message:
                    event.formConfig.whatsappGroup.message ||
                    "Connect with fellow participants, mentors, organizers, and get live event announcements.",
                }
              : null,
        },
      },
      { status: 201 },
    );
  } catch (error: unknown) {
    console.error("[POST /api/events/:slug/register] Error:", error);
    const errObj = error as {
      code?: number;
      name?: string;
      message?: string;
      errors?: Record<string, { message?: string }>;
    };

    // If duplicate key error (duplicate email or index conflict)
    if (errObj?.code === 11000) {
      return NextResponse.json(
        { error: "A registration with this email already exists for this event." },
        { status: 409 },
      );
    }

    // If Mongoose Schema Validation error
    if (errObj?.name === "ValidationError") {
      const messages = Object.values(errObj.errors || {})
        .map((e) => e?.message)
        .filter(Boolean);
      return NextResponse.json(
        { error: messages[0] || "Invalid registration data. Please verify all required fields." },
        { status: 400 },
      );
    }

    // If database connection or server selection error
    if (
      errObj?.name === "MongooseServerSelectionError" ||
      errObj?.name === "MongoNetworkError" ||
      errObj?.name === "MongoServerSelectionError" ||
      errObj?.message?.includes("buffering timed out") ||
      errObj?.message?.includes("connect ECONNREFUSED")
    ) {
      try {
        await mongoose.disconnect();
      } catch {}
      return NextResponse.json(
        { error: "Database connection temporarily timed out. Please try submitting again in a moment." },
        { status: 503 },
      );
    }

    return NextResponse.json(
      { error: errObj?.message || "Failed to process registration. Please try again or contact support." },
      { status: 500 },
    );
  }
}
