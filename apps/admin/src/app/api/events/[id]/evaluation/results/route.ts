import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { canWrite } from "@/lib/permissions";
import { db } from "@/lib/db";
import {
  Event,
  EventRegistration,
  EvaluationSubmission,
  logActivity,
} from "@gearsprint/shared/models";
import { triggerWebRevalidation } from "@/lib/revalidate-web";

export async function GET(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const session = await getServerSession(authOptions);
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    await db();
    const { id } = await params;
    const url = new URL(req.url);
    const format = url.searchParams.get("format");
    const trackFilter = url.searchParams.get("track") || "all";

    const regQuery: any = {
      eventId: id,
      status: { $in: ["confirmed", "attended"] },
    };
    if (trackFilter !== "all") {
      regQuery.trackPreference = trackFilter;
    }

    const [event, registrations, submissions] = await Promise.all([
      Event.findById(id)
        .select("title slug evaluationConfig winners")
        .maxTimeMS(5000)
        .lean(),
      EventRegistration.find(regQuery)
        .select(
          "referenceId fullName teamName isTeam teamSize teammates projectTitle problemStatement trackPreference githubUrl portfolioUrl checkInAt",
        )
        .maxTimeMS(5000)
        .lean(),
      EvaluationSubmission.find({ eventId: id }).maxTimeMS(5000).lean(),
    ]);

    if (!event) {
      return NextResponse.json({ error: "Event not found" }, { status: 404 });
    }

    const evaluationConfig = (event as any).evaluationConfig || {};
    const criteria = evaluationConfig.criteria || [];

    // Group submissions by registrationId
    const submissionsByReg = new Map<string, any[]>();
    for (const sub of submissions) {
      const regIdStr = String(sub.registrationId);
      if (!submissionsByReg.has(regIdStr)) {
        submissionsByReg.set(regIdStr, []);
      }
      submissionsByReg.get(regIdStr)!.push(sub);
    }

    // Build leaderboard
    const leaderboard = registrations.map((reg: any) => {
      const regIdStr = String(reg._id);
      const regSubs = submissionsByReg.get(regIdStr) || [];
      const evaluatorCount = regSubs.length;

      let avgTotalScore = 0;
      let avgPercentage = 0;
      let maxPossibleScore = 0;
      const criteriaAverages: Record<string, { name: string; avgScore: number; maxMarks: number }> = {};
      const prizeNominations = regSubs.filter((s) => s.recommendForPrize).length;

      if (evaluatorCount > 0) {
        const sumTotal = regSubs.reduce((acc, s) => acc + (s.totalScore || 0), 0);
        avgTotalScore = Number((sumTotal / evaluatorCount).toFixed(2));
        maxPossibleScore = regSubs[0]?.maxPossibleScore || 100;
        avgPercentage = Number(((avgTotalScore / maxPossibleScore) * 100).toFixed(1));

        // Calculate average per criterion
        for (const crit of criteria) {
          let critSum = 0;
          let critCount = 0;
          for (const s of regSubs) {
            const scoreItem = s.scores?.find((sc: any) => sc.criterionId === crit.id);
            if (scoreItem) {
              critSum += scoreItem.score || 0;
              critCount++;
            }
          }
          criteriaAverages[crit.id] = {
            name: crit.name,
            maxMarks: crit.maxMarks,
            avgScore: critCount > 0 ? Number((critSum / critCount).toFixed(2)) : 0,
          };
        }
      } else {
        maxPossibleScore = criteria.reduce((acc: number, c: any) => acc + (c.maxMarks || 0), 0) || 100;
        for (const crit of criteria) {
          criteriaAverages[crit.id] = {
            name: crit.name,
            maxMarks: crit.maxMarks,
            avgScore: 0,
          };
        }
      }

      const teamDisplayName = reg.isTeam && reg.teamName ? reg.teamName : reg.fullName;

      return {
        registrationId: String(reg._id),
        referenceId: reg.referenceId,
        teamName: teamDisplayName,
        candidateName: reg.fullName,
        isTeam: reg.isTeam,
        teamSize: reg.teamSize || 1,
        teammates: reg.teammates || [],
        projectTitle: reg.projectTitle || "Untitled Project",
        problemStatement: reg.problemStatement || "",
        trackPreference: reg.trackPreference || "General",
        githubUrl: reg.githubUrl || "",
        evaluatorCount,
        avgTotalScore,
        avgPercentage,
        maxPossibleScore,
        criteriaAverages,
        prizeNominations,
        evaluations: regSubs.map((s) => ({
          submissionId: String(s._id),
          evaluatorId: String(s.evaluatorId),
          evaluatorName: s.evaluatorName,
          evaluatorCode: s.evaluatorCode,
          totalScore: s.totalScore,
          percentage: s.percentage,
          scores: s.scores,
          generalFeedback: s.generalFeedback,
          recommendForPrize: s.recommendForPrize,
          submittedAt: s.submittedAt,
        })),
      };
    });

    // Sort descending by avgTotalScore, then by evaluatorCount
    leaderboard.sort((a, b) => {
      if (b.avgTotalScore !== a.avgTotalScore) {
        return b.avgTotalScore - a.avgTotalScore;
      }
      return b.evaluatorCount - a.evaluatorCount;
    });

    // Assign rank
    const rankedLeaderboard = leaderboard.map((item, index) => ({
      rank: item.avgTotalScore > 0 ? index + 1 : "-",
      ...item,
    }));

    // CSV Export Handler
    if (format === "csv") {
      const csvRows: string[] = [];

      // Headers
      const baseHeaders = [
        "Rank",
        "Team Name",
        "Leader Name",
        "Reference ID",
        "Project Title",
        "Track",
        "Evaluators Count",
        "Avg Total Score",
        "Max Score",
        "Score %",
        "Prize Nominations",
      ];

      const critHeaders = criteria.map((c: any) => `${c.name} (Max ${c.maxMarks})`);
      const fullHeaders = [...baseHeaders, ...critHeaders, "Feedback Summaries"];
      csvRows.push(fullHeaders.map((h) => `"${h.replace(/"/g, '""')}"`).join(","));

      // Data rows
      for (const item of rankedLeaderboard) {
        const critValues = criteria.map((c: any) => {
          const avg = item.criteriaAverages[c.id]?.avgScore ?? 0;
          return avg;
        });

        const feedbackSummary = item.evaluations
          .map((e: any) => `${e.evaluatorName}: ${e.generalFeedback || "No remarks"}`)
          .join(" | ");

        const row = [
          item.rank,
          `"${(item.teamName || "").replace(/"/g, '""')}"`,
          `"${(item.candidateName || "").replace(/"/g, '""')}"`,
          item.referenceId,
          `"${(item.projectTitle || "").replace(/"/g, '""')}"`,
          `"${(item.trackPreference || "").replace(/"/g, '""')}"`,
          item.evaluatorCount,
          item.avgTotalScore,
          item.maxPossibleScore,
          `${item.avgPercentage}%`,
          item.prizeNominations,
          ...critValues,
          `"${feedbackSummary.replace(/"/g, '""')}"`,
        ];

        csvRows.push(row.join(","));
      }

      const csvContent = csvRows.join("\n");
      const cleanSlug = event.slug || "event";
      return new Response(csvContent, {
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": `attachment; filename="${cleanSlug}-evaluation-leaderboard.csv"`,
        },
      });
    }

    // Return JSON
    return NextResponse.json({
      leaderboard: rankedLeaderboard,
      criteria,
      eventTitle: event.title,
      totalTeams: registrations.length,
      evaluatedTeamsCount: rankedLeaderboard.filter((t) => t.evaluatorCount > 0).length,
    });
  } catch (error: any) {
    console.error("[GET /api/events/:id/evaluation/results] Error:", error);
    return NextResponse.json(
      { error: "Failed to generate evaluation results" },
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
      return NextResponse.json({ error: "Forbidden: Write permission required" }, { status: 403 });
    }

    await db();
    const { id } = await params;
    const body = await req.json();
    const { topCount = 3 } = body;

    const event = await Event.findById(id);
    if (!event) {
      return NextResponse.json({ error: "Event not found" }, { status: 404 });
    }

    // Get ranked results
    const submissions = await EvaluationSubmission.aggregate([
      { $match: { eventId: event._id } },
      {
        $group: {
          _id: "$registrationId",
          teamName: { $first: "$teamName" },
          projectTitle: { $first: "$projectTitle" },
          avgScore: { $avg: "$totalScore" },
          count: { $sum: 1 },
        },
      },
      { $sort: { avgScore: -1 } },
      { $limit: topCount },
    ]);

    if (!submissions || submissions.length === 0) {
      return NextResponse.json(
        { error: "No evaluated teams found to declare as winners" },
        { status: 400 },
      );
    }

    const rankTitles = [
      "1st Place (Grand Champion)",
      "1st Runner Up (2nd Place)",
      "2nd Runner Up (3rd Place)",
      "Honorable Mention (4th Place)",
      "Honorable Mention (5th Place)",
    ];

    const newWinners = submissions.map((sub, idx) => ({
      rank: rankTitles[idx] || `${idx + 1}th Place Winner`,
      teamName: sub.teamName || `Team ${idx + 1}`,
      projectTitle: sub.projectTitle || "Winning Innovation",
      projectDescription: `Achieved average evaluation score of ${sub.avgScore.toFixed(1)}/100 across ${sub.count} jury evaluations.`,
      prizeWon: idx === 0 ? "Grand Champion Prize" : `${idx + 1}nd Place Prize`,
      badge: idx === 0 ? "Grand Champion" : "Top Finalist",
      images: [],
    }));

    (event as any).winners = newWinners;
    await event.save();

    triggerWebRevalidation(event.slug);

    setImmediate(() => {
      logActivity({
        action: "winners_declared_from_evaluation",
        actor: (session.user as any)?.email || "admin",
        entityType: "event",
        entityId: id,
        description: `Declared top ${newWinners.length} teams as winners from evaluation scores for "${event.title}"`,
        details: { winners: newWinners },
      }).catch(() => {});
    });

    return NextResponse.json({
      success: true,
      winners: newWinners,
      message: `Top ${newWinners.length} evaluated teams published as event winners successfully!`,
    });
  } catch (error: any) {
    console.error("[POST /api/events/:id/evaluation/results] Error:", error);
    return NextResponse.json(
      { error: "Failed to declare winners" },
      { status: 500 },
    );
  }
}
