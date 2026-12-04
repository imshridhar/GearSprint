import { createHmac, createHash, randomBytes, randomInt, timingSafeEqual } from "node:crypto";

export const EVAL_COOKIE_NAME = "gfz_eval_session";

// Ephemeral fallback only for local dev when NEXTAUTH_SECRET is absent.
const fallbackKey = randomBytes(32).toString("hex");

function getSigningKey(): string {
  return process.env.NEXTAUTH_SECRET || process.env.VAPID_PRIVATE_KEY || fallbackKey;
}

export function generateSixDigitOtp(): string {
  return String(randomInt(100000, 1000000));
}

export function hashEvaluatorOtp(evaluatorId: string, otp: string): string {
  return createHash("sha256")
    .update(`${evaluatorId}:${otp.trim()}`)
    .digest("hex");
}

export function verifyEvaluatorOtpHash(
  evaluatorId: string,
  otp: string,
  expectedHash: string,
): boolean {
  if (!expectedHash) return false;
  const candidate = hashEvaluatorOtp(evaluatorId, otp);
  const a = Buffer.from(candidate, "hex");
  const b = Buffer.from(expectedHash, "hex");
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

export function maskEmail(email: string): string {
  const clean = email.trim();
  const atIdx = clean.indexOf("@");
  if (atIdx <= 1) return clean.replace(/^(.?)(@.*)$/, "$1***$2");
  const local = clean.slice(0, atIdx);
  const domain = clean.slice(atIdx);
  const visible = local.length <= 2 ? local[0] : local.slice(0, 2);
  return `${visible}${"*".repeat(Math.max(2, local.length - visible.length))}${domain}`;
}

export type EvaluatorSessionPayload = {
  id: string;
  code: string;
  emailVerified: boolean;
  exp: number;
};

export function signEvaluatorSessionCookie(payload: EvaluatorSessionPayload): string {
  const data = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  const sig = createHmac("sha256", getSigningKey()).update(data).digest("base64url");
  return `${data}.${sig}`;
}

export function verifyEvaluatorSessionCookie(
  cookieHeader: string | null,
): EvaluatorSessionPayload | null {
  if (!cookieHeader) return null;
  const raw = cookieHeader
    .split(";")
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${EVAL_COOKIE_NAME}=`))
    ?.slice(EVAL_COOKIE_NAME.length + 1);

  if (!raw) return null;
  const dotIdx = raw.indexOf(".");
  if (dotIdx <= 0) return null;

  const data = raw.slice(0, dotIdx);
  const sig = raw.slice(dotIdx + 1);
  if (!data || !sig) return null;

  const expectedSig = createHmac("sha256", getSigningKey())
    .update(data)
    .digest("base64url");

  const sigBuf = Buffer.from(sig, "utf8");
  const expectedBuf = Buffer.from(expectedSig, "utf8");
  if (sigBuf.length !== expectedBuf.length || !timingSafeEqual(sigBuf, expectedBuf)) {
    return null;
  }

  try {
    const parsed = JSON.parse(Buffer.from(data, "base64url").toString("utf8")) as EvaluatorSessionPayload;
    if (!parsed?.id || !parsed?.code || typeof parsed.exp !== "number") return null;
    if (parsed.exp < Date.now()) return null;
    return parsed;
  } catch {
    return null;
  }
}
