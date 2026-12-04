import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { canWrite } from "@/lib/permissions";
import { db } from "@/lib/db";
import {
  Event,
  EventRegistration,
  Evaluator,
  EvaluationSubmission,
  logActivity,
} from "@gearsprint/shared/models";
import { DEFAULT_EVALUATION_CRITERIA } from "@gearsprint/shared/constants";
import { triggerWebRevalidation } from "@/lib/revalidate-web";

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

    const event = await Event.findById(id)
      .select("title slug eventType evaluationConfig")
      .maxTimeMS(5000)
      .lean();

    if (!event) {
      return NextResponse.json({ error: "Event not found" }, { status: 404 });
    }

    // Default configuration if not yet initialized
    const rawConfig = (event as any).evaluationConfig || {};
    const evaluationConfig = {
      enabled: rawConfig.enabled ?? false,
      publishResults: rawConfig.publishResults ?? false,
      publishedAt: rawConfig.publishedAt,
      showDetailedScores: rawConfig.showDetailedScores ?? true,
      publicNotice: rawConfig.publicNotice || "",
      title: rawConfig.title || `${event.title} - Hackathon Evaluation`,
      instructions:
        rawConfig.instructions ||
        "Rate teams fairly based on the criteria below. Evaluators can enter scores and notes for each assigned team.",
      criteria: rawConfig.criteria && rawConfig.criteria.length > 0 ? rawConfig.criteria : DEFAULT_EVALUATION_CRITERIA,
      allowNotes: rawConfig.allowNotes ?? true,
      allowPrizeNomination: rawConfig.allowPrizeNomination ?? true,
    };

    return NextResponse.json({
      config: evaluationConfig,
    });
  } catch (error: any) {
    console.error("[GET /api/events/:id/evaluation/config] Error:", error);
    return NextResponse.json(
      { error: "Failed to fetch evaluation configuration" },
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
        { error: "Forbidden: Write permission required to configure evaluation." },
        { status: 403 },
      );
    }

    await db();
    const { id } = await params;

    const event = await Event.findById(id);
    if (!event) {
      return NextResponse.json({ error: "Event not found" }, { status: 404 });
    }

    const body = await req.json();

    // Basic validation on criteria
    if (body.criteria && Array.isArray(body.criteria)) {
      for (const crit of body.criteria) {
        if (!crit.id || !crit.name) {
          return NextResponse.json(
            { error: "Each criterion must have an id and name" },
            { status: 400 },
          );
        }
        if (typeof crit.maxMarks !== "number" || crit.maxMarks <= 0) {
          return NextResponse.json(
            { error: "Max marks for each criterion must be greater than 0" },
            { status: 400 },
          );
        }
      }
    }

    const currentConfig = (event as any).evaluationConfig || {};
    const wasPublished = Boolean(currentConfig.publishResults);
    const isNowPublished = body.publishResults !== undefined ? Boolean(body.publishResults) : wasPublished;

    const updatedConfig = {
      ...currentConfig,
      enabled: body.enabled !== undefined ? Boolean(body.enabled) : currentConfig.enabled ?? false,
      publishResults: isNowPublished,
      publishedAt: isNowPublished
        ? (body.publishedAt ? new Date(body.publishedAt) : (currentConfig.publishedAt || new Date()))
        : (body.publishResults === false ? undefined : currentConfig.publishedAt),
      showDetailedScores:
        body.showDetailedScores !== undefined
          ? Boolean(body.showDetailedScores)
          : (currentConfig.showDetailedScores ?? true),
      publicNotice:
        body.publicNotice !== undefined
          ? String(body.publicNotice).trim()
          : (currentConfig.publicNotice || ""),
      title: body.title ? String(body.title).trim() : currentConfig.title || `${event.title} Evaluation`,
      instructions:
        body.instructions !== undefined
          ? String(body.instructions).trim()
          : currentConfig.instructions || "",
      criteria: body.criteria && Array.isArray(body.criteria) ? body.criteria : currentConfig.criteria || DEFAULT_EVALUATION_CRITERIA,
      allowNotes: body.allowNotes !== undefined ? Boolean(body.allowNotes) : (currentConfig.allowNotes ?? true),
      allowPrizeNomination:
        body.allowPrizeNomination !== undefined
          ? Boolean(body.allowPrizeNomination)
          : (currentConfig.allowPrizeNomination ?? true),
    };

    (event as any).evaluationConfig = updatedConfig;
    await event.save();

    const publishChanged = wasPublished !== isNowPublished;
    if (publishChanged || isNowPublished) {
      triggerWebRevalidation(event.slug);
    }

    setImmediate(() => {
      logActivity({
        action: publishChanged
          ? isNowPublished
            ? "event_evaluation_results_published"
            : "event_evaluation_results_unpublished"
          : "event_evaluation_config_updated",
        actor: (session.user as any)?.email || "admin",
        entityType: "event",
        entityId: id,
        description: publishChanged
          ? isNowPublished
            ? `Official evaluation results published to public website for "${event.title}"`
            : `Official evaluation results hidden/unpublished from public website for "${event.title}"`
          : `Evaluation criteria & configuration updated for event "${event.title}"`,
        details: {
          enabled: updatedConfig.enabled,
          publishResults: updatedConfig.publishResults,
          publishedAt: updatedConfig.publishedAt,
          criteriaCount: updatedConfig.criteria?.length,
          totalMaxMarks: updatedConfig.criteria?.reduce((acc: number, c: any) => acc + (c.maxMarks || 0), 0),
        },
      }).catch(() => {});
    });

    return NextResponse.json({
      success: true,
      config: updatedConfig,
      message: publishChanged
        ? isNowPublished
          ? "Official results published to public website!"
          : "Results have been hidden from public website."
        : "Evaluation settings updated successfully",
    });
  } catch (error: any) {
    console.error("[PATCH /api/events/:id/evaluation/config] Error:", error);
    return NextResponse.json(
      { error: "Failed to update evaluation configuration" },
      { status: 500 },
    );
  }
}
