import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import {
  Evaluator,
  EventRegistration,
  EvaluationSubmission,
  Event,
  logActivity,
} from "@gearsprint/shared/models";
import { DEFAULT_EVALUATION_CRITERIA } from "@gearsprint/shared/constants";
import { createSlidingRateLimiter, getClientIp } from "@/lib/rate-limit";
import { verifyEvaluatorSessionCookie } from "@/lib/evaluator-session";

const evalSubmitLimiter = createSlidingRateLimiter(20, 15 * 60 * 1000);

export async function POST(req: Request) {
  try {
    const ip = getClientIp(req);
    if (evalSubmitLimiter.checkOnly(ip)) {
      return NextResponse.json(
        { error: "Too many failed attempts. Please wait 15 minutes." },
        { status: 429 },
      );
    }

    await db();
    const body = await req.json();

    const sessionCookie = verifyEvaluatorSessionCookie(req.headers.get("cookie"));
    let evaluator = null;

    if (sessionCookie) {
      evaluator = await Evaluator.findOne({
        _id: sessionCookie.id,
        accessCode: sessionCookie.code,
      });
      if (evaluator?.email && (!sessionCookie.emailVerified || !evaluator.emailVerified)) {
        return NextResponse.json(
          { error: "Email OTP verification is required before submitting scores." },
          { status: 401 },
        );
      }
    } else {
      const headerCode = req.headers.get("x-evaluator-code");
      const accessCode = (body.accessCode || headerCode || "").trim().toUpperCase();
      if (!accessCode) {
        evalSubmitLimiter.recordFailure(ip);
        return NextResponse.json(
          { error: "Unauthorized: Missing temporary evaluator passcode" },
          { status: 401 },
        );
      }
      evaluator = await Evaluator.findOne({ accessCode });
      if (evaluator?.email) {
        evalSubmitLimiter.recordFailure(ip);
        return NextResponse.json(
          { error: "Email OTP verification is required before submitting scores." },
          { status: 401 },
        );
      }
    }

    if (!evaluator || evaluator.status !== "active") {
      evalSubmitLimiter.recordFailure(ip);
      return NextResponse.json(
        { error: "Unauthorized: Invalid or revoked evaluator passcode" },
        { status: 401 },
      );
    }

    if (new Date(evaluator.expiresAt).getTime() < Date.now()) {
      return NextResponse.json(
        { error: "Your evaluation session has expired. Please contact the administrator." },
        { status: 403 },
      );
    }

    const { registrationId, scores, generalFeedback = "", recommendForPrize = false } = body;

    if (!registrationId) {
      return NextResponse.json(
        { error: "Registration ID is required" },
        { status: 400 },
      );
    }

    if (!Array.isArray(scores) || scores.length === 0) {
      return NextResponse.json(
        { error: "Scores for evaluation criteria are required" },
        { status: 400 },
      );
    }

    // Verify registration belongs to evaluator's event and fetch criteria in parallel
    const [registration, event] = await Promise.all([
      EventRegistration.findOne({
        _id: registrationId,
        eventId: evaluator.eventId,
      })
        .select("_id fullName teamName isTeam referenceId projectTitle")
        .maxTimeMS(4000)
        .lean(),
      Event.findById(evaluator.eventId)
        .select("title evaluationConfig")
        .maxTimeMS(4000)
        .lean(),
    ]);

    if (!registration) {
      return NextResponse.json(
        { error: "Participant or Team not found in this event" },
        { status: 404 },
      );
    }

    const eventConfig = (event as any)?.evaluationConfig || { criteria: DEFAULT_EVALUATION_CRITERIA };
    const definedCriteria: any[] = eventConfig.criteria || DEFAULT_EVALUATION_CRITERIA;
    const criteriaMap = new Map<string, any>();
    for (const c of definedCriteria) {
      criteriaMap.set(c.id, c);
    }

    // Sanitize and validate each score
    let totalScore = 0;
    let maxPossibleScore = 0;
    const sanitizedScores: any[] = [];

    for (const s of scores) {
      const criterionDef = criteriaMap.get(s.criterionId);
      const maxMarks = criterionDef ? criterionDef.maxMarks : Number(s.maxMarks) || 20;
      const criterionName = criterionDef ? criterionDef.name : String(s.criterionName || "Criterion");

      let rawScore = Number(s.score);
      if (isNaN(rawScore) || rawScore < 0) rawScore = 0;
      if (rawScore > maxMarks) rawScore = maxMarks; // Clamp to max marks

      totalScore += rawScore;
      maxPossibleScore += maxMarks;

      sanitizedScores.push({
        criterionId: s.criterionId,
        criterionName,
        maxMarks,
        score: rawScore,
        feedback: String(s.feedback || "").trim(),
      });
    }

    if (maxPossibleScore === 0) maxPossibleScore = 100;
    const percentage = Number(((totalScore / maxPossibleScore) * 100).toFixed(1));

    const teamDisplayName = registration.isTeam && registration.teamName
      ? registration.teamName
      : registration.fullName;

    // Upsert evaluation submission (one per team per evaluator)
    const submission = await EvaluationSubmission.findOneAndUpdate(
      {
        eventId: evaluator.eventId,
        evaluatorId: evaluator._id,
        registrationId: registration._id,
      },
      {
        $set: {
          evaluatorCode: evaluator.accessCode,
          evaluatorName: evaluator.name,
          teamName: teamDisplayName,
          candidateName: registration.fullName,
          referenceId: registration.referenceId,
          projectTitle: registration.projectTitle || "",
          scores: sanitizedScores,
          totalScore,
          maxPossibleScore,
          percentage,
          generalFeedback: String(generalFeedback).trim(),
          recommendForPrize: Boolean(recommendForPrize),
          status: "submitted",
          submittedAt: new Date(),
        },
      },
      { upsert: true, new: true, setDefaultsOnInsert: true },
    );

    // Non-blocking evaluator heartbeat & activity audit log
    setImmediate(() => {
      Promise.allSettled([
        Evaluator.updateOne(
          { _id: evaluator._id },
          { $set: { lastAccessedAt: new Date() } },
        ),
        logActivity({
          action: "evaluation_submitted",
          actor: evaluator.name,
          entityType: "event",
          entityId: String(evaluator.eventId),
          description: `Evaluator "${evaluator.name}" scored team "${teamDisplayName}" (${totalScore}/${maxPossibleScore} pts - ${percentage}%)`,
          details: {
            accessCode: evaluator.accessCode,
            registrationId: String(registration._id),
            totalScore,
            percentage,
            recommendForPrize,
          },
        }),
      ]).catch(() => {});
    });

    return NextResponse.json({
      success: true,
      message: `Marks submitted successfully for ${teamDisplayName}!`,
      submission: {
        submissionId: String(submission._id),
        totalScore,
        maxPossibleScore,
        percentage,
        scores: sanitizedScores,
        generalFeedback,
        recommendForPrize,
        submittedAt: submission.submittedAt,
      },
    });
  } catch (error: any) {
    console.error("[POST /api/evaluator/submit] Error:", error);
    return NextResponse.json(
      { error: "Failed to submit evaluation marks" },
      { status: 500 },
    );
  }
}
