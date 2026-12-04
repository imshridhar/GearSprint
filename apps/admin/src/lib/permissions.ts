import { Session } from "next-auth";

export function isSuperAdmin(session: Session | null): boolean {
  if (!session?.user) return false;
  return (session.user as any).role === "superadmin";
}

export function canWrite(session: Session | null): boolean {
  if (!session?.user) return false;
  const user = session.user as any;
  if (user.role === "superadmin") return true;
  return user.permission === "write";
}
