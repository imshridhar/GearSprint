import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { db } from "@/lib/db";
import { PushSubscription } from "@gearsprint/shared/models";

/**
 * POST /api/push/subscribe
 * Body: { endpoint: string, keys: { p256dh: string, auth: string } }
 * Stores the Web Push subscription in MongoDB.
 */
export async function POST(req: Request) {
  try {
    const session = await getServerSession(authOptions);
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    await db();

    const body = await req.json();
    const { endpoint, keys } = body || {};

    if (!endpoint || !keys?.p256dh || !keys?.auth) {
      return NextResponse.json(
        { error: "Invalid push subscription object" },
        { status: 400 },
      );
    }

    const adminId = session?.user ? (session.user as any).id : undefined;

    await PushSubscription.updateOne(
      { endpoint },
      {
        $set: {
          endpoint,
          keys: {
            p256dh: keys.p256dh,
            auth: keys.auth,
          },
          adminId,
          userAgent: req.headers.get("user-agent") || "",
          createdAt: new Date(),
        },
      },
      { upsert: true },
    );

    return NextResponse.json({ success: true, subscribed: true });
  } catch (error: any) {
    console.error("[POST /api/push/subscribe] Error:", error);
    return NextResponse.json(
      { error: "Failed to save push subscription" },
      { status: 500 },
    );
  }
}
