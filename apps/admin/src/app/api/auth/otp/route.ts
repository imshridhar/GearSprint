import { NextResponse } from "next/server";
import crypto from "node:crypto";
import bcrypt from "bcryptjs";
import { Admin, logActivity } from "@gearsprint/shared/models";
import { db } from "@/lib/db";
import { sendOtpEmail } from "@/lib/mail";

function maskEmail(email: string): string {
  const [user, domain] = email.split("@");
  if (!user || !domain) return email;
  if (user.length <= 2) return `${user[0]}*@${domain}`;
  return `${user.slice(0, 2)}${"*".repeat(user.length - 2)}@${domain}`;
}

const otpRateLimits = new Map<string, { count: number; resetTime: number }>();

function checkOtpRateLimit(key: string): boolean {
  const now = Date.now();
  if (otpRateLimits.size > 2000) {
    for (const [k, v] of otpRateLimits.entries()) {
      if (now > v.resetTime) otpRateLimits.delete(k);
    }
  }
  const entry = otpRateLimits.get(key);
  if (!entry || now > entry.resetTime) {
    otpRateLimits.set(key, { count: 1, resetTime: now + 10 * 60 * 1000 });
    return true;
  }
  if (entry.count >= 5) {
    return false;
  }
  entry.count += 1;
  return true;
}

export async function POST(req: Request) {
  try {
    const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
    if (!checkOtpRateLimit(ip)) {
      return NextResponse.json(
        { error: "Too many security code requests. Please wait 10 minutes." },
        { status: 429 },
      );
    }

    const body = await req.json();
    const { email, password } = body;

    if (!email || !password) {
      return NextResponse.json(
        { error: "Email and password are required." },
        { status: 400 },
      );
    }

    const cleanEmail = email.toLowerCase().trim();

    if (!checkOtpRateLimit(cleanEmail)) {
      return NextResponse.json(
        { error: "Too many requests for this account. Please wait 10 minutes." },
        { status: 429 },
      );
    }

    await db();

    const admin = await Admin.findOne({ email: cleanEmail });
    if (!admin || !admin.passwordHash) {
      // Avoid user enumeration: generic error
      return NextResponse.json(
        { error: "Invalid email or password." },
        { status: 401 },
      );
    }

    if (admin.status === "inactive") {
      return NextResponse.json(
        { error: "This admin account is suspended. Contact a Super Administrator." },
        { status: 403 },
      );
    }

    const now = new Date();

    // Check if account is temporarily locked
    if (admin.lockoutUntil && new Date(admin.lockoutUntil) > now) {
      const remainingMinutes = Math.max(
        1,
        Math.ceil((new Date(admin.lockoutUntil).getTime() - now.getTime()) / 60000),
      );
      return NextResponse.json(
        {
          error: `Account temporarily locked due to 3 failed password attempts. Please try again in ${remainingMinutes} minute${remainingMinutes === 1 ? "" : "s"} or contact your Super Administrator.`,
          locked: true,
          remainingMinutes,
        },
        { status: 429 },
      );
    }

    const validPassword = await bcrypt.compare(password.trim(), admin.passwordHash);
    if (!validPassword) {
      // Atomically increment attempt count
      const updateRes = (await Admin.collection.findOneAndUpdate(
        { _id: admin._id },
        { $inc: { failedPasswordAttempts: 1 } },
        { returnDocument: "after" },
      )) as any;
      const newAttempts = updateRes?.failedPasswordAttempts ?? 1;

      if (newAttempts >= 3) {
        const lockoutPeriodMs = 15 * 60 * 1000; // 15 minutes lockout
        const lockoutUntil = new Date(Date.now() + lockoutPeriodMs);

        await Admin.collection.updateOne(
          { _id: admin._id },
          {
            $set: {
              lockoutUntil,
            },
          },
        );

        await logActivity({
          action: "admin_locked_out",
          actor: cleanEmail,
          entityType: "auth",
          entityId: String(admin._id),
          description: `Account for ${cleanEmail} locked for 15 minutes due to 3 failed password attempts`,
          details: { failedAttempts: newAttempts, lockoutUntil },
        });

        return NextResponse.json(
          {
            error: "Too many failed attempts. Account is locked for 15 minutes due to 3 incorrect password entries.",
            locked: true,
            remainingAttempts: 0,
            remainingMinutes: 15,
          },
          { status: 429 },
        );
      } else {
        const remainingAttempts = Math.max(0, 3 - newAttempts);

        return NextResponse.json(
          {
            error: `Invalid email or password. ${remainingAttempts} attempt${remainingAttempts === 1 ? "" : "s"} remaining before temporary lockout.`,
            remainingAttempts,
          },
          { status: 401 },
        );
      }
    }

    // Generate 6-digit numeric OTP
    const otp = crypto.randomInt(100000, 1000000).toString();
    const expiresAt = new Date(Date.now() + 5 * 60 * 1000); // 5 minutes

    await Admin.collection.updateOne(
      { _id: admin._id },
      {
        $set: {
          loginOtp: {
            code: otp,
            expiresAt,
            attempts: 0,
          },
          failedPasswordAttempts: 0,
        },
        $unset: {
          lockoutUntil: 1,
        },
      },
    );

    // Send email (and logs to console)
    await sendOtpEmail({
      toEmail: admin.email,
      name: admin.name || "Admin",
      otp,
    });

    setImmediate(() => {
      logActivity({
        action: "admin_otp_dispatched",
        actor: cleanEmail,
        entityType: "auth",
        entityId: String(admin._id),
        description: `Security 2FA code sent to ${maskEmail(cleanEmail)}`,
      }).catch(() => {});
    });

    return NextResponse.json({
      success: true,
      maskedEmail: maskEmail(admin.email),
      expiresAt: expiresAt.toISOString(),
    });
  } catch (error: any) {
    console.error("[POST /api/auth/otp] Error:", error);
    return NextResponse.json(
      { error: "Failed to generate security code. Please try again." },
      { status: 500 },
    );
  }
}
