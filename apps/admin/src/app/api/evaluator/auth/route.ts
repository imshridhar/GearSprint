import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { Evaluator, Event, logActivity } from "@gearsprint/shared/models";
import { DEFAULT_EVALUATION_CRITERIA } from "@gearsprint/shared/constants";
import { createSlidingRateLimiter, getClientIp } from "@/lib/rate-limit";
import { sendOtpEmail } from "@/lib/mail";
import {
  EVAL_COOKIE_NAME,
  generateSixDigitOtp,
  hashEvaluatorOtp,
  maskEmail,
  signEvaluatorSessionCookie,
  verifyEvaluatorOtpHash,
  verifyEvaluatorSessionCookie,
} from "@/lib/evaluator-session";

const evalAuthLimiter = createSlidingRateLimiter(12, 15 * 60 * 1000);

function buildEventPayload(event: any) {
  const evaluationConfig = event.evaluationConfig || {
    enabled: true,
    title: `${event.title} Evaluation`,
    instructions: "Evaluate teams fairly across all criteria. Marks are saved automatically.",
    criteria: DEFAULT_EVALUATION_CRITERIA,
    allowNotes: true,
    allowPrizeNomination: true,
  };

  return {
    id: String(event._id),
    title: event.title,
    slug: event.slug,
    eventType: event.eventType,
    mode: event.mode,
    venue: event.venue,
    evaluationConfig,
  };
}

export async function POST(req: Request) {
  try {
    const ip = getClientIp(req);
    if (evalAuthLimiter.isLimited(ip)) {
      return NextResponse.json(
        { error: "Too many verification attempts. Please wait 15 minutes and try again." },
        { status: 429 },
      );
    }

    await db();
    const body = await req.json();
    const accessCode = String(body.accessCode || "").trim().toUpperCase();
    const otpInput = String(body.otp || "").trim();
    const resendOtp = Boolean(body.resendOtp);

    if (!accessCode) {
      return NextResponse.json(
        { error: "Please enter your temporary evaluator passcode" },
        { status: 400 },
      );
    }

    const evaluator = await Evaluator.findOne({ accessCode });
    if (!evaluator) {
      return NextResponse.json(
        { error: "Invalid temporary ID. Please check the code provided by the administrator." },
        { status: 401 },
      );
    }

    if (evaluator.status === "revoked") {
      return NextResponse.json(
        { error: "This evaluation session has been revoked by the administrator." },
        { status: 403 },
      );
    }

    const now = Date.now();
    const expiresAtMs = new Date(evaluator.expiresAt).getTime();
    if (expiresAtMs < now) {
      return NextResponse.json(
        { error: "This temporary evaluation ID has expired. Please contact the administrator for a renewed code." },
        { status: 403 },
      );
    }

    const hasEmail = Boolean(evaluator.email && evaluator.email.trim().length > 0);

    // Step 1 or Resend: Send 6-digit email verification OTP when email is configured
    if (hasEmail && (!otpInput || resendOtp)) {
      const otp = generateSixDigitOtp();
      const otpExpires = new Date(now + 10 * 60 * 1000);
      evaluator.loginOtp = {
        codeHash: hashEvaluatorOtp(String(evaluator._id), otp),
        expiresAt: otpExpires,
        attempts: 0,
      };
      await evaluator.save();

      await sendOtpEmail({
        toEmail: evaluator.email,
        name: evaluator.name,
        otp,
        contextLabel: "Evaluator Portal",
      });

      return NextResponse.json({
        requiresOtp: true,
        emailMasked: maskEmail(evaluator.email),
        evaluatorName: evaluator.name,
        message: `Verification code sent to ${maskEmail(evaluator.email)}`,
      });
    }

    // Step 2: Verify 6-digit email OTP
    if (hasEmail && otpInput) {
      const storedOtp = evaluator.loginOtp;
      if (!storedOtp?.codeHash || !storedOtp.expiresAt) {
        return NextResponse.json(
          { error: "No active verification code found. Please request a new code." },
          { status: 400 },
        );
      }

      if (new Date(storedOtp.expiresAt).getTime() < now) {
        return NextResponse.json(
          { error: "Verification code expired. Please click Resend Code." },
          { status: 401 },
        );
      }

      if ((storedOtp.attempts || 0) >= 5) {
        return NextResponse.json(
          { error: "Too many incorrect OTP attempts. Please request a new verification code." },
          { status: 429 },
        );
      }

      const validOtp = verifyEvaluatorOtpHash(String(evaluator._id), otpInput, storedOtp.codeHash);
      if (!validOtp) {
        await Evaluator.updateOne(
          { _id: evaluator._id },
          { $inc: { "loginOtp.attempts": 1 } },
        );
        return NextResponse.json(
          { error: "Incorrect 6-digit verification code. Please check your email and try again." },
          { status: 401 },
        );
      }
    }

    const event = await Event.findById(evaluator.eventId)
      .select("title slug eventType mode venue startDate endDate evaluationConfig")
      .lean();

    if (!event) {
      return NextResponse.json(
        { error: "Assigned event not found or is no longer active." },
        { status: 404 },
      );
    }

    await Evaluator.updateOne(
      { _id: evaluator._id },
      {
        $set: {
          emailVerified: hasEmail ? true : Boolean(evaluator.emailVerified),
          lastAccessedAt: new Date(),
          ip: req.headers.get("x-forwarded-for") || req.headers.get("x-real-ip") || "",
          userAgent: req.headers.get("user-agent") || "",
        },
        $unset: { loginOtp: 1 },
      },
    );

    setImmediate(() => {
      logActivity({
        action: "evaluator_authenticated",
        actor: evaluator.name,
        entityType: "event",
        entityId: String(evaluator.eventId),
        description: `Evaluator "${evaluator.name}" (${evaluator.role}) authenticated into evaluation portal with code ${accessCode}${hasEmail ? " (email OTP verified)" : ""}`,
        details: { accessCode, evaluatorId: String(evaluator._id), emailVerified: hasEmail },
      }).catch(() => {});
    });

    const cookieToken = signEvaluatorSessionCookie({
      id: String(evaluator._id),
      code: accessCode,
      emailVerified: hasEmail,
      exp: expiresAtMs,
    });

    const response = NextResponse.json({
      success: true,
      evaluator: {
        id: String(evaluator._id),
        name: evaluator.name,
        email: evaluator.email || "",
        emailVerified: hasEmail,
        role: evaluator.role,
        accessCode: evaluator.accessCode,
        organization: evaluator.organization,
        assignedTrack: evaluator.assignedTrack,
        expiresAt: evaluator.expiresAt,
      },
      event: buildEventPayload(event),
    });

    response.cookies.set(EVAL_COOKIE_NAME, cookieToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: Math.max(60, Math.floor((expiresAtMs - now) / 1000)),
      path: "/",
    });

    return response;
  } catch (error: any) {
    console.error("[POST /api/evaluator/auth] Error:", error);
    return NextResponse.json(
      { error: "Failed to authenticate temporary evaluator" },
      { status: 500 },
    );
  }
}

export async function GET(req: Request) {
  try {
    const url = new URL(req.url);
    const codeParam = url.searchParams.get("code")?.trim().toUpperCase() || "";
    const ip = getClientIp(req);
    if (codeParam && evalAuthLimiter.checkOnly(ip)) {
      return NextResponse.json(
        { authenticated: false, error: "Too many passcode attempts. Please wait 15 minutes." },
        { status: 429 },
      );
    }

    await db();
    const sessionCookie = verifyEvaluatorSessionCookie(req.headers.get("cookie"));

    if (sessionCookie) {
      const evaluator = await Evaluator.findOne({
        _id: sessionCookie.id,
        accessCode: sessionCookie.code,
      }).lean();

      if (
        evaluator &&
        evaluator.status === "active" &&
        new Date(evaluator.expiresAt).getTime() >= Date.now()
      ) {
        const hasEmail = Boolean(evaluator.email && evaluator.email.trim().length > 0);
        if (!hasEmail || (sessionCookie.emailVerified && evaluator.emailVerified)) {
          const event = await Event.findById(evaluator.eventId)
            .select("title slug eventType mode venue startDate endDate evaluationConfig")
            .lean();

          if (event) {
            return NextResponse.json({
              authenticated: true,
              evaluator: {
                id: String(evaluator._id),
                name: evaluator.name,
                email: evaluator.email || "",
                emailVerified: Boolean(evaluator.emailVerified),
                role: evaluator.role,
                accessCode: evaluator.accessCode,
                organization: evaluator.organization,
                assignedTrack: evaluator.assignedTrack,
                expiresAt: evaluator.expiresAt,
              },
              event: buildEventPayload(event),
            });
          }
        }
      }
    }

    // Never auto-authenticate from URL ?code= when email verification is configured
    if (codeParam) {
      const evaluator = await Evaluator.findOne({ accessCode: codeParam }).lean();
      if (!evaluator || evaluator.status !== "active") {
        evalAuthLimiter.recordFailure(ip);
        return NextResponse.json({ authenticated: false }, { status: 200 });
      }
      if (new Date(evaluator.expiresAt).getTime() < Date.now()) {
        return NextResponse.json({ authenticated: false, reason: "expired" }, { status: 200 });
      }
      const hasEmail = Boolean(evaluator.email && evaluator.email.trim().length > 0);
      return NextResponse.json({
        authenticated: false,
        pendingCode: codeParam,
        requiresOtp: hasEmail,
        emailMasked: hasEmail ? maskEmail(evaluator.email) : undefined,
      });
    }

    return NextResponse.json({ authenticated: false }, { status: 200 });
  } catch (error: any) {
    console.error("[GET /api/evaluator/auth] Error:", error);
    return NextResponse.json({ authenticated: false }, { status: 500 });
  }
}

export async function DELETE() {
  const response = NextResponse.json({ success: true, message: "Logged out" });
  response.cookies.delete(EVAL_COOKIE_NAME);
  response.cookies.delete("gfz_eval_token");
  return response;
}
