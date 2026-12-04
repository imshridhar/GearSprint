import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { db } from "@/lib/db";
import { ActivityLog } from "@gearsprint/shared/models";

export async function GET(req: Request) {
  try {
    const session = await getServerSession(authOptions);
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    await db();

    const { searchParams } = new URL(req.url);
    const entityType = searchParams.get("entityType");
    const search = searchParams.get("search");
    const page = Math.max(1, parseInt(searchParams.get("page") || "1", 10));
    const limit = Math.min(Math.max(1, parseInt(searchParams.get("limit") || "30", 10)), 100);
    const skip = (page - 1) * limit;

    const query: Record<string, any> = {};

    if (entityType && entityType !== "all") {
      if (entityType === "event") {
        query.$or = [
          { entityType: "event" },
          { action: { $regex: "event|registration|evaluat", $options: "i" } },
        ];
      } else if (entityType === "admin") {
        query.$or = [
          { entityType: "admin" },
          { action: { $regex: "admin", $options: "i" } },
        ];
      } else if (entityType === "auth") {
        query.$or = [
          { entityType: "auth" },
          { action: { $regex: "auth|login|otp|lock", $options: "i" } },
        ];
      } else {
        query.entityType = entityType;
      }
    }

    if (search && search.trim()) {
      const escaped = search.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const searchOr = [
        { action: { $regex: escaped, $options: "i" } },
        { actor: { $regex: escaped, $options: "i" } },
        { description: { $regex: escaped, $options: "i" } },
      ];
      if (query.$or) {
        query.$and = [{ $or: query.$or }, { $or: searchOr }];
        delete query.$or;
      } else {
        query.$or = searchOr;
      }
    }

    const [total, activities, totalAll, groupCounts] = await Promise.all([
      ActivityLog.countDocuments(query).maxTimeMS(5000),
      ActivityLog.find(query)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .maxTimeMS(5000)
        .lean(),
      ActivityLog.countDocuments({}).maxTimeMS(5000),
      ActivityLog.aggregate([
        {
          $group: {
            _id: "$entityType",
            count: { $sum: 1 },
          },
        },
      ]).option({ maxTimeMS: 5000 }),
    ]);

    const countsMap: Record<string, number> = {};
    for (const g of groupCounts) {
      if (g._id) countsMap[g._id] = g.count;
    }

    return NextResponse.json({
      activities: activities || [],
      total,
      page,
      limit,
      hasMore: total > skip + (activities?.length || 0),
      counts: {
        all: totalAll,
        event: countsMap["event"] || 0,
        admin: countsMap["admin"] || 0,
        auth: countsMap["auth"] || 0,
      },
    });
  } catch (error: any) {
    console.error("[GET /api/activity] Error:", error);
    const isAtlasError =
      error?.name === "MongooseServerSelectionError" ||
      error?.message?.includes("whitelist") ||
      error?.message?.includes("timed out");

    const message = isAtlasError
      ? "Could not connect to MongoDB Atlas cluster. Please ensure your current IP address is added in MongoDB Atlas -> Network Access."
      : "Failed to fetch activity logs.";

    return NextResponse.json({ error: message }, { status: 500 });
  }
}
