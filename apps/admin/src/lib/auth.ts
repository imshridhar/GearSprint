import crypto from "node:crypto";
import { type NextAuthOptions } from "next-auth";
import CredentialsProvider from "next-auth/providers/credentials";
import bcrypt from "bcryptjs";
import { Admin, logActivity } from "@gearsprint/shared/models";
import { db } from "./db";

// Auto-detect deployment URL and trust host on Vercel
if (!process.env.NEXTAUTH_URL && process.env.VERCEL_URL) {
  process.env.NEXTAUTH_URL = `https://${process.env.VERCEL_URL}`;
}
if (!process.env.AUTH_TRUST_HOST) {
  process.env.AUTH_TRUST_HOST = "true";
}

// ---------------------------------------------------------------------------
// Login brute-force guard (in-memory, per running instance).
// For multi-instance/serverless deployments, replace with a shared store
// such as Redis/Upstash. This still raises the cost of credential stuffing
// against a single instance.
// ---------------------------------------------------------------------------

const MAX_LOGIN_ATTEMPTS = 5;
const ATTEMPT_WINDOW_MS = 10 * 60 * 1000;
const LOCKOUT_MS = 15 * 60 * 1000;
const MAX_MAP_ENTRIES = 2500;

type AttemptRecord = {
  count: number;
  windowStart: number;
  lockedUntil?: number;
};

const loginAttempts = new Map<string, AttemptRecord>();

function pruneStaleAttempts(): void {
  const now = Date.now();
  for (const [key, record] of loginAttempts.entries()) {
    if (record.lockedUntil && now >= record.lockedUntil) {
      loginAttempts.delete(key);
    } else if (now - record.windowStart > ATTEMPT_WINDOW_MS) {
      loginAttempts.delete(key);
    }
  }
}

function isLockedOut(key: string): boolean {
  const record = loginAttempts.get(key);
  if (!record) return false;
  if (record.lockedUntil && Date.now() < record.lockedUntil) return true;
  if (record.lockedUntil && Date.now() >= record.lockedUntil) {
    loginAttempts.delete(key);
    return false;
  }
  return false;
}

function recordFailedLogin(key: string): void {
  const now = Date.now();
  if (loginAttempts.size >= MAX_MAP_ENTRIES) {
    pruneStaleAttempts();
    if (loginAttempts.size >= MAX_MAP_ENTRIES) {
      // Clear oldest entry if still at max capacity
      const firstKey = loginAttempts.keys().next().value;
      if (firstKey) loginAttempts.delete(firstKey);
    }
  }
  const record = loginAttempts.get(key);
  if (!record || now - record.windowStart > ATTEMPT_WINDOW_MS) {
    loginAttempts.set(key, { count: 1, windowStart: now });
    return;
  }
  record.count += 1;
  if (record.count >= MAX_LOGIN_ATTEMPTS) {
    record.lockedUntil = now + LOCKOUT_MS;
  }
}

function clearLoginAttempts(key: string): void {
  loginAttempts.delete(key);
}

export const authOptions: NextAuthOptions = {
  providers: [
    CredentialsProvider({
      name: process.env.NEXT_PUBLIC_BRAND_NAME || "GearSprint Admin",
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
        otp: { label: "OTP", type: "text" },
      },
      async authorize(credentials) {
        if (!credentials?.email || !credentials?.password) return null;

        const email = credentials.email.toLowerCase().trim();
        const loginKey = email;

        // Fail closed under brute force without revealing lockout state.
        if (isLockedOut(loginKey)) return null;

        await db();

        const admin = (await Admin.collection.findOne({ email })) as any;
        if (!admin || !admin.passwordHash) {
          recordFailedLogin(loginKey);
          return null;
        }

        if (admin.status === "inactive") {
          return null;
        }

        // Enforce DB-backed persistent lockout (serverless/multi-instance safe)
        if (admin.lockoutUntil && new Date(admin.lockoutUntil).getTime() > Date.now()) {
          return null;
        }

        const validPassword = await bcrypt.compare(
          credentials.password.trim(),
          admin.passwordHash,
        );
        if (!validPassword) {
          // Atomically increment failed attempts to avoid race conditions
          const updateRes = (await Admin.collection.findOneAndUpdate(
            { _id: admin._id },
            { $inc: { failedPasswordAttempts: 1 } },
            { returnDocument: "after" },
          )) as any;
          const currentAttempts = updateRes?.failedPasswordAttempts ?? ((admin.failedPasswordAttempts || 0) + 1);
          if (currentAttempts >= 3) {
            await Admin.collection.updateOne(
              { _id: admin._id },
              {
                $set: {
                  lockoutUntil: new Date(Date.now() + 15 * 60 * 1000),
                },
              },
            );
          }
          recordFailedLogin(loginKey);
          return null;
        }

        // Validate Mail OTP
        const submittedOtp = credentials.otp?.trim();
        if (!submittedOtp) {
          return null;
        }

        if (!admin.loginOtp?.code || !admin.loginOtp?.expiresAt) {
          return null;
        }

        const now = Date.now();
        const expiresAt = new Date(admin.loginOtp.expiresAt).getTime();
        if (now > expiresAt) {
          return null;
        }

        const expectedOtp = String(admin.loginOtp.code);
        const otpMatch =
          expectedOtp.length === submittedOtp.length &&
          crypto.timingSafeEqual(Buffer.from(expectedOtp), Buffer.from(submittedOtp));

        if (!otpMatch) {
          // Atomically increment OTP attempts to prevent race condition
          const otpRes = (await Admin.collection.findOneAndUpdate(
            { _id: admin._id },
            { $inc: { "loginOtp.attempts": 1 } },
            { returnDocument: "after" },
          )) as any;
          const currentOtpAttempts = otpRes?.loginOtp?.attempts ?? 3;
          if (currentOtpAttempts >= 3) {
            await Admin.collection.updateOne({ _id: admin._id }, { $unset: { loginOtp: 1 } });
          }
          return null;
        }

        // Valid OTP: clear OTP, clear failed attempts & lockout, record login timestamp
        await Admin.collection.updateOne(
          { _id: admin._id },
          {
            $unset: { loginOtp: 1, lockoutUntil: 1 },
            $set: { lastLoginAt: new Date(), failedPasswordAttempts: 0 },
          },
        );

        clearLoginAttempts(loginKey);

        await logActivity({
          action: "admin_login_success",
          actor: admin.email,
          entityType: "auth",
          entityId: String(admin._id),
          description: `Admin ${admin.name || "User"} (${admin.email}) logged in successfully`,
          details: { role: admin.role, permission: admin.permission },
        });

        return {
          id: String(admin._id),
          name: admin.name || "GearSprint Admin",
          email: admin.email,
          role: admin.role || "admin",
          permission: admin.permission || "write",
        };
      },
    }),
  ],
  session: { strategy: "jwt", maxAge: 60 * 60 * 24 }, // 24 hours
  pages: {
    signIn: "/login",
    error: "/login",
  },
  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        token.id = user.id;
        token.role = (user as { role?: string }).role ?? "admin";
        token.permission = (user as { permission?: string }).permission ?? "write";
      }
      return token;
    },
    async session({ session, token }) {
      if (session.user) {
        (session.user as { id?: string }).id = token.id as string;
        (session.user as { role?: string }).role = token.role as string;
        (session.user as { permission?: string }).permission = token.permission as string;
      }
      return session;
    },
  },
  secret: process.env.NEXTAUTH_SECRET,
};
