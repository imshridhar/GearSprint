import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import {
  Evaluator,
  EventRegistration,
  EvaluationSubmission,
  Event,
} from "@gearsprint/shared/models";
import { DEFAULT_EVALUATION_CRITERIA } from "@gearsprint/shared/constants";
import { createSlidingRateLimiter, getClientIp } from "@/lib/rate-limit";
import { verifyEvaluatorSessionCookie } from "@/lib/evaluator-session";

const evalTeamsLimiter = createSlidingRateLimiter(20, 15 * 60 * 1000);

async function getAuthenticatedEvaluator(req: Request) {
  const sessionCookie = verifyEvaluatorSessionCookie(req.headers.get("cookie"));
  if (sessionCookie) {
    const evaluator = await Evaluator.findOne({
      _id: sessionCookie.id,
      accessCode: sessionCookie.code,
    }).lean();
    if (!evaluator || evaluator.status !== "active") return null;
    if (new Date(evaluator.expiresAt).getTime() < Date.now()) return null;
    const hasEmail = Boolean(evaluator.email && evaluator.email.trim().length > 0);
    if (hasEmail && (!sessionCookie.emailVerified || !evaluator.emailVerified)) {
      return null;
    }
    return evaluator;
  }

  // Legacy fallback only for old evaluators without email verification configured
  const url = new URL(req.url);
  const codeParam = url.searchParams.get("code");
  const headerCode = req.headers.get("x-evaluator-code");
  const accessCode = (headerCode || codeParam || "").trim().toUpperCase();
  if (!accessCode) return null;

  const evaluator = await Evaluator.findOne({ accessCode }).lean();
  if (!evaluator || evaluator.status !== "active") return null;
  if (new Date(evaluator.expiresAt).getTime() < Date.now()) return null;
  if (evaluator.email && evaluator.email.trim().length > 0) return null;

  return evaluator;
}

export async function GET(req: Request) {
  try {
    const ip = getClientIp(req);
    if (evalTeamsLimiter.checkOnly(ip)) {
      return NextResponse.json(
        { error: "Too many failed attempts. Please wait 15 minutes." },
        { status: 429 },
      );
    }

    await db();
    const evaluator = await getAuthenticatedEvaluator(req);

    if (!evaluator) {
      evalTeamsLimiter.recordFailure(ip);
      return NextResponse.json(
        { error: "Unauthorized: Invalid or expired evaluator passcode" },
        { status: 401 },
      );
    }

    const url = new URL(req.url);
    const search = (url.searchParams.get("search") || "").trim().toLowerCase();
    const filterStatus = url.searchParams.get("status") || "all"; // all, pending, evaluated
    const trackFilter = url.searchParams.get("track") || "all";

    // Build registrations query
    const regQuery: any = {
      eventId: evaluator.eventId,
      status: { $in: ["confirmed", "attended"] },
    };

    // If evaluator has assigned track, enforce it
    if (evaluator.assignedTrack && evaluator.assignedTrack.trim()) {
      regQuery.trackPreference = evaluator.assignedTrack.trim();
    } else if (trackFilter !== "all") {
      regQuery.trackPreference = trackFilter;
    }

    const [event, registrations, submissions] = await Promise.all([
      Event.findById(evaluator.eventId)
        .select("title evaluationConfig")
        .maxTimeMS(5000)
        .lean(),
      EventRegistration.find(regQuery)
        .select(
          "referenceId fullName teamName isTeam teamSize teammates projectTitle problemStatement projectIdea trackPreference githubUrl portfolioUrl checkInAt",
        )
        .sort({ createdAt: 1 })
        .maxTimeMS(5000)
        .lean(),
      EvaluationSubmission.find({
        eventId: evaluator.eventId,
        evaluatorId: evaluator._id,
      })
        .maxTimeMS(5000)
        .lean(),
    ]);

    const evaluationConfig = (event as any)?.evaluationConfig || {
      criteria: DEFAULT_EVALUATION_CRITERIA,
    };
    const criteria = evaluationConfig.criteria || DEFAULT_EVALUATION_CRITERIA;

    const submissionMap = new Map<string, any>();
    for (const sub of submissions) {
      submissionMap.set(String(sub.registrationId), sub);
    }

    // Map each team with evaluation state
    const allTeams = registrations.map((reg: any) => {
      const regIdStr = String(reg._id);
      const existingSub = submissionMap.get(regIdStr);
      const isEvaluated = Boolean(existingSub && existingSub.status === "submitted");

      // Extract presentation / demo links if available
      const githubUrl = reg.githubUrl || "";
      const portfolioUrl = reg.portfolioUrl || "";

      // Format team name
      const teamDisplayName = reg.isTeam && reg.teamName ? reg.teamName : reg.fullName;

      return {
        id: regIdStr,
        referenceId: reg.referenceId,
        teamName: teamDisplayName,
        leaderName: reg.fullName,
        isTeam: reg.isTeam,
        teamSize: reg.teamSize || 1,
        teammates: (reg.teammates || []).map((t: any) => ({
          name: t.name,
          role: t.role || "Member",
          github: t.github || "",
        })),
        projectTitle: reg.projectTitle || "Project in development",
        problemStatement: reg.problemStatement || "",
        projectIdea: reg.projectIdea || "",
        trackPreference: reg.trackPreference || "General Track",
        githubUrl,
        portfolioUrl,
        isCheckedIn: Boolean(reg.checkInAt),
        isEvaluated,
        submission: existingSub
          ? {
              submissionId: String(existingSub._id),
              totalScore: existingSub.totalScore,
              maxPossibleScore: existingSub.maxPossibleScore,
              percentage: existingSub.percentage,
              scores: existingSub.scores || [],
              generalFeedback: existingSub.generalFeedback || "",
              recommendForPrize: existingSub.recommendForPrize || false,
              status: existingSub.status,
              submittedAt: existingSub.submittedAt,
            }
          : null,
      };
    });

    // Apply client filter (Search text)
    let filtered = allTeams;
    if (search) {
      filtered = filtered.filter((t) => {
        return (
          t.teamName.toLowerCase().includes(search) ||
          t.leaderName.toLowerCase().includes(search) ||
          t.projectTitle.toLowerCase().includes(search) ||
          t.referenceId.toLowerCase().includes(search) ||
          t.problemStatement.toLowerCase().includes(search) ||
          t.teammates.some((tm: { name?: string }) => (tm.name || "").toLowerCase().includes(search))
        );
      });
    }

    // Apply status filter
    if (filterStatus === "pending") {
      filtered = filtered.filter((t) => !t.isEvaluated);
    } else if (filterStatus === "evaluated") {
      filtered = filtered.filter((t) => t.isEvaluated);
    }

    const totalCount = allTeams.length;
    const evaluatedCount = allTeams.filter((t) => t.isEvaluated).length;
    const pendingCount = totalCount - evaluatedCount;

    return NextResponse.json({
      teams: filtered,
      criteria,
      stats: {
        total: totalCount,
        evaluated: evaluatedCount,
        pending: pendingCount,
        progressPercentage: totalCount > 0 ? Math.round((evaluatedCount / totalCount) * 100) : 0,
      },
    });
  } catch (error: any) {
    console.error("[GET /api/evaluator/teams] Error:", error);
    return NextResponse.json(
      { error: "Failed to load evaluation teams" },
      { status: 500 },
    );
  }
}
