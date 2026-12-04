import { NextResponse } from "next/server";
import {
  connectDB,
  Event,
  EventRegistration,
  EvaluationSubmission,
} from "@gearsprint/shared/models";

export const dynamic = "force-dynamic";

interface EventDocWithEval {
  title?: string;
  slug?: string;
  evaluationConfig?: {
    enabled?: boolean;
    publishResults?: boolean;
    showDetailedScores?: boolean;
    publicNotice?: string;
    publishedAt?: string;
    criteria?: Array<{ id: string; name: string; maxMarks: number; description?: string }>;
  };
  winners?: Array<{ teamName?: string; badge?: string; rank?: string | number; prizeWon?: string }>;
}

interface ScoreItem {
  criterionId: string;
  score?: number;
}

interface SubDocItem {
  registrationId: unknown;
  totalScore?: number;
  maxPossibleScore?: number;
  scores?: ScoreItem[];
  generalFeedback?: string;
}

interface WinnerItem {
  teamName?: string;
  badge?: string;
  rank?: string | number;
  prizeWon?: string;
}

interface TeammateItem {
  name: string;
  role?: string;
  college?: string;
}

interface RegItem {
  _id: unknown;
  referenceId?: string;
  fullName: string;
  teamName?: string;
  isTeam?: boolean;
  teamSize?: number;
  teammates?: TeammateItem[];
  projectTitle?: string;
  problemStatement?: string;
  trackPreference?: string;
  githubUrl?: string;
}

export async function GET(
  req: Request,
  { params }: { params: Promise<{ slug: string }> },
) {
  try {
    const uri = process.env.MONGODB_URI;
    if (!uri) {
      return NextResponse.json(
        { error: "Database configuration missing" },
        { status: 500 },
      );
    }

    await connectDB(uri);
    const { slug } = await params;
    const cleanSlug = slug.toLowerCase().trim();

    // Find event by slug
    const event = await Event.findOne({
      slug: cleanSlug,
      status: { $ne: "draft" },
      isVisible: { $ne: false },
    })
      .select("title slug isVisible evaluationConfig winners")
      .setOptions({ strictQuery: false })
      .maxTimeMS(4000)
      .lean();
    if (!event || (event as { isVisible?: boolean }).isVisible === false) {
      return NextResponse.json(
        { error: "Event not found" },
        { status: 404 },
      );
    }

    const typedEvent = event as unknown as EventDocWithEval;
    const evaluationConfig = typedEvent.evaluationConfig || {};
    const isPublished = Boolean(evaluationConfig.publishResults);

    // If results are not officially published by admin, return unpublished status
    if (!isPublished) {
      return NextResponse.json({
        published: false,
        eventTitle: event.title,
        eventSlug: event.slug,
        message:
          "Official hackathon evaluation results are currently being compiled by the organizing committee and jury panel. Please check back shortly!",
      });
    }

    const url = new URL(req.url);
    const query = (url.searchParams.get("query") || "").toLowerCase().trim();
    const trackFilter = url.searchParams.get("track") || "all";

    const criteria = evaluationConfig.criteria || [];
    const showDetailedScores = evaluationConfig.showDetailedScores !== false;
    const eventId = String(event._id);

    const [registrations, submissionsRaw] = await Promise.all([
      EventRegistration.find({
        eventId,
        status: { $in: ["confirmed", "attended"] },
      })
        .select(
          "referenceId fullName teamName isTeam teamSize teammates projectTitle problemStatement trackPreference githubUrl portfolioUrl",
        )
        .maxTimeMS(5000)
        .lean(),
      EvaluationSubmission.find({
        eventId,
        status: "submitted",
      })
        .maxTimeMS(5000)
        .lean(),
    ]);
    const submissions = submissionsRaw as unknown as SubDocItem[];

    // Group submissions by registrationId
    const submissionsByReg = new Map<string, SubDocItem[]>();
    for (const sub of submissions) {
      const regIdStr = String(sub.registrationId);
      if (!submissionsByReg.has(regIdStr)) {
        submissionsByReg.set(regIdStr, []);
      }
      submissionsByReg.get(regIdStr)!.push(sub);
    }

    // Build map of official declared winners (if any declared in event.winners)
    const officialWinnersMap = new Map<string, WinnerItem>();
    if (Array.isArray(typedEvent.winners)) {
      for (const w of typedEvent.winners) {
        if (w.teamName) {
          officialWinnersMap.set(w.teamName.toLowerCase().trim(), w);
        }
      }
    }

    // Distinct tracks
    const tracksSet = new Set<string>();

    // Build raw leaderboard
    const rawLeaderboard = (registrations as unknown as RegItem[]).map((reg) => {
      const regIdStr = String(reg._id);
      const regSubs = submissionsByReg.get(regIdStr) || [];
      const evaluatorCount = regSubs.length;

      const teamDisplayName = reg.isTeam && reg.teamName ? reg.teamName : reg.fullName;
      const track = reg.trackPreference || "General";
      if (track) tracksSet.add(track);

      let avgTotalScore = 0;
      let avgPercentage = 0;
      let maxPossibleScore = 0;
      const criteriaAverages: Record<string, { name: string; avgScore: number; maxMarks: number }> = {};
      const juryFeedback: string[] = [];

      if (evaluatorCount > 0) {
        const sumTotal = regSubs.reduce((acc, s) => acc + (s.totalScore || 0), 0);
        avgTotalScore = Number((sumTotal / evaluatorCount).toFixed(2));
        maxPossibleScore = regSubs[0]?.maxPossibleScore || 100;
        avgPercentage = Number(((avgTotalScore / maxPossibleScore) * 100).toFixed(1));

        if (showDetailedScores) {
          for (const crit of criteria) {
            let critSum = 0;
            let critCount = 0;
            for (const s of regSubs) {
              const scoreItem = s.scores?.find((sc) => sc.criterionId === crit.id);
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
        }

        // Anonymized general feedback from jury
        for (const s of regSubs) {
          if (s.generalFeedback && typeof s.generalFeedback === "string" && s.generalFeedback.trim()) {
            juryFeedback.push(s.generalFeedback.trim());
          }
        }
      } else {
        maxPossibleScore = criteria.reduce((acc, c) => acc + (c.maxMarks || 0), 0) || 100;
        if (showDetailedScores) {
          for (const crit of criteria) {
            criteriaAverages[crit.id] = {
              name: crit.name,
              maxMarks: crit.maxMarks,
              avgScore: 0,
            };
          }
        }
      }

      // Check for winner award
      const declaredWinner = officialWinnersMap.get(teamDisplayName.toLowerCase().trim());

      return {
        registrationId: regIdStr,
        referenceId: reg.referenceId,
        teamName: teamDisplayName,
        leaderName: reg.fullName,
        isTeam: Boolean(reg.isTeam),
        teamSize: reg.teamSize || 1,
        teammates: Array.isArray(reg.teammates)
          ? reg.teammates.map((m) => ({
              name: m.name,
              role: m.role || "Member",
              college: m.college || "",
            }))
          : [],
        projectTitle: reg.projectTitle || "Project Submission",
        problemStatement: reg.problemStatement || "",
        trackPreference: track,
        githubUrl: reg.githubUrl || "",
        evaluatorCount,
        avgTotalScore,
        avgPercentage,
        maxPossibleScore,
        criteriaAverages: showDetailedScores ? criteriaAverages : undefined,
        juryFeedback: juryFeedback.slice(0, 5), // top 5 remarks
        winnerBadge: declaredWinner?.badge || declaredWinner?.rank || null,
        prizeWon: declaredWinner?.prizeWon || null,
      };
    });

    // Sort descending by score, then by evaluatorCount
    rawLeaderboard.sort((a, b) => {
      if (b.avgTotalScore !== a.avgTotalScore) {
        return b.avgTotalScore - a.avgTotalScore;
      }
      return b.evaluatorCount - a.evaluatorCount;
    });

    // Assign overall true ranks
    let currentRank = 0;
    const fullRankedLeaderboard = rawLeaderboard.map((item) => {
      if (item.avgTotalScore > 0) {
        currentRank += 1;
        return { ...item, rank: currentRank };
      }
      return { ...item, rank: "-" };
    });

    // Top 3 Podium (teams with positive scores)
    const podium = fullRankedLeaderboard
      .filter((t) => typeof t.rank === "number" && t.rank <= 3)
      .slice(0, 3);

    // Filter results if query or track filter provided
    let filteredResults = fullRankedLeaderboard;

    if (trackFilter !== "all") {
      filteredResults = filteredResults.filter(
        (t) => t.trackPreference.toLowerCase() === trackFilter.toLowerCase(),
      );
    }

    if (query) {
      filteredResults = filteredResults.filter((t) => {
        const teamMatch = t.teamName.toLowerCase().includes(query);
        const leaderMatch = t.leaderName.toLowerCase().includes(query);
        const refMatch = t.referenceId?.toLowerCase().includes(query);
        const projectMatch = t.projectTitle?.toLowerCase().includes(query);
        const teammateMatch = t.teammates.some((m) =>
          m.name.toLowerCase().includes(query),
        );
        return teamMatch || leaderMatch || refMatch || projectMatch || teammateMatch;
      });
    }

    return NextResponse.json(
      {
        published: true,
        publishedAt: evaluationConfig.publishedAt || null,
        eventTitle: event.title,
        eventSlug: event.slug,
        publicNotice: evaluationConfig.publicNotice || "",
        showDetailedScores,
        totalTeams: fullRankedLeaderboard.length,
        evaluatedTeamsCount: fullRankedLeaderboard.filter((t) => t.evaluatorCount > 0).length,
        criteria: showDetailedScores ? criteria : [],
        podium,
        results: filteredResults,
        allTracks: Array.from(tracksSet),
      },
      {
        headers: {
          "Cache-Control": "public, s-maxage=30, stale-while-revalidate=60",
        },
      },
    );
  } catch (error: unknown) {
    console.error("[GET /api/events/:slug/results] Error:", error);
    return NextResponse.json(
      { error: "Failed to fetch event results" },
      { status: 500 },
    );
  }
}
