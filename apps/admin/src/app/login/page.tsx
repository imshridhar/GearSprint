"use client";

import { useState, useEffect, useRef } from "react";
import { signIn } from "next-auth/react";
import { useRouter } from "next/navigation";

export default function AdminLoginPage() {
  const router = useRouter();

  // Step 1: Credentials
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  // Step 2: OTP
  const [step, setStep] = useState<"credentials" | "otp">("credentials");
  const [otp, setOtp] = useState("");
  const [maskedEmail, setMaskedEmail] = useState("");
  const [countdown, setCountdown] = useState(300); // 5 minutes
  const [canResend, setCanResend] = useState(false);
  const [resending, setResending] = useState(false);

  // Shared state
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isLocked, setIsLocked] = useState(false);
  const otpInputRef = useRef<HTMLInputElement>(null);

  // Countdown timer for OTP
  useEffect(() => {
    if (step !== "otp") return;

    if (countdown <= 0) {
      setCanResend(true);
      return;
    }

    const timer = setInterval(() => {
      setCountdown((prev) => {
        if (prev <= 1) {
          setCanResend(true);
          return 0;
        }
        if (prev <= 240) {
          setCanResend(true); // Allow resending after 60 seconds
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [step, countdown]);

  // Focus OTP input when step transitions
  useEffect(() => {
    if (step === "otp") {
      setTimeout(() => otpInputRef.current?.focus(), 150);
    }
  }, [step]);

  // Step 1 Submit: Check credentials and trigger OTP email
  async function handleCredentialsSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setErrorMsg(null);

    try {
      const res = await fetch("/api/auth/otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: email.trim(),
          password: password.trim(),
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        if (data.locked) {
          setIsLocked(true);
        } else {
          setIsLocked(false);
        }
        throw new Error(data.error || "Invalid email or password.");
      }

      setIsLocked(false);
      setMaskedEmail(data.maskedEmail || email);
      setStep("otp");
      setCountdown(300);
      setCanResend(false);
    } catch (err: any) {
      setErrorMsg(err.message || "An unexpected error occurred. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  // Resend OTP
  async function handleResendOtp() {
    if (!canResend || resending) return;
    setResending(true);
    setErrorMsg(null);

    try {
      const res = await fetch("/api/auth/otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: email.trim(),
          password: password.trim(),
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to resend code.");
      }

      setCountdown(300);
      setCanResend(false);
      setOtp("");
      otpInputRef.current?.focus();
    } catch (err: any) {
      setErrorMsg(err.message || "Failed to resend security code.");
    } finally {
      setResending(false);
    }
  }

  // Step 2 Submit: Validate OTP and establish NextAuth session
  async function handleOtpSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (otp.length !== 6) {
      setErrorMsg("Please enter the complete 6-digit security code.");
      return;
    }

    setLoading(true);
    setErrorMsg(null);

    try {
      const res = await signIn("credentials", {
        email: email.trim(),
        password: password.trim(),
        otp: otp.trim(),
        redirect: false,
      });

      if (res?.error) {
        setErrorMsg("Invalid or expired verification code. Please check your email or request a new one.");
      } else {
        router.push("/events");
        router.refresh();
      }
    } catch {
      setErrorMsg("An unexpected error occurred. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs < 10 ? "0" : ""}${secs}`;
  };

  return (
    <main className="login-wrap">
      <div className="admin-bg" aria-hidden="true" />
      <div className="login-card">
        <div className="login-logo">
          <img src="/icons/icon-192.png" alt="Events" className="login-logo-img" />
        </div>

        {step === "credentials" ? (
          <>
            <h1 className="login-title">GearSprint Admin Portal</h1>
            <p className="login-sub">
              Private access — sign in to manage events, registrations, and evaluation panels.
            </p>

            {errorMsg && (
              <div
                className="error-box"
                role="alert"
                style={{
                  marginTop: "1.25rem",
                  marginBottom: 0,
                  borderColor: isLocked ? "rgba(239, 68, 68, 0.5)" : undefined,
                  background: isLocked ? "rgba(239, 68, 68, 0.15)" : undefined,
                }}
              >
                <span aria-hidden="true" style={{ fontWeight: 800 }}>
                  !
                </span>
                <span>{errorMsg}</span>
              </div>
            )}

            <form className="login-form" onSubmit={handleCredentialsSubmit}>
              <div>
                <label className="field-label" htmlFor="admin-email">
                  Email address
                </label>
                <input
                  id="admin-email"
                  className="text-input"
                  type="email"
                  required
                  autoComplete="username"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    if (isLocked) {
                      setIsLocked(false);
                      setErrorMsg(null);
                    }
                  }}
                  placeholder="Enter email address"
                />
              </div>

              <div>
                <label className="field-label" htmlFor="admin-password">
                  Password
                </label>
                <div className="password-wrap">
                  <input
                    id="admin-password"
                    className="text-input"
                    type={showPassword ? "text" : "password"}
                    required
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      if (isLocked) {
                        setIsLocked(false);
                        setErrorMsg(null);
                      }
                    }}
                    placeholder="••••••••••••"
                    style={{ paddingRight: "4.2rem" }}
                  />
                  <button
                    type="button"
                    className="password-toggle"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? "Hide password" : "Show password"}
                  >
                    {showPassword ? "Hide" : "Show"}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={loading || isLocked}
                className="btn btn-gold"
                style={{
                  width: "100%",
                  padding: "0.85rem",
                  marginTop: "0.5rem",
                  opacity: isLocked ? 0.6 : 1,
                  cursor: isLocked ? "not-allowed" : "pointer",
                }}
              >
                {loading
                  ? "Verifying credentials…"
                  : isLocked
                  ? "Account Locked (Wait 15m)"
                  : "Continue with Security Code →"}
              </button>
            </form>
          </>
        ) : (
          <>
            <h1 className="login-title">Two-Factor Security</h1>
            <p className="login-sub">
              Enter the 6-digit verification code sent to <strong style={{ color: "#fff" }}>{maskedEmail}</strong>
            </p>

            {errorMsg && (
              <div className="error-box" role="alert" style={{ marginTop: "1.25rem", marginBottom: 0 }}>
                
                <span>{errorMsg}</span>
              </div>
            )}

            <form className="login-form" onSubmit={handleOtpSubmit}>
              <div>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "6px" }}>
                  <label className="field-label" htmlFor="admin-otp" style={{ margin: 0 }}>
                    6-Digit Security Code
                  </label>
                  <span style={{ fontSize: "0.74rem", color: countdown > 0 ? "var(--muted)" : "#f87171", fontWeight: 600 }}>
                    {countdown > 0 ? `⏱ Expires in ${formatTime(countdown)}` : "Expired"}
 </span>
                </div>
                <input
                  ref={otpInputRef}
                  id="admin-otp"
                  type="text"
                  inputMode="numeric"
                  pattern="[0-9]*"
                  maxLength={6}
                  required
                  autoComplete="one-time-code"
                  value={otp}
                  onChange={(e) => {
                    const val = e.target.value.replace(/[^0-9]/g, "");
                    setOtp(val);
                  }}
                  placeholder="123456"
                  className="text-input"
                  style={{
                    fontSize: "1.6rem",
                    fontWeight: 800,
                    letterSpacing: "0.45em",
                    textAlign: "center",
                    padding: "0.65rem 1rem",
                    fontFamily: "ui-monospace, monospace",
                  }}
                />
              </div>

              <button
                type="submit"
                disabled={loading || otp.length !== 6}
                className="btn btn-gold"
                style={{ width: "100%", padding: "0.85rem", marginTop: "0.5rem" }}
              >
                {loading ? "Verifying code…" : "Authenticate & Enter CRM →"}
              </button>

              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: "1rem", fontSize: "0.78rem" }}>
                <button
                  type="button"
                  onClick={() => {
                    setStep("credentials");
                    setErrorMsg(null);
                    setOtp("");
                  }}
                  className="btn-link"
                  style={{ background: "none", border: "none", color: "var(--muted)", cursor: "pointer", textDecoration: "underline" }}
                >
                  ← Back to password
                </button>

                <button
                  type="button"
                  disabled={!canResend || resending}
                  onClick={handleResendOtp}
                  className="btn-link"
                  style={{
                    background: "none",
                    border: "none",
                    color: canResend ? "var(--primary-light)" : "var(--muted)",
                    cursor: canResend ? "pointer" : "not-allowed",
                    opacity: canResend ? 1 : 0.6,
                    fontWeight: 600,
                  }}
                >
                  {resending ? "Sending..." : "Resend code"}
                </button>
              </div>
            </form>
          </>
        )}

        <p className="login-secure-note">
           Protected area — all access attempts are monitored and recorded.
        </p>
      </div>
    </main>
  );
}
