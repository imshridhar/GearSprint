"use client";

import { useState, useEffect, useCallback, useMemo } from "react";
import { useSearchParams } from "next/navigation";

export type EvaluationCriterion = {
  id: string;
  name: string;
  maxMarks: number;
  description: string;
};

type EvaluatorTeam = {
  id: string;
  referenceId: string;
  teamName: string;
  leaderName: string;
  isTeam: boolean;
  teamSize: number;
  teammates: Array<{ name: string; role: string; github?: string }>;
  projectTitle: string;
  problemStatement: string;
  projectIdea: string;
  trackPreference: string;
  githubUrl?: string;
  portfolioUrl?: string;
  isCheckedIn: boolean;
  isEvaluated: boolean;
  submission: {
    submissionId: string;
    totalScore: number;
    maxPossibleScore: number;
    percentage: number;
    scores: Array<{
      criterionId: string;
      criterionName: string;
      maxMarks: number;
      score: number;
      feedback?: string;
    }>;
    generalFeedback: string;
    recommendForPrize: boolean;
    status: string;
    submittedAt: string;
  } | null;
};

type EvaluatorSession = {
  id: string;
  name: string;
  email?: string;
  emailVerified?: boolean;
  role: string;
  accessCode: string;
  organization?: string;
  assignedTrack?: string;
  expiresAt: string;
};

type EvaluatorEvent = {
  id: string;
  title: string;
  slug: string;
  eventType: string;
  mode: string;
  venue: string;
  evaluationConfig: {
    enabled: boolean;
    title: string;
    instructions: string;
    criteria: EvaluationCriterion[];
    allowNotes: boolean;
    allowPrizeNomination: boolean;
  };
};

export function EvaluatorPortal() {
  const searchParams = useSearchParams();
  const initialCode = (searchParams.get("code") || "").trim().toUpperCase();

  // Auth & Session state
  const [accessCodeInput, setAccessCodeInput] = useState(initialCode);
  const [authStep, setAuthStep] = useState<"code" | "otp">("code");
  const [otpInput, setOtpInput] = useState("");
  const [emailMasked, setEmailMasked] = useState("");
  const [otpNotice, setOtpNotice] = useState<string | null>(null);
  const [session, setSession] = useState<EvaluatorSession | null>(null);
  const [event, setEvent] = useState<EvaluatorEvent | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [authError, setAuthError] = useState<string | null>(null);

  // Teams & Criteria state
  const [teams, setTeams] = useState<EvaluatorTeam[]>([]);
  const [criteria, setCriteria] = useState<EvaluationCriterion[]>([]);
  const [teamsLoading, setTeamsLoading] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | "pending" | "evaluated">("all");
  const [trackFilter, setTrackFilter] = useState("all");

  // Scoring Sheet state (Active selected team)
  const [selectedTeam, setSelectedTeam] = useState<EvaluatorTeam | null>(null);
  const [scores, setScores] = useState<Record<string, number>>({});
  const [criterionNotes, setCriterionNotes] = useState<Record<string, string>>({});
  const [generalFeedback, setGeneralFeedback] = useState("");
  const [recommendForPrize, setRecommendForPrize] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitSuccess, setSubmitSuccess] = useState<string | null>(null);

  // View state: 'split' or 'modal'
  const [mobileSheetOpen, setMobileSheetOpen] = useState(false);

  // Authenticate via accessCode (+ optional email OTP)
  const handleLogin = useCallback(
    async (codeToTry: string, otpCode?: string, resendOtp = false) => {
      const code = codeToTry.trim().toUpperCase();
      if (!code) {
        setAuthError("Please enter your temporary evaluator passcode");
        return;
      }

      try {
        setAuthLoading(true);
        setAuthError(null);
        setOtpNotice(null);

        const res = await fetch("/api/evaluator/auth", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            accessCode: code,
            ...(otpCode ? { otp: otpCode.trim() } : {}),
            ...(resendOtp ? { resendOtp: true } : {}),
          }),
        });

        const data = await res.json();
        if (!res.ok) {
          setAuthError(data.error || "Authentication failed. Check your credentials.");
          return;
        }

        if (data.requiresOtp) {
          setAccessCodeInput(code);
          setEmailMasked(data.emailMasked || "");
          setAuthStep("otp");
          setOtpInput("");
          setOtpNotice(
            data.message || `6-digit verification code sent to ${data.emailMasked || "your email"}`,
          );
          return;
        }

        setSession(data.evaluator);
        setEvent(data.event);
        setCriteria(data.event?.evaluationConfig?.criteria || []);
        setAuthStep("code");
        setOtpInput("");
        localStorage.setItem("gfz_eval_code", code);
      } catch (e: any) {
        console.error("Login failed:", e);
        setAuthError("Network connection error. Please try again.");
      } finally {
        setAuthLoading(false);
      }
    },
    [],
  );

  // Fetch teams for the authenticated evaluator (cookie-backed)
  const fetchTeams = useCallback(async () => {
    if (!session) return;
    try {
      setTeamsLoading(true);
      const res = await fetch("/api/evaluator/teams");
      const data = await res.json();
      if (res.ok) {
        setTeams(data.teams || []);
        if (data.criteria && data.criteria.length > 0) {
          setCriteria(data.criteria);
        }
      }
    } catch (e) {
      console.error("Failed to fetch teams:", e);
    } finally {
      setTeamsLoading(false);
    }
  }, [session]);

  // Initial check on mount: restore signed verified cookie first, else prefill/prompt
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const query = initialCode ? `?code=${encodeURIComponent(initialCode)}` : "";
        const res = await fetch(`/api/evaluator/auth${query}`);
        const data = await res.json();
        if (cancelled) return;

        if (res.ok && data.authenticated && data.evaluator) {
          setSession(data.evaluator);
          setEvent(data.event);
          setCriteria(data.event?.evaluationConfig?.criteria || []);
          setAuthLoading(false);
          return;
        }

        const savedCode = localStorage.getItem("gfz_eval_code") || "";
        const codeToUse = initialCode || savedCode;
        if (codeToUse && initialCode) {
          await handleLogin(codeToUse);
          return;
        }
        if (savedCode) {
          setAccessCodeInput(savedCode);
        }
      } catch (e) {
        console.error("Session restore failed:", e);
      } finally {
        if (!cancelled) setAuthLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [initialCode, handleLogin]);

  // Load teams when session is established
  useEffect(() => {
    if (session) {
      fetchTeams();
    }
  }, [session, fetchTeams]);

  // Initialize scoring form when a team is selected
  const handleSelectTeam = (team: EvaluatorTeam) => {
    setSelectedTeam(team);
    setSubmitError(null);
    setSubmitSuccess(null);
    setMobileSheetOpen(true);

    if (team.submission) {
      // Populate existing scores
      const existingScores: Record<string, number> = {};
      const existingNotes: Record<string, string> = {};
      for (const item of team.submission.scores || []) {
        existingScores[item.criterionId] = item.score;
        if (item.feedback) existingNotes[item.criterionId] = item.feedback;
      }
      setScores(existingScores);
      setCriterionNotes(existingNotes);
      setGeneralFeedback(team.submission.generalFeedback || "");
      setRecommendForPrize(Boolean(team.submission.recommendForPrize));
    } else {
      // Default initial zero scores for all criteria
      const initScores: Record<string, number> = {};
      for (const crit of criteria) {
        initScores[crit.id] = 0;
      }
      setScores(initScores);
      setCriterionNotes({});
      setGeneralFeedback("");
      setRecommendForPrize(false);
    }
  };

  // Adjust score with stepper or direct input
  const handleScoreChange = (criterionId: string, val: number, maxMarks: number) => {
    const clamped = Math.max(0, Math.min(maxMarks, val));
    setScores((prev) => ({ ...prev, [criterionId]: clamped }));
  };

  const handleScorePreset = (criterionId: string, ratio: number, maxMarks: number) => {
    const computed = Math.round(maxMarks * ratio);
    setScores((prev) => ({ ...prev, [criterionId]: computed }));
  };

  // Live total calculation
  const totalScore = useMemo(() => {
    return Object.values(scores).reduce((acc, val) => acc + (Number(val) || 0), 0);
  }, [scores]);

  const maxTotalScore = useMemo(() => {
    return criteria.reduce((acc, c) => acc + (c.maxMarks || 0), 0) || 100;
  }, [criteria]);

  const percentageScore = useMemo(() => {
    if (maxTotalScore === 0) return 0;
    return Number(((totalScore / maxTotalScore) * 100).toFixed(1));
  }, [totalScore, maxTotalScore]);

  // Submit evaluation marks
  const handleSubmitMarks = async () => {
    if (!session || !selectedTeam) return;

    try {
      setSubmitting(true);
      setSubmitError(null);
      setSubmitSuccess(null);

      const formattedScores = criteria.map((crit) => ({
        criterionId: crit.id,
        criterionName: crit.name,
        maxMarks: crit.maxMarks,
        score: scores[crit.id] ?? 0,
        feedback: criterionNotes[crit.id] || "",
      }));

      const res = await fetch("/api/evaluator/submit", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-evaluator-code": session.accessCode,
        },
        body: JSON.stringify({
          accessCode: session.accessCode,
          registrationId: selectedTeam.id,
          scores: formattedScores,
          generalFeedback,
          recommendForPrize,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setSubmitError(data.error || "Failed to submit marks. Please try again.");
        return;
      }

      setSubmitSuccess(`Marks saved successfully for ${selectedTeam.teamName}!`);

      // Refresh team list to update badge & score
      await fetchTeams();

      // Update local selected team
      setSelectedTeam((prev) => {
        if (!prev) return null;
        return {
          ...prev,
          isEvaluated: true,
          submission: data.submission,
        };
      });
    } catch (e: any) {
      console.error("Submission failed:", e);
      setSubmitError("Failed to submit marks. Network or server error.");
    } finally {
      setSubmitting(false);
    }
  };

  // Sign out evaluator
  const handleSignOut = async () => {
    localStorage.removeItem("gfz_eval_code");
    try {
      await fetch("/api/evaluator/auth", { method: "DELETE" });
    } catch {}
    setSession(null);
    setEvent(null);
    setTeams([]);
    setSelectedTeam(null);
    setAccessCodeInput("");
    setAuthStep("code");
    setOtpInput("");
    setEmailMasked("");
    setOtpNotice(null);
  };

  // Filtered teams computation
  const filteredTeams = useMemo(() => {
    return teams.filter((t) => {
      // Search query
      const q = searchQuery.toLowerCase().trim();
      const matchesSearch =
        !q ||
        t.teamName.toLowerCase().includes(q) ||
        t.leaderName.toLowerCase().includes(q) ||
        t.projectTitle.toLowerCase().includes(q) ||
        t.referenceId.toLowerCase().includes(q) ||
        t.teammates.some((tm) => tm.name.toLowerCase().includes(q));

      // Status filter
      const matchesStatus =
        statusFilter === "all" ||
        (statusFilter === "pending" && !t.isEvaluated) ||
        (statusFilter === "evaluated" && t.isEvaluated);

      // Track filter
      const matchesTrack = trackFilter === "all" || t.trackPreference === trackFilter;

      return matchesSearch && matchesStatus && matchesTrack;
    });
  }, [teams, searchQuery, statusFilter, trackFilter]);

  // Distinct tracks for filter dropdown
  const distinctTracks = useMemo(() => {
    const set = new Set<string>();
    for (const t of teams) {
      if (t.trackPreference) set.add(t.trackPreference);
    }
    return Array.from(set);
  }, [teams]);

  // Overall statistics
  const stats = useMemo(() => {
    const total = teams.length;
    const evaluated = teams.filter((t) => t.isEvaluated).length;
    const pending = total - evaluated;
    const progress = total > 0 ? Math.round((evaluated / total) * 100) : 0;
    return { total, evaluated, pending, progress };
  }, [teams]);

  // Current team index and navigation for mobile / tablet carousel
  const currentTeamIdx = useMemo(() => {
    if (!selectedTeam) return -1;
    return filteredTeams.findIndex((t) => t.id === selectedTeam.id);
  }, [selectedTeam, filteredTeams]);

  const prevTeam = currentTeamIdx > 0 ? filteredTeams[currentTeamIdx - 1] : null;
  const nextTeam =
    currentTeamIdx >= 0 && currentTeamIdx < filteredTeams.length - 1
      ? filteredTeams[currentTeamIdx + 1]
      : null;

  // -------------------------------------------------------------------------
  // 1. Loading State
  // -------------------------------------------------------------------------
  if (authLoading) {
    return (
      <div className="eval-container eval-centered">
        <div className="eval-card eval-loading-box">
          <div className="eval-spinner" />
          <h2 style={{ fontSize: "1.1rem", fontWeight: 700, marginTop: "1rem", color: "#f8fafc" }}>
            Verifying Temporary Evaluator Access...
          </h2>
          <p style={{ color: "#94a3b8", fontSize: "0.85rem", marginTop: "0.35rem" }}>
            Connecting securely to judging session
          </p>
        </div>
      </div>
    );
  }

  // -------------------------------------------------------------------------
  // 2. Unauthenticated Screen (Passcode + Email OTP Verification)
  // -------------------------------------------------------------------------
  if (!session) {
    return (
      <div className="eval-container eval-centered">
        <div className="eval-login-card">
          {/* Header Mark */}
          <div style={{ textAlign: "center", marginBottom: "1.5rem" }}>
            <div className="eval-brand-badge">
              <span>EVALUATOR PORTAL</span>
            </div>
            <h1 style={{ fontSize: "1.65rem", fontWeight: 800, color: "#f3f5f4", marginTop: "0.75rem", letterSpacing: "-0.02em" }}>
              {authStep === "otp" ? "Verify Your Judge Email" : "Enter Evaluation Passcode"}
            </h1>
            {authStep === "otp" && emailMasked && (
              <p style={{ fontSize: "0.85rem", color: "#95a39b", marginTop: "0.4rem" }}>
                Enter the 6-digit security code sent to <strong style={{ color: "#b4f046" }}>{emailMasked}</strong>
              </p>
            )}
          </div>

          {authError && (
            <div className="eval-alert eval-alert-danger">
              <span>{authError}</span>
            </div>
          )}

          {otpNotice && !authError && (
            <div
              style={{
                padding: "10px 12px",
                borderRadius: "10px",
                background: "rgba(180, 240, 70, 0.1)",
                border: "1px solid rgba(180, 240, 70, 0.28)",
                color: "#b4f046",
                fontSize: "0.82rem",
                marginBottom: "1rem",
              }}
            >
              {otpNotice}
            </div>
          )}

          {authStep === "code" ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleLogin(accessCodeInput);
              }}
              style={{ display: "flex", flexDirection: "column", gap: "1rem" }}
            >
              <div>
                <label
                  htmlFor="evalCode"
                  style={{ display: "block", fontSize: "0.82rem", fontWeight: 700, color: "#cbd5e1", marginBottom: "0.5rem", textTransform: "uppercase", letterSpacing: "0.05em" }}
                >
                  Evaluator ID
                </label>
                <input
                  id="evalCode"
                  type="text"
                  value={accessCodeInput}
                  onChange={(e) => setAccessCodeInput(e.target.value.toUpperCase())}
                  placeholder="Enter passcode"
                  autoComplete="off"
                  spellCheck="false"
                  className="eval-input eval-code-input"
                  autoFocus
                />
              </div>

              <button
                type="submit"
                disabled={!accessCodeInput.trim() || authLoading}
                className="eval-btn eval-btn-primary"
                style={{ width: "100%", padding: "12px", fontSize: "0.95rem", fontWeight: 700, marginTop: "0.5rem" }}
              >
                <span>Continue to Verification →</span>
              </button>
            </form>
          ) : (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleLogin(accessCodeInput, otpInput);
              }}
              style={{ display: "flex", flexDirection: "column", gap: "1rem" }}
            >
              <div>
                <label
                  htmlFor="evalOtp"
                  style={{ display: "block", fontSize: "0.82rem", fontWeight: 700, color: "#cbd5e1", marginBottom: "0.5rem", textTransform: "uppercase", letterSpacing: "0.05em" }}
                >
                  6-Digit Email Verification Code
                </label>
                <input
                  id="evalOtp"
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  value={otpInput}
                  onChange={(e) => setOtpInput(e.target.value.replace(/\D/g, "").slice(0, 6))}
                  placeholder="000000"
                  autoComplete="one-time-code"
                  className="eval-input eval-code-input"
                  autoFocus
                />
              </div>

              <button
                type="submit"
                disabled={otpInput.length !== 6 || authLoading}
                className="eval-btn eval-btn-primary"
                style={{ width: "100%", padding: "12px", fontSize: "0.95rem", fontWeight: 700, marginTop: "0.25rem" }}
              >
                <span>Verify Email &amp; Enter Scoring →</span>
              </button>

              <div style={{ display: "flex", justifyContent: "space-between", gap: "8px", flexWrap: "wrap" }}>
                <button
                  type="button"
                  onClick={() => handleLogin(accessCodeInput, undefined, true)}
                  disabled={authLoading}
                  className="eval-btn eval-btn-ghost eval-btn-sm"
                >
                  ↻ Resend Code
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAuthStep("code");
                    setOtpInput("");
                    setAuthError(null);
                    setOtpNotice(null);
                  }}
                  className="eval-btn eval-btn-ghost eval-btn-sm"
                >
                  ← Change Passcode
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    );
  }

  // -------------------------------------------------------------------------
  // 3. Authenticated Evaluator Portal (Fully Restricted & Responsive)
  // -------------------------------------------------------------------------
  return (
    <div className="eval-portal-wrap">
      {/* =================================================================== */}
      {/* Top Navigation Bar (Distraction-Free)                              */}
      {/* =================================================================== */}
      <header className="eval-topbar">
        <div className="eval-topbar-inner">
          {/* Left: Event Title & Judge Identity */}
          <div className="eval-topbar-left">
            <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
              <h1 className="eval-event-title" title={event?.title}>
                {event?.title || "Hackathon Evaluation"}
              </h1>
            </div>
            <div className="eval-judge-meta">
              <span><strong>{session.name}</strong></span>
              {session.emailVerified && (
                <>
                  <span className="eval-separator">•</span>
                  <span style={{ color: "#b4f046", fontSize: "0.75rem", fontWeight: 700 }}>Email Verified</span>
                </>
              )}
              <span className="eval-separator">•</span>
              <span style={{ color: "#b4f046" }}>{session.role}</span>
              {session.assignedTrack && (
                <>
                  <span className="eval-separator">•</span>
                  <span className="eval-track-badge">{session.assignedTrack}</span>
                </>
              )}
            </div>
          </div>

          {/* Right: Progress Ring + Exit Button */}
          <div className="eval-topbar-right">
            {/* Progress stats */}
            <div className="eval-progress-widget">
              <div className="eval-progress-text">
                <span className="eval-progress-count">
                  <strong>{stats.evaluated}</strong> / {stats.total}
 </span>
                <span className="eval-progress-label">Teams Scored</span>
              </div>
              <div className="eval-progress-bar-wrap">
                <div
                  className="eval-progress-bar-fill"
                  style={{ width: `${stats.progress}%` }}
                />
              </div>
            </div>

            {/* Sign Out Button */}
            <button
              type="button"
              onClick={handleSignOut}
              className="eval-btn eval-btn-ghost eval-btn-sm"
              title="End evaluator session"
            >
              <span>Sign Out </span>
            </button>
          </div>
        </div>
      </header>

      {/* =================================================================== */}
      {/* Instructions Banner (Admin Decided)                                 */}
      {/* =================================================================== */}
      {event?.evaluationConfig?.instructions && (
        <div className="eval-instructions-bar">
          <div className="eval-instructions-inner">
            <span><strong>Judging Guidelines:</strong> {event.evaluationConfig.instructions}</span>
            <span style={{ color: "#b4f046", fontWeight: 700, marginLeft: "auto", flexShrink: 0 }}>
              Max Score: {maxTotalScore} pts across {criteria.length} criteria
 </span>
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* Main Workspace Layout (Responsive Grid / Master-Detail)             */}
      {/* =================================================================== */}
      <main className="eval-main-content">
        {/* Left Column: Team Search & Roster */}
        <div className="eval-roster-column">
          {/* Search & Filter Controls */}
          <div className="eval-filter-card">
            {/* Search Input */}
            <div className="eval-search-wrap">
              
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search team name, project title, or leader..."
                className="eval-input eval-search-input"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery("")}
                  className="eval-search-clear"
                >
                  </button>
              )}
            </div>

            {/* Filter Pills */}
            <div className="eval-filter-pills">
              <button
                type="button"
                onClick={() => setStatusFilter("all")}
                className={`eval-pill-btn ${statusFilter === "all" ? "active" : ""}`}
              >
                All Teams ({stats.total})
              </button>
              <button
                type="button"
                onClick={() => setStatusFilter("pending")}
                className={`eval-pill-btn ${statusFilter === "pending" ? "active" : ""}`}
              >
                ⏳ Pending ({stats.pending})
              </button>
              <button
                type="button"
                onClick={() => setStatusFilter("evaluated")}
                className={`eval-pill-btn ${statusFilter === "evaluated" ? "active" : ""}`}
              >
                ⭐ Completed ({stats.evaluated})
              </button>
            </div>

            {/* Track Dropdown Filter (if multiple tracks) */}
            {distinctTracks.length > 1 && (
              <div style={{ marginTop: "0.5rem" }}>
                <select
                  value={trackFilter}
                  onChange={(e) => setTrackFilter(e.target.value)}
                  className="eval-select"
                >
                  <option value="all">All Hackathon Tracks</option>
                  {distinctTracks.map((tr) => (
                    <option key={tr} value={tr}>
                      {tr}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          {/* Teams List */}
          <div className="eval-teams-scroll">
            {teamsLoading ? (
              <div style={{ textAlign: "center", padding: "3rem 1rem", color: "#94a3b8" }}>
                <div className="eval-spinner" style={{ margin: "0 auto 1rem" }} />
                <span>Loading assigned teams...</span>
              </div>
            ) : filteredTeams.length === 0 ? (
              <div className="eval-empty-state">
                
                <h3 style={{ fontSize: "1rem", fontWeight: 700, color: "#f8fafc", marginTop: "0.5rem" }}>
                  No matching teams found
                </h3>
                <p style={{ fontSize: "0.82rem", color: "#94a3b8", marginTop: "0.25rem" }}>
                  {searchQuery ? "Try refining your search terms." : "No teams registered yet."}
                </p>
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => {
                      setSearchQuery("");
                      setStatusFilter("all");
                    }}
                    className="eval-btn eval-btn-ghost eval-btn-sm"
                    style={{ marginTop: "0.75rem" }}
                  >
                    Clear Filters
                  </button>
                )}
              </div>
            ) : (
              filteredTeams.map((team) => {
                const isSelected = selectedTeam?.id === team.id;
                return (
                  <div
                    key={team.id}
                    onClick={() => handleSelectTeam(team)}
                    className={`eval-team-card ${isSelected ? "selected" : ""} ${team.isEvaluated ? "evaluated" : ""}`}
                  >
                    <div className="eval-team-card-header">
                      <div style={{ minWidth: 0 }}>
                        <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                          <h3 className="eval-team-name">{team.teamName}</h3>
                          {team.isTeam && (
                            <span className="eval-badge-mini">{team.teamSize} members</span>
                          )}
                        </div>
                        <p className="eval-leader-text">Lead: {team.leaderName}</p>
                      </div>

                      {/* Status indicator badge */}
                      {team.isEvaluated ? (
                        <div className="eval-score-pill">
                          <span>⭐ {team.submission?.totalScore}/{team.submission?.maxPossibleScore || maxTotalScore}</span>
                        </div>
                      ) : (
                        <div className="eval-pending-pill">
                          <span>⏳ Pending</span>
                        </div>
                      )}
                    </div>

                    {/* Project Title */}
                    <div style={{ marginTop: "6px" }}>
                      <p className="eval-project-title">
                        {team.projectTitle}
                      </p>
                    </div>

                    {/* Track & Links row */}
                    <div className="eval-team-card-footer">
                      <span className="eval-track-tag">
                        {team.trackPreference}
 </span>

                      <div style={{ display: "flex", gap: "6px", alignItems: "center" }}>
                        {team.githubUrl && (
                          <span className="eval-link-indicator" title="GitHub Code Available">
                            Code
 </span>
                        )}
                        <span className="eval-action-hint">
                          {team.isEvaluated ? "Edit Marks →" : "Score Team →"}
 </span>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Right Column: Scoring Sheet & Team Details (Desktop & Tablet Split View) */}
        <div className={`eval-scoring-column ${mobileSheetOpen ? "mobile-open" : ""}`}>
          {selectedTeam ? (
            <div className="eval-sheet-card">
              {/* Mobile Back & Team Navigation Header Bar */}
              <div className="eval-mobile-sheet-bar">
                <button
                  type="button"
                  onClick={() => setMobileSheetOpen(false)}
                  className="eval-btn eval-btn-ghost eval-btn-sm"
                  style={{ display: "inline-flex", alignItems: "center", gap: "5px" }}
                >
                  <span>← Team Roster</span>
                </button>

                {currentTeamIdx >= 0 && (
                  <span style={{ fontSize: "0.78rem", color: "#cbd5e1", fontWeight: 700 }}>
                    Team {currentTeamIdx + 1} of {filteredTeams.length}
 </span>
                )}

                <div style={{ display: "flex", gap: "6px" }}>
                  <button
                    type="button"
                    disabled={!prevTeam}
                    onClick={() => prevTeam && handleSelectTeam(prevTeam)}
                    className="eval-btn eval-btn-ghost eval-btn-xs"
                    title="Previous Team"
                    style={{ opacity: prevTeam ? 1 : 0.4 }}
                  >
                    ‹ Prev
                  </button>
                  <button
                    type="button"
                    disabled={!nextTeam}
                    onClick={() => nextTeam && handleSelectTeam(nextTeam)}
                    className="eval-btn eval-btn-ghost eval-btn-xs"
                    title="Next Team"
                    style={{ opacity: nextTeam ? 1 : 0.4 }}
                  >
                    Next ›
                  </button>
                </div>
              </div>

              {/* Team Profile Header */}
              <div className="eval-sheet-header">
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: "1rem", flexWrap: "wrap" }}>
                  <div style={{ flex: 1, minWidth: "200px" }}>
                    <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                      <h2 className="eval-sheet-title">{selectedTeam.teamName}</h2>
                      <span className="eval-track-pill">{selectedTeam.trackPreference}</span>
                      <span className="eval-ref-pill">Ref: {selectedTeam.referenceId}</span>
                    </div>
                    <p style={{ fontSize: "0.88rem", color: "#94a3b8", marginTop: "4px" }}>
                      Project: <strong style={{ color: "#f8fafc" }}>{selectedTeam.projectTitle}</strong>
                    </p>
                  </div>

                  {/* Real-time Total Score Metric */}
                  <div className="eval-total-score-box">
                    <span className="eval-score-val">{totalScore}</span>
                    <span className="eval-score-max">/ {maxTotalScore} pts</span>
                    <span className="eval-score-percent">({percentageScore}%)</span>
                  </div>
                </div>

                {/* Team Details & Links */}
                <div className="eval-details-meta">
                  {selectedTeam.teammates && selectedTeam.teammates.length > 0 && (
                    <div style={{ display: "flex", alignItems: "center", gap: "6px", flexWrap: "wrap" }}>
                      <span style={{ fontSize: "0.78rem", color: "#94a3b8" }}>Team Members:</span>
                      {selectedTeam.teammates.map((m, i) => (
                        <span key={i} className="eval-member-pill">
                          {m.name} {m.role ? `(${m.role})` : ""}
 </span>
                      ))}
                    </div>
                  )}

                  {/* External Links */}
                  <div style={{ display: "flex", gap: "8px", alignItems: "center", flexWrap: "wrap", marginTop: "6px" }}>
                    {selectedTeam.githubUrl && (
                      <a
                        href={selectedTeam.githubUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="eval-link-button"
                      >
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
                          <path d="M12 0C5.37 0 0 5.37 0 12c0 5.31 3.435 9.795 8.205 11.385.6.105.825-.255.825-.57 0-.285-.015-1.23-.015-2.235-3.015.555-3.795-.735-4.035-1.41-.135-.345-.72-1.41-1.23-1.695-.42-.225-1.02-.78-.015-.795.945-.015 1.62.87 1.845 1.23 1.08 1.815 2.805 1.305 3.495.99.105-.78.42-1.305.765-1.605-2.67-.3-5.46-1.335-5.46-5.925 0-1.305.465-2.385 1.23-3.225-.12-.3-.54-1.53.12-3.18 0 0 1.005-.315 3.3 1.23.96-.27 1.98-.405 3-.405s2.04.135 3 .405c2.295-1.56 3.3-1.23 3.3-1.23.66 1.65.24 2.88.12 3.18.765.84 1.23 1.905 1.23 3.225 0 4.605-2.805 5.625-5.475 5.925.435.375.81 1.095.81 2.22 0 1.605-.015 2.895-.015 3.3 0 .315.225.69.825.57A12.02 12.02 0 0024 12c0-6.63-5.37-12-12-12z" />
                        </svg>
                        <span>GitHub Repository ↗</span>
                      </a>
                    )}
                    {selectedTeam.portfolioUrl && (
                      <a
                        href={selectedTeam.portfolioUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="eval-link-button"
                      >
                        <span>Demo / Pitch Deck ↗</span>
                      </a>
                    )}
                  </div>

                  {/* Problem statement */}
                  {selectedTeam.problemStatement && (
                    <div style={{ marginTop: "8px", padding: "8px 12px", borderRadius: "6px", background: "rgba(255, 255, 255, 0.03)", border: "1px solid rgba(255, 255, 255, 0.06)" }}>
                      <span style={{ fontSize: "0.75rem", color: "#94a3b8", fontWeight: 700, textTransform: "uppercase" }}>
                        Problem Statement / Challenge:
 </span>
                      <p style={{ fontSize: "0.82rem", color: "#e2e8f0", margin: "3px 0 0" }}>
                        {selectedTeam.problemStatement}
                      </p>
                    </div>
                  )}
                </div>
              </div>

              {/* Feedback Alert Messages */}
              {submitError && (
                <div className="eval-alert eval-alert-danger" style={{ margin: "1rem 1.25rem 0" }}>
                  <span>{submitError}</span>
                </div>
              )}
              {submitSuccess && (
                <div className="eval-alert eval-alert-success" style={{ margin: "1rem 1.25rem 0" }}>
                  <span>{submitSuccess}</span>
                </div>
              )}

              {/* ============================================================= */}
              {/* Dynamic Criteria Rubric (Decided by Admin)                   */}
              {/* ============================================================= */}
              <div className="eval-criteria-container">
                <div className="eval-section-heading">
                  <h3>Evaluation Rubrics &amp; Mark Inputs</h3>
                  <span style={{ fontSize: "0.78rem", color: "#94a3b8" }}>
                    Admin defined {criteria.length} criteria for this round
 </span>
                </div>

                <div className="eval-criteria-grid">
                  {criteria.map((crit, idx) => {
                    const currentVal = scores[crit.id] ?? 0;
                    const maxMarks = crit.maxMarks || 20;

                    return (
                      <div key={crit.id} className="eval-criterion-card">
                        <div className="eval-crit-header">
                          <div style={{ minWidth: 0 }}>
                            <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                              <span className="eval-crit-number">{idx + 1}</span>
                              <h4 className="eval-crit-name">{crit.name}</h4>
                            </div>
                            {crit.description && (
                              <p className="eval-crit-desc">{crit.description}</p>
                            )}
                          </div>

                          <div className="eval-crit-max-tag">
                            <span>Max: {maxMarks}</span>
                          </div>
                        </div>

                        {/* Interactive Controls Row */}
                        <div className="eval-crit-controls">
                          {/* Stepper Controls */}
                          <div className="eval-stepper-wrap">
                            <button
                              type="button"
                              onClick={() => handleScoreChange(crit.id, currentVal - 1, maxMarks)}
                              disabled={currentVal <= 0}
                              className="eval-stepper-btn"
                              title="Decrease 1 mark"
                            >
                              −
                            </button>
                            <input
                              type="number"
                              min={0}
                              max={maxMarks}
                              value={currentVal}
                              onChange={(e) => handleScoreChange(crit.id, Number(e.target.value), maxMarks)}
                              className="eval-stepper-input"
                            />
                            <button
                              type="button"
                              onClick={() => handleScoreChange(crit.id, currentVal + 1, maxMarks)}
                              disabled={currentVal >= maxMarks}
                              className="eval-stepper-btn"
                              title="Increase 1 mark"
                            >
                              +
                            </button>
                          </div>

                          {/* Quick Preset Buttons (25%, 50%, 75%, 100%) */}
                          <div className="eval-presets-row">
                            <button
                              type="button"
                              onClick={() => handleScorePreset(crit.id, 0.25, maxMarks)}
                              className={`eval-preset-pill ${currentVal === Math.round(maxMarks * 0.25) ? "active" : ""}`}
                            >
                              25%
                            </button>
                            <button
                              type="button"
                              onClick={() => handleScorePreset(crit.id, 0.5, maxMarks)}
                              className={`eval-preset-pill ${currentVal === Math.round(maxMarks * 0.5) ? "active" : ""}`}
                            >
                              50%
                            </button>
                            <button
                              type="button"
                              onClick={() => handleScorePreset(crit.id, 0.75, maxMarks)}
                              className={`eval-preset-pill ${currentVal === Math.round(maxMarks * 0.75) ? "active" : ""}`}
                            >
                              75%
                            </button>
                            <button
                              type="button"
                              onClick={() => handleScorePreset(crit.id, 1.0, maxMarks)}
                              className={`eval-preset-pill ${currentVal === maxMarks ? "active" : ""}`}
                            >
                              100%
                            </button>
                          </div>
                        </div>

                        {/* Optional Criterion-specific feedback */}
                        <div style={{ marginTop: "8px" }}>
                          <input
                            type="text"
                            placeholder="Optional remark for this criterion..."
                            value={criterionNotes[crit.id] || ""}
                            onChange={(e) =>
                              setCriterionNotes((prev) => ({ ...prev, [crit.id]: e.target.value }))
                            }
                            className="eval-input eval-note-input"
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Overall Jury Feedback */}
                <div className="eval-feedback-section">
                  <label
                    htmlFor="overallFeedback"
                    style={{ display: "block", fontSize: "0.85rem", fontWeight: 700, color: "#cbd5e1", marginBottom: "0.4rem" }}
                  >
                    General Feedback &amp; Suggestions for Team
                  </label>
                  <textarea
                    id="overallFeedback"
                    rows={3}
                    placeholder="Highlight what stood out, areas of improvement, technical advice, or pitch feedback..."
                    value={generalFeedback}
                    onChange={(e) => setGeneralFeedback(e.target.value)}
                    className="eval-textarea"
                  />

                  {/* Prize nomination toggle */}
                  <div style={{ marginTop: "0.85rem" }}>
                    <label
                      htmlFor="prizeNominate"
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: "10px",
                        padding: "10px 14px",
                        borderRadius: "8px",
                        background: recommendForPrize ? "rgba(231, 216, 168, 0.16)" : "rgba(255, 255, 255, 0.03)",
                        border: recommendForPrize ? "1px solid rgba(231, 216, 168, 0.45)" : "1px solid rgba(255, 255, 255, 0.08)",
                        cursor: "pointer",
                        userSelect: "none",
                        transition: "all 0.15s ease",
                      }}
                    >
                      <input
                        type="checkbox"
                        id="prizeNominate"
                        checked={recommendForPrize}
                        onChange={(e) => setRecommendForPrize(e.target.checked)}
                        style={{ width: "20px", height: "20px", accentColor: "#e7d8a8", cursor: "pointer", flexShrink: 0 }}
                      />
                      <span style={{ fontSize: "0.86rem", color: recommendForPrize ? "#e7d8a8" : "#e2e8f0", lineHeight: 1.3 }}>
                        ⭐ <strong>Nominate for Top Honors / Special Category Prize</strong>
 </span>
                    </label>
                  </div>
                </div>
              </div>

              {/* ============================================================= */}
              {/* Sticky Action Footer                                          */}
              {/* ============================================================= */}
              <div className="eval-sheet-footer">
                <div className="eval-footer-score-summary">
                  <span className="eval-footer-label">Total Score:</span>
                  <span className="eval-footer-score">
                    <strong>{totalScore}</strong> / {maxTotalScore}
 </span>
                  <span className="eval-footer-pill">
                    {percentageScore}%
 </span>
                </div>

                <button
                  type="button"
                  onClick={handleSubmitMarks}
                  disabled={submitting}
                  className="eval-btn eval-btn-primary eval-btn-lg"
                >
                  {submitting ? (
                    <>
                      <span className="eval-spinner-sm" />
                      <span>Saving Marks...</span>
                    </>
                  ) : (
                    <span>Save &amp; Submit Evaluation</span>
                  )}
                </button>
              </div>
            </div>
          ) : (
            <div className="eval-sheet-placeholder">
              <div style={{ textAlign: "center", padding: "4rem 2rem" }}>
                
                <h3 style={{ fontSize: "1.2rem", fontWeight: 700, color: "#f8fafc", marginTop: "1rem" }}>
                  Select a Team to Evaluate
                </h3>
                <p style={{ color: "#94a3b8", fontSize: "0.88rem", marginTop: "0.4rem", maxWidth: "400px", marginInline: "auto" }}>
                  Click on any team card from the roster on the left to inspect their project submission and fill out marks.
                </p>
              </div>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
