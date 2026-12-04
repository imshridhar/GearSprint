import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { db } from "@/lib/db";
import { CoHostInquiry } from "@gearsprint/shared/models";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  try {
    const session = await getServerSession(authOptions);
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    await db();

    const { searchParams } = new URL(req.url);
    const status = searchParams.get("status");
    const partnershipType = searchParams.get("partnershipType");
    const search = searchParams.get("search");
    const page = Math.max(1, parseInt(searchParams.get("page") || "1", 10));
    const limit = Math.min(Math.max(1, parseInt(searchParams.get("limit") || "30", 10)), 100);
    const skip = (page - 1) * limit;

    const query: Record<string, unknown> = {};

    if (status && status !== "all") {
      query.status = status;
    }

    if (partnershipType && partnershipType !== "all") {
      query.partnershipType = partnershipType;
    }

    if (search && search.trim()) {
      const escaped = search.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const regex = { $regex: escaped, $options: "i" };
      query.$or = [
        { referenceId: regex },
        { name: regex },
        { email: regex },
        { organization: regex },
        { eventTitle: regex },
        { city: regex },
      ];
    }

    const [total, inquiries, totalAll, groupCounts] = await Promise.all([
      CoHostInquiry.countDocuments(query).maxTimeMS(5000),
      CoHostInquiry.find(query)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .maxTimeMS(5000)
        .lean(),
      CoHostInquiry.countDocuments({}).maxTimeMS(5000),
      CoHostInquiry.aggregate([
        {
          $group: {
            _id: "$status",
            count: { $sum: 1 },
          },
        },
      ]).option({ maxTimeMS: 5000 }),
    ]);

    const statusCounts: Record<string, number> = {
      all: totalAll,
      new: 0,
      reviewing: 0,
      contacted: 0,
      approved: 0,
      archived: 0,
    };

    for (const item of groupCounts as { _id: string; count: number }[]) {
      if (item._id) {
        statusCounts[item._id] = item.count;
      }
    }

    return NextResponse.json({
      inquiries,
      total,
      page,
      limit,
      totalPages: Math.max(1, Math.ceil(total / limit)),
      statusCounts,
    });
  } catch (error) {
    console.error("[GET /api/co-host] Error:", error);
    return NextResponse.json(
      { error: "Failed to load co-host inquiries" },
      { status: 500 },
    );
  }
}
