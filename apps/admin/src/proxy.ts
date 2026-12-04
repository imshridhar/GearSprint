import { withAuth } from "next-auth/middleware";
import type { NextFetchEvent, NextRequest } from "next/server";

if (!process.env.NEXTAUTH_URL && process.env.VERCEL_URL) {
  process.env.NEXTAUTH_URL = `https://${process.env.VERCEL_URL}`;
}
if (!process.env.AUTH_TRUST_HOST) {
  process.env.AUTH_TRUST_HOST = "true";
}

// Protected admin pages require a valid session before rendering.
// /evaluate uses its own temporary judge passcode flow, and API routes check sessions cleanly.
const authProxy = withAuth({
  pages: {
    signIn: "/login",
    error: "/login",
  },
  secret: process.env.NEXTAUTH_SECRET,
});

export function proxy(request: NextRequest, event: NextFetchEvent) {
  return authProxy(request as Parameters<typeof authProxy>[0], event);
}

export const config = {
  matcher: ["/events/:path*", "/co-host/:path*", "/admins/:path*", "/activity/:path*"],
};
