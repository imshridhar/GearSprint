import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { canWrite } from "@/lib/permissions";
import { db } from "@/lib/db";
import { notifyAdmins } from "@gearsprint/shared/models";

/**
 * POST /api/push/test
 * Dispatches an instant test push notification to all registered admin devices.
 */
export async function POST() {
  try {
    const session = await getServerSession(authOptions);
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    if (!canWrite(session)) {
      return NextResponse.json({ error: "Forbidden: Write permission required." }, { status: 403 });
    }

    await db();

    const brandName = process.env.NEXT_PUBLIC_BRAND_NAME || "GearSprint";
    await notifyAdmins({
      title: `${brandName} Push Active`,
      body: "Real-time alerts are configured and delivering successfully.",
      url: "/events",
    });

    return NextResponse.json({ success: true, message: "Test push sent" });
  } catch (error: any) {
    console.error("[POST /api/push/test] Error:", error);
    return NextResponse.json(
      { error: "Failed to dispatch test notification" },
      { status: 500 },
    );
  }
}
