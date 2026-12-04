"use client";

import { useState, useEffect, useCallback, useMemo } from "react";
import {
  DEFAULT_EVALUATION_CRITERIA,
  type EvaluationCriterion,
} from "@gearsprint/shared/constants";

const PUBLIC_SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000").replace(/\/$/, "");

type EventItemSummary = {
  _id: string;
  title: string;
  slug: string;
  eventType: string;
  hostingType?: string;
  partnerName?: string;
  startDate: string;
  endDate: string;
  registrationCount?: number;
};

type EvaluatorItem = {
  _id: string;
  accessCode: string;
  name: string;
  email?: string;
  emailVerified?: boolean;
  role: string;
  organization?: string;
  assignedTrack?: string;
  status: "active" | "revoked" | "expired";
  expiresAt: string;
  lastAccessedAt?: string;
  evaluatedCount: number;
  totalTeams: number;
  isExpired: boolean;
  notes?: string;
};

type LeaderboardItem = {
  rank: number | string;
  registrationId: string;
  referenceId: string;
  teamName: string;
  candidateName: string;
  isTeam: boolean;
  teamSize: number;
  projectTitle: string;
  problemStatement: string;
  trackPreference: string;
  githubUrl?: string;
  evaluatorCount: number;
  avgTotalScore: number;
  avgPercentage: number;
  maxPossibleScore: number;
  criteriaAverages: Record<string, { name: string; avgScore: number; maxMarks: number }>;
  prizeNominations: number;
  evaluations: Array<{
    submissionId: string;
    evaluatorName: string;
    evaluatorCode: string;
    totalScore: number;
    percentage: number;
    scores: Array<{ criterionId: string; criterionName: string; maxMarks: number; score: number; feedback?: string }>;
    generalFeedback: string;
    recommendForPrize: boolean;
    submittedAt: string;
  }>;
};

interface EvaluationManagerModalProps {
  event: EventItemSummary;
  onClose: () => void;
  isReadOnly?: boolean;
}

export function EvaluationManagerModal({
  event,
  onClose,
  isReadOnly = false,
}: EvaluationManagerModalProps) {
  // Navigation tabs inside modal
  const [activeTab, setActiveTab] = useState<"criteria" | "evaluators" | "results">("criteria");

  // Tab 1: Criteria & Config state
  const [configLoading, setConfigLoading] = useState(true);
  const [evalEnabled, setEvalEnabled] = useState(false);
  const [evalTitle, setEvalTitle] = useState("");
  const [instructions, setInstructions] = useState("");
  const [criteria, setCriteria] = useState<EvaluationCriterion[]>(DEFAULT_EVALUATION_CRITERIA);
  const [allowNotes, setAllowNotes] = useState(true);
  const [allowPrizeNomination, setAllowPrizeNomination] = useState(true);
  const [configSaving, setConfigSaving] = useState(false);
  const [configMsg, setConfigMsg] = useState<{ type: "success" | "error"; text: string } | null>(null);

  // Tab 2: Evaluators & Passcodes state
  const [evaluators, setEvaluators] = useState<EvaluatorItem[]>([]);
  const [evaluatorsLoading, setEvaluatorsLoading] = useState(false);
  const [createFormOpen, setCreateFormOpen] = useState(false);
  const [newJudgeName, setNewJudgeName] = useState("");
  const [newJudgeEmail, setNewJudgeEmail] = useState("");
  const [newJudgeRole, setNewJudgeRole] = useState("Technical Judge");
  const [newJudgeDuration, setNewJudgeDuration] = useState(48); // hours
  const [newJudgeTrack, setNewJudgeTrack] = useState("");
  const [newJudgeNotes, setNewJudgeNotes] = useState("");
  const [customJudgeCode, setCustomJudgeCode] = useState("");
  const [creatingJudge, setCreatingJudge] = useState(false);
  const [evaluatorMsg, setEvaluatorMsg] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const [editingEmailId, setEditingEmailId] = useState<string | null>(null);
  const [editingEmailVal, setEditingEmailVal] = useState("");

  // Tab 3: Leaderboard & Results state
  const [leaderboard, setLeaderboard] = useState<LeaderboardItem[]>([]);
  const [resultsLoading, setResultsLoading] = useState(false);
  const [resultsSearch, setResultsSearch] = useState("");
  const [resultsTrackFilter, setResultsTrackFilter] = useState("all");
  const [expandedTeamId, setExpandedTeamId] = useState<string | null>(null);
  const [declaringWinners, setDeclaringWinners] = useState(false);
  const [resultsMsg, setResultsMsg] = useState<{ type: "success" | "error"; text: string } | null>(null);

  // Results publication state
  const [publishResults, setPublishResults] = useState(false);
  const [publishedAt, setPublishedAt] = useState<string | null>(null);
  const [showDetailedScores, setShowDetailedScores] = useState(true);
  const [publicNotice, setPublicNotice] = useState("");
  const [publishingResults, setPublishingResults] = useState(false);
  const [savingNotice, setSavingNotice] = useState(false);

  // Close with Escape key
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  // Total Max Marks computation
  const totalMaxMarks = useMemo(() => {
    return criteria.reduce((acc, c) => acc + (Number(c.maxMarks) || 0), 0);
  }, [criteria]);

  // Fetch Config
  const fetchConfig = useCallback(async (showLoader = false) => {
    try {
      if (showLoader) setConfigLoading(true);
      const res = await fetch(`/api/events/${event._id}/evaluation/config`);
      const data = await res.json();
      if (res.ok && data.config) {
        setEvalEnabled(Boolean(data.config.enabled));
        setEvalTitle(data.config.title || `${event.title} - Hackathon Evaluation`);
        setInstructions(data.config.instructions || "");
        setCriteria(data.config.criteria && data.config.criteria.length > 0 ? data.config.criteria : DEFAULT_EVALUATION_CRITERIA);
        setAllowNotes(data.config.allowNotes ?? true);
        setAllowPrizeNomination(data.config.allowPrizeNomination ?? true);
        setPublishResults(Boolean(data.config.publishResults));
        setPublishedAt(data.config.publishedAt || null);
        setShowDetailedScores(data.config.showDetailedScores ?? true);
        setPublicNotice(data.config.publicNotice || "");
      }
    } catch (e) {
      console.error("Failed to fetch evaluation config:", e);
    } finally {
      setConfigLoading(false);
    }
  }, [event._id, event.title]);

  // Fetch Evaluators
  const fetchEvaluators = useCallback(async (showLoader = false) => {
    try {
      if (showLoader) setEvaluatorsLoading(true);
      const res = await fetch(`/api/events/${event._id}/evaluation/evaluators`);
      const data = await res.json();
      if (res.ok) {
        setEvaluators(data.evaluators || []);
      }
    } catch (e) {
      console.error("Failed to fetch evaluators:", e);
    } finally {
      setEvaluatorsLoading(false);
    }
  }, [event._id]);

  // Fetch Leaderboard
  const fetchLeaderboard = useCallback(async (showLoader = false) => {
    try {
      if (showLoader) setResultsLoading(true);
      const res = await fetch(`/api/events/${event._id}/evaluation/results`);
      const data = await res.json();
      if (res.ok) {
        setLeaderboard(data.leaderboard || []);
      }
    } catch (e) {
      console.error("Failed to fetch leaderboard:", e);
    } finally {
      setResultsLoading(false);
    }
  }, [event._id]);

  // Prefetch all three tabs in parallel once on mount so tab switching is instant
  useEffect(() => {
    void Promise.allSettled([
      fetchConfig(true),
      fetchEvaluators(true),
      fetchLeaderboard(true),
    ]);
  }, [fetchConfig, fetchEvaluators, fetchLeaderboard]);

  // --- Handlers for Criteria ---
  const handleSaveConfig = async () => {
    try {
      setConfigSaving(true);
      setConfigMsg(null);

      const res = await fetch(`/api/events/${event._id}/evaluation/config`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          enabled: evalEnabled,
          title: evalTitle,
          instructions,
          criteria,
          allowNotes,
          allowPrizeNomination,
          publishResults,
          publishedAt,
          showDetailedScores,
          publicNotice,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setConfigMsg({ type: "error", text: data.error || "Failed to save configuration" });
        return;
      }

      setConfigMsg({ type: "success", text: "Evaluation criteria & rubrics saved successfully!" });
    } catch (e: any) {
      console.error("Save config error:", e);
      setConfigMsg({ type: "error", text: "Network error saving configuration." });
    } finally {
      setConfigSaving(false);
    }
  };

  const handleTogglePublishResults = async (publish: boolean) => {
    try {
      setPublishingResults(true);
      setResultsMsg(null);
      const res = await fetch(`/api/events/${event._id}/evaluation/config`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          publishResults: publish,
          publishedAt: publish ? new Date().toISOString() : null,
          showDetailedScores,
          publicNotice,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setResultsMsg({ type: "error", text: data.error || "Failed to update publish status." });
        return;
      }
      setPublishResults(publish);
      setPublishedAt(publish ? new Date().toISOString() : null);
      setResultsMsg({
        type: "success",
        text: publish
          ? "Official Hackathon Results are now PUBLISHED! Participants can search their team or name on the public website."
          : "Results have been unpublished and hidden from the public website.",
      });
    } catch (e: any) {
      console.error("Toggle publish error:", e);
      setResultsMsg({ type: "error", text: "Network error updating publish status." });
    } finally {
      setPublishingResults(false);
    }
  };

  const handleSavePublicSettings = async () => {
    try {
      setSavingNotice(true);
      const res = await fetch(`/api/events/${event._id}/evaluation/config`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          publishResults,
          showDetailedScores,
          publicNotice,
        }),
      });
      if (res.ok) {
        setResultsMsg({ type: "success", text: "Public results settings saved!" });
      }
    } catch (e) {
      console.error("Save public settings error:", e);
    } finally {
      setSavingNotice(false);
    }
  };

  const handleAddCriterion = () => {
    const newId = `crit-${Date.now().toString(36)}`;
    setCriteria((prev) => [
      ...prev,
      {
        id: newId,
        name: "New Evaluation Criterion",
        maxMarks: 20,
        description: "Specify scoring guidelines for judges",
      },
    ]);
  };

  const handleUpdateCriterion = (idx: number, field: keyof EvaluationCriterion, val: any) => {
    setCriteria((prev) => {
      const next = [...prev];
      next[idx] = { ...next[idx], [field]: val };
      return next;
    });
  };

  const handleDeleteCriterion = (idx: number) => {
    if (criteria.length <= 1) {
      alert("At least one criterion is required for evaluation.");
      return;
    }
    setCriteria((prev) => prev.filter((_, i) => i !== idx));
  };

  // --- Handlers for Evaluators ---
  const handleCreateEvaluator = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newJudgeName.trim()) {
      setEvaluatorMsg({ type: "error", text: "Judge / Evaluator name is required." });
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(newJudgeEmail.trim())) {
      setEvaluatorMsg({ type: "error", text: "A valid evaluator email address is required for OTP verification." });
      return;
    }

    try {
      setCreatingJudge(true);
      setEvaluatorMsg(null);

      const res = await fetch(`/api/events/${event._id}/evaluation/evaluators`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: newJudgeName.trim(),
          email: newJudgeEmail.trim().toLowerCase(),
          role: newJudgeRole.trim() || "Judge",
          durationHours: newJudgeDuration,
          assignedTrack: newJudgeTrack.trim(),
          customCode: customJudgeCode.trim(),
          notes: newJudgeNotes.trim(),
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setEvaluatorMsg({ type: "error", text: data.error || "Failed to create evaluator" });
        return;
      }

      setEvaluatorMsg({
        type: "success",
        text: `Temporary ID ${data.evaluator.accessCode} generated for ${data.evaluator.name} (OTP verification enabled for ${data.evaluator.email})!`,
      });

      // Reset form
      setNewJudgeName("");
      setNewJudgeEmail("");
      setNewJudgeRole("Technical Judge");
      setNewJudgeTrack("");
      setNewJudgeNotes("");
      setCustomJudgeCode("");
      setCreateFormOpen(false);

      await fetchEvaluators();
    } catch (e: any) {
      console.error("Create evaluator error:", e);
      setEvaluatorMsg({ type: "error", text: "Network error creating evaluator." });
    } finally {
      setCreatingJudge(false);
    }
  };

  const handleEvaluatorAction = async (evaluatorId: string, action: string, extra?: any) => {
    try {
      setEvaluatorMsg(null);
      const res = await fetch(`/api/events/${event._id}/evaluation/evaluators`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ evaluatorId, action, ...extra }),
      });

      const data = await res.json();
      if (!res.ok) {
        setEvaluatorMsg({ type: "error", text: data.error || "Action failed" });
        return;
      }

      setEvaluatorMsg({ type: "success", text: data.message });
      await fetchEvaluators();
    } catch (e) {
      console.error("Evaluator action error:", e);
    }
  };

  const handleDeleteEvaluator = async (evaluatorId: string, name: string) => {
    if (!confirm(`Are you sure you want to delete evaluator "${name}"?`)) return;
    try {
      const res = await fetch(`/api/events/${event._id}/evaluation/evaluators?evaluatorId=${evaluatorId}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (res.ok) {
        setEvaluatorMsg({ type: "success", text: data.message });
        await fetchEvaluators();
      }
    } catch (e) {
      console.error("Delete evaluator error:", e);
    }
  };

  // Helper to copy text to clipboard
  const copyToClipboard = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedCode(id);
    setTimeout(() => setCopiedCode(null), 2000);
  };

  // --- Handlers for Results / Leaderboard ---
  const handleDeclareWinners = async (topCount = 3) => {
    if (!confirm(`Are you sure you want to publish the top ${topCount} teams directly as the official event winners?`)) {
      return;
    }

    try {
      setDeclaringWinners(true);
      setResultsMsg(null);

      const res = await fetch(`/api/events/${event._id}/evaluation/results`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ topCount }),
      });

      const data = await res.json();
      if (!res.ok) {
        setResultsMsg({ type: "error", text: data.error || "Failed to publish winners" });
        return;
      }

      setResultsMsg({ type: "success", text: data.message });
    } catch (e) {
      console.error("Declare winners error:", e);
      setResultsMsg({ type: "error", text: "Network error declaring winners." });
    } finally {
      setDeclaringWinners(false);
    }
  };

  // Filtered leaderboard
  const filteredLeaderboard = useMemo(() => {
    return leaderboard.filter((item) => {
      const q = resultsSearch.toLowerCase().trim();
      const matchesSearch =
        !q ||
        item.teamName.toLowerCase().includes(q) ||
        item.candidateName.toLowerCase().includes(q) ||
        item.projectTitle.toLowerCase().includes(q) ||
        item.referenceId.toLowerCase().includes(q);

      const matchesTrack = resultsTrackFilter === "all" || item.trackPreference === resultsTrackFilter;

      return matchesSearch && matchesTrack;
    });
  }, [leaderboard, resultsSearch, resultsTrackFilter]);

  // Distinct tracks on leaderboard
  const distinctLeaderboardTracks = useMemo(() => {
    const set = new Set<string>();
    for (const item of leaderboard) {
      if (item.trackPreference) set.add(item.trackPreference);
    }
    return Array.from(set);
  }, [leaderboard]);

  return (
    <div className="modal-overlay gfz-eval-modal-overlay" onClick={onClose}>
      <div
        className="modal-panel gfz-eval-modal-panel"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="gfz-eval-modal-header">
          <div className="gfz-eval-title-wrap">
            <div className="gfz-eval-title-text">
              <h2 className="gfz-eval-modal-title">Evaluation Control Center</h2>
              <span className="gfz-eval-modal-subtitle">{event.title}</span>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="gfz-eval-close-btn"
            aria-label="Close modal"
          >
            ×
          </button>
        </div>

        {/* Modal Tab Bar */}
        <div className="gfz-eval-tabs-bar" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "criteria"}
            onClick={() => setActiveTab("criteria")}
            className={`gfz-eval-tab ${activeTab === "criteria" ? "active" : ""}`}
          >
            <span>Criteria &amp; Rubrics</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "evaluators"}
            onClick={() => setActiveTab("evaluators")}
            className={`gfz-eval-tab ${activeTab === "evaluators" ? "active" : ""}`}
          >
            <span>Temporary IDs</span>
            <span className="gfz-eval-tab-badge">
              {evaluators.length} {evaluators.length === 1 ? "Judge" : "Judges"}
            </span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "results"}
            onClick={() => setActiveTab("results")}
            className={`gfz-eval-tab ${activeTab === "results" ? "active" : ""}`}
          >
            <span>Live Scoreboard</span>
            <span className="gfz-eval-tab-badge">
              {leaderboard.filter((t) => t.evaluatorCount > 0).length} Scored
            </span>
          </button>
        </div>

        {/* Modal Body */}
        <div className="gfz-eval-modal-body">
          {/* ================================================================= */}
          {/* TAB 1: HOW TO EVALUATE (CRITERIA & RUBRICS)                       */}
          {/* ================================================================= */}
          {activeTab === "criteria" && (
            <div>
              {configLoading ? (
                <div style={{ textAlign: "center", padding: "3rem" }}>
                  <div className="eval-spinner" />
                  <p style={{ marginTop: "1rem", color: "#94a3b8" }}>Loading evaluation criteria...</p>
                </div>
              ) : (
                <div style={{ display: "flex", flexDirection: "column", gap: "1.25rem" }}>
                  {configMsg && (
                    <div className={`eval-alert ${configMsg.type === "success" ? "eval-alert-success" : "eval-alert-danger"}`}>
                      <span>{configMsg.text}</span>
                    </div>
                  )}

                  {/* Enable Switch & Total Marks banner */}
                  <div className="eval-criteria-banner">
                    <div className="eval-toggle-wrap">
                      <input
                        type="checkbox"
                        id="evalEnabledToggle"
                        checked={evalEnabled}
                        onChange={(e) => setEvalEnabled(e.target.checked)}
                        disabled={isReadOnly}
                        className="eval-checkbox"
                      />
                      <label htmlFor="evalEnabledToggle" className="eval-toggle-label">
                        <span className="eval-toggle-title">
                          Enable Evaluation for this Event
 </span>
                        <span className="eval-toggle-desc">
                          Allow judges to authenticate using temporary IDs and submit evaluations
 </span>
                      </label>
                    </div>

                    <div className="eval-total-marks-card">
                      <span className="eval-total-marks-label">Total Rubric Marks</span>
                      <strong className="eval-total-marks-val">{totalMaxMarks} pts</strong>
                    </div>
                  </div>

                  {/* Evaluation Instructions */}
                  <div>
                    <label style={{ display: "block", fontSize: "0.82rem", fontWeight: 700, color: "#cbd5e1", marginBottom: "0.4rem" }}>
                      Judging Guidelines &amp; Instructions for Evaluators:
                    </label>
                    <textarea
                      rows={2}
                      value={instructions}
                      onChange={(e) => setInstructions(e.target.value)}
                      disabled={isReadOnly}
                      placeholder="Enter guidelines, instructions, or focus areas visible to judges at the top of their scoring sheet..."
                      className="eval-textarea"
                    />
                  </div>

                  {/* Criteria List */}
                  <div>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "0.75rem", flexWrap: "wrap", gap: "8px" }}>
                      <div>
                        <h3 style={{ fontSize: "0.95rem", fontWeight: 800, color: "#f8fafc", margin: 0 }}>
                          Evaluation Criteria ({criteria.length})
                        </h3>
                      </div>

                      {!isReadOnly && (
                        <button
                          type="button"
                          onClick={handleAddCriterion}
                          className="btn btn-ghost btn-sm"
                          style={{ borderColor: "#b4f046", color: "#b4f046" }}
                        >
                          + Add Criterion
                        </button>
                      )}
                    </div>

                    <div style={{ display: "flex", flexDirection: "column", gap: "0.75rem" }}>
                      {criteria.map((crit, idx) => (
                        <div key={crit.id || idx} className="eval-criterion-row">
                          <span className="eval-criterion-num-badge">
                            {idx + 1}
 </span>

                          <div className="eval-criterion-inputs-grid">
                            <div className="eval-crit-name-col">
                              <label className="eval-input-sublabel">Criterion Name</label>
                              <input
                                type="text"
                                value={crit.name}
                                onChange={(e) => handleUpdateCriterion(idx, "name", e.target.value)}
                                disabled={isReadOnly}
                                placeholder="Criterion Name (e.g. Technical Depth)"
                                className="eval-input"
                                style={{ fontWeight: 700 }}
                              />
                            </div>

                            <div className="eval-crit-points-col">
                              <label className="eval-input-sublabel">Max Marks</label>
                              <div className="eval-points-input-wrap">
                                <input
                                  type="number"
                                  min={1}
                                  max={1000}
                                  value={crit.maxMarks}
                                  onChange={(e) => handleUpdateCriterion(idx, "maxMarks", Number(e.target.value))}
                                  disabled={isReadOnly}
                                  className="eval-input eval-points-input"
                                />
                                <span className="eval-points-suffix">pts</span>
                              </div>
                            </div>

                            <div className="eval-crit-desc-col">
                              <label className="eval-input-sublabel">Guidance notes for judges</label>
                              <input
                                type="text"
                                value={crit.description || ""}
                                onChange={(e) => handleUpdateCriterion(idx, "description", e.target.value)}
                                disabled={isReadOnly}
                                placeholder="Description / Guidance notes for judges..."
                                className="eval-input"
                                style={{ fontSize: "0.82rem", background: "rgba(13, 17, 15, 0.6)" }}
                              />
                            </div>
                          </div>

                          {!isReadOnly && (
                            <button
                              type="button"
                              onClick={() => handleDeleteCriterion(idx)}
                              className="eval-crit-delete-btn"
                              title="Delete criterion"
                              aria-label="Delete criterion"
                            >
                              <svg
                                width="15"
                                height="15"
                                viewBox="0 0 24 24"
                                fill="none"
                                stroke="currentColor"
                                strokeWidth="2"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                aria-hidden="true"
                              >
                                <polyline points="3 6 5 6 21 6" />
                                <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
                              </svg>
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Save Button */}
                  {!isReadOnly && (
                    <div style={{ display: "flex", justifyContent: "flex-end", marginTop: "1rem" }}>
                      <button
                        type="button"
                        onClick={handleSaveConfig}
                        disabled={configSaving}
                        className="btn btn-primary"
                        style={{ padding: "10px 24px", fontSize: "0.92rem", fontWeight: 700 }}
                      >
                        {configSaving ? "Saving Configuration..." : "Save Evaluation Settings"}
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* ================================================================= */}
          {/* TAB 2: TEMPORARY EVALUATOR IDs (JUDGES ACCESS)                    */}
          {/* ================================================================= */}
          {activeTab === "evaluators" && (
            <div>
              {evaluatorMsg && (
                <div className={`eval-alert ${evaluatorMsg.type === "success" ? "eval-alert-success" : "eval-alert-danger"}`}>
                  <span>{evaluatorMsg.text}</span>
                </div>
              )}

              {/* Action Toolbar */}
              <div className="eval-judges-header-bar">
                <div>
                  <h3 className="eval-section-title">
                    Temporary Evaluator Passcodes
                  </h3>
                  <p className="eval-section-subtitle">
                    Generate secure temporary IDs for judges to evaluate teams on mobile or desktop
                  </p>
                </div>

                {!isReadOnly && (
                  <button
                    type="button"
                    onClick={() => setCreateFormOpen((prev) => !prev)}
                    className="btn btn-primary btn-sm"
                    style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}
                  >
                    <span>{createFormOpen ? "Close Form" : "+ Create Temporary ID"}</span>
                  </button>
                )}
              </div>

              {/* Create Evaluator Form Panel */}
              {createFormOpen && !isReadOnly && (
                <form
                  onSubmit={handleCreateEvaluator}
                  style={{
                    background: "rgba(22, 27, 24, 0.92)",
                    border: "1px solid rgba(180, 240, 70, 0.28)",
                    borderRadius: "10px",
                    padding: "1.25rem",
                    marginBottom: "1.25rem",
                  }}
                >
                  <h4 style={{ fontSize: "0.9rem", fontWeight: 700, color: "#f8fafc", margin: "0 0 0.85rem" }}>
                    Generate New Temporary Evaluator Access
                  </h4>

                  <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: "10px" }}>
                    <div>
                      <label style={{ display: "block", fontSize: "0.75rem", fontWeight: 700, color: "#cbd5e1", marginBottom: "4px" }}>
                        Judge / Evaluator Name *
                      </label>
                      <input
                        type="text"
                        required
                        placeholder="e.g. Dr. Rajesh Kumar, Judge Priya"
                        value={newJudgeName}
                        onChange={(e) => setNewJudgeName(e.target.value)}
                        className="eval-input"
                      />
                    </div>

                    <div>
                      <label style={{ display: "block", fontSize: "0.75rem", fontWeight: 700, color: "#cbd5e1", marginBottom: "4px" }}>
                        Evaluator Email (OTP Verification) *
                      </label>
                      <input
                        type="email"
                        required
                        placeholder="judge@example.com"
                        value={newJudgeEmail}
                        onChange={(e) => setNewJudgeEmail(e.target.value)}
                        className="eval-input"
                      />
                    </div>

                    <div>
                      <label style={{ display: "block", fontSize: "0.75rem", fontWeight: 700, color: "#cbd5e1", marginBottom: "4px" }}>
                        Designation / Role
                      </label>
                      <input
                        type="text"
                        placeholder="e.g. Technical Judge, Design Jury"
                        value={newJudgeRole}
                        onChange={(e) => setNewJudgeRole(e.target.value)}
                        className="eval-input"
                      />
                    </div>

                    <div>
                      <label style={{ display: "block", fontSize: "0.75rem", fontWeight: 700, color: "#cbd5e1", marginBottom: "4px" }}>
                        Passcode Validity
                      </label>
                      <select
                        value={newJudgeDuration}
                        onChange={(e) => setNewJudgeDuration(Number(e.target.value))}
                        className="eval-select"
                      >
                        <option value={12}>12 Hours</option>
                        <option value={24}>24 Hours (1 Day)</option>
                        <option value={48}>48 Hours (2 Days - Recommended)</option>
                        <option value={72}>72 Hours (3 Days)</option>
                        <option value={168}>7 Days (1 Week)</option>
                      </select>
                    </div>

                    <div>
                      <label style={{ display: "block", fontSize: "0.75rem", fontWeight: 700, color: "#cbd5e1", marginBottom: "4px" }}>
                        Assigned Track (Optional)
                      </label>
                      <input
                        type="text"
                        placeholder="Leave blank for All Tracks"
                        value={newJudgeTrack}
                        onChange={(e) => setNewJudgeTrack(e.target.value)}
                        className="eval-input"
                      />
                    </div>
                  </div>

                  <div style={{ display: "flex", justifyContent: "flex-end", gap: "8px", marginTop: "1rem" }}>
                    <button
                      type="button"
                      onClick={() => setCreateFormOpen(false)}
                      className="btn btn-ghost btn-sm"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={creatingJudge}
                      className="btn btn-primary btn-sm"
                    >
                      {creatingJudge ? "Generating ID..." : "Generate Passcode"}
                    </button>
                  </div>
                </form>
              )}

              {/* Evaluators List */}
              {evaluatorsLoading ? (
                <div style={{ textAlign: "center", padding: "2rem" }}>
                  <div className="eval-spinner" />
                  <p style={{ marginTop: "0.75rem", color: "#94a3b8" }}>Loading evaluators...</p>
                </div>
              ) : evaluators.length === 0 ? (
                <div className="eval-empty-state">
                  
                  <h4 style={{ fontSize: "1rem", fontWeight: 700, color: "#f8fafc", margin: "0.5rem 0 0.25rem" }}>
                    No Temporary Evaluator IDs Generated
                  </h4>
                  <p style={{ fontSize: "0.8rem", color: "#94a3b8", margin: 0 }}>
                    Click &ldquo;+ Create Temporary ID&rdquo; above to generate access codes for your judging panel.
                  </p>
                </div>
              ) : (
                <div style={{ display: "flex", flexDirection: "column", gap: "0.75rem" }}>
                  {evaluators.map((ev) => {
                    const directUrl = `${window.location.origin}/evaluate?code=${ev.accessCode}`;
                    return (
                      <div key={ev._id} className="eval-judge-card">
                        <div className="eval-judge-card-top">
                          <div className="eval-judge-info">
                            <div className="eval-judge-title-row">
                              <h4 className="eval-judge-name">{ev.name}</h4>
                              <span className="eval-judge-role-badge">{ev.role}</span>
                              {ev.assignedTrack && (
                                <span className="eval-judge-track-badge">Track: {ev.assignedTrack}</span>
                              )}
                              {ev.email ? (
                                <span
                                  style={{
                                    fontSize: "0.68rem",
                                    fontWeight: 700,
                                    padding: "2px 8px",
                                    borderRadius: "9999px",
                                    background: ev.emailVerified ? "rgba(180, 240, 70, 0.14)" : "rgba(231, 216, 168, 0.14)",
                                    color: ev.emailVerified ? "#b4f046" : "#e7d8a8",
                                    border: ev.emailVerified
                                      ? "1px solid rgba(180, 240, 70, 0.35)"
                                      : "1px solid rgba(231, 216, 168, 0.35)",
                                  }}
                                >
                                  {ev.emailVerified ? "Email Verified" : "OTP Required"}
 </span>
                              ) : (
                                <span
                                  style={{
                                    fontSize: "0.68rem",
                                    fontWeight: 700,
                                    padding: "2px 8px",
                                    borderRadius: "9999px",
                                    background: "rgba(231, 216, 168, 0.14)",
                                    color: "#e7d8a8",
                                    border: "1px solid rgba(231, 216, 168, 0.35)",
                                  }}
                                >
                                  No Email Set
 </span>
                              )}
                            </div>
                            <span className="eval-judge-expiry">
                              {ev.email ? `${ev.email} · ` : ""}
                              Expires: {new Date(ev.expiresAt).toLocaleString()}
                              {ev.lastAccessedAt ? ` · Last active: ${new Date(ev.lastAccessedAt).toLocaleTimeString()}` : " · Not yet accessed"}
 </span>
                            {!isReadOnly && editingEmailId === ev._id && (
                              <div style={{ display: "flex", gap: "6px", marginTop: "8px", flexWrap: "wrap", alignItems: "center" }}>
                                <input
                                  type="email"
                                  value={editingEmailVal}
                                  onChange={(e) => setEditingEmailVal(e.target.value)}
                                  placeholder="judge@example.com"
                                  className="eval-input"
                                  style={{ maxWidth: "240px", padding: "6px 10px", fontSize: "0.8rem" }}
                                />
                                <button
                                  type="button"
                                  onClick={async () => {
                                    await handleEvaluatorAction(ev._id, "update_email", { email: editingEmailVal });
                                    setEditingEmailId(null);
                                  }}
                                  className="btn btn-primary btn-sm eval-btn-xs"
                                >
 Save Email
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setEditingEmailId(null)}
                                  className="btn btn-ghost btn-sm eval-btn-xs"
                                >
                                  Cancel
                                </button>
                              </div>
                            )}
                          </div>

                          <div className="eval-judge-status-group">
                            <span className={`eval-status-chip eval-status-${ev.status}`}>
                              {ev.status === "active" ? "● Active" : ev.status === "revoked" ? "Revoked" : "⏳ Expired"}
 </span>
                            <span className="eval-scored-chip">
                              {ev.evaluatedCount} / {ev.totalTeams} Teams Scored
 </span>
                          </div>
                        </div>

                        {/* Passcode & Actions */}
                        <div className="eval-judge-passcode-bar">
                          <div className="eval-passcode-box">
                            <span className="eval-passcode-label">Passcode:</span>
                            <code className="eval-passcode-val">{ev.accessCode}</code>
                          </div>

                          <div className="eval-judge-actions-wrap">
                            <button
                              type="button"
                              onClick={() => copyToClipboard(ev.accessCode, `code-${ev._id}`)}
                              className="btn btn-ghost btn-sm eval-btn-xs"
                            >
                              {copiedCode === `code-${ev._id}` ? "Copied" : "Copy Code"}
                            </button>

                            <button
                              type="button"
                              onClick={() => copyToClipboard(directUrl, `link-${ev._id}`)}
                              className="btn btn-ghost btn-sm eval-btn-xs eval-btn-link-action"
                            >
                              {copiedCode === `link-${ev._id}` ? "Copied Link" : "Direct Link"}
                            </button>

                            {!isReadOnly && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingEmailId(ev._id);
                                    setEditingEmailVal(ev.email || "");
                                  }}
                                  className="btn btn-ghost btn-sm eval-btn-xs"
                                  title="Set or update evaluator email for OTP verification"
                                >
                                  {ev.email ? "Edit Email" : "Add Email"}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleEvaluatorAction(ev._id, "extend_time", { hours: 24 })}
                                  className="btn btn-ghost btn-sm eval-btn-xs"
                                  title="Extend validity by 24 hours"
                                >
                                  +24h
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleEvaluatorAction(ev._id, "toggle_status")}
                                  className={`btn btn-ghost btn-sm eval-btn-xs ${ev.status === "active" ? "eval-btn-danger-text" : "eval-btn-success-text"}`}
                                >
                                  {ev.status === "active" ? "Revoke" : "Activate"}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleDeleteEvaluator(ev._id, ev.name)}
                                  className="btn btn-ghost btn-sm eval-btn-xs eval-btn-danger-text"
                                  title="Delete evaluator"
                                >
                                  Delete
                                </button>
                              </>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* ================================================================= */}
          {/* TAB 3: LIVE SCOREBOARD & LEADERBOARD                              */}
          {/* ================================================================= */}
          {activeTab === "results" && (
            <div>
              {resultsMsg && (
                <div className={`eval-alert ${resultsMsg.type === "success" ? "eval-alert-success" : "eval-alert-danger"}`}>
                  <span>{resultsMsg.text}</span>
                </div>
              )}

              {/* Public Results Publishing Control Banner */}
              <div className={`eval-public-banner ${publishResults ? "eval-public-banner-live" : "eval-public-banner-private"}`}>
                <div className="eval-public-header">
                  <div className="eval-public-title-area">
                    <div style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "6px", flexWrap: "wrap" }}>
                      <span
                        className="eval-public-status-badge"
                        style={{
                          background: publishResults ? "rgba(180, 240, 70, 0.2)" : "rgba(231, 216, 168, 0.2)",
                          color: publishResults ? "#b4f046" : "#e7d8a8",
                          border: publishResults ? "1px solid rgba(180, 240, 70, 0.4)" : "1px solid rgba(231, 216, 168, 0.4)",
                        }}
                      >
                        {publishResults ? "● Publicly Published & Live" : "Private / Unpublished"}
 </span>
                      {publishedAt && publishResults && (
                        <span style={{ fontSize: "0.75rem", color: "#94a3b8" }}>
 Published {new Date(publishedAt).toLocaleDateString()} at {new Date(publishedAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
 </span>
                      )}
                    </div>

                    <h3 className="eval-public-title">
                      {publishResults
                        ? "Official Results Are Live on Public Website"
                        : "Publish Official Results to Hackathon Website"}
                    </h3>

                    {/* Additional options for public results */}
                    <div className="eval-public-options">
                      <label style={{ display: "inline-flex", alignItems: "center", gap: "7px", cursor: "pointer", fontSize: "0.8rem", color: "#e2e8f0" }}>
                        <input
                          type="checkbox"
                          checked={showDetailedScores}
                          onChange={(e) => {
                            setShowDetailedScores(e.target.checked);
                            handleSavePublicSettings();
                          }}
                          style={{ cursor: "pointer", width: "15px", height: "15px", accentColor: "#b4f046" }}
                        />
                        <span>Show criteria breakdown &amp; marks to users</span>
                      </label>

                      <div style={{ display: "flex", alignItems: "center", gap: "6px", flex: 1, minWidth: "200px" }}>
                        <input
                          type="text"
                          placeholder="Optional announcement banner (e.g. Certificates dispatched to emails)..."
                          value={publicNotice}
                          onChange={(e) => setPublicNotice(e.target.value)}
                          onBlur={handleSavePublicSettings}
                          className="eval-input"
                          style={{ fontSize: "0.78rem", padding: "5px 10px", flex: 1 }}
                        />
                        {savingNotice && <span style={{ fontSize: "0.72rem", color: "#94a3b8" }}>Saving...</span>}
                      </div>
                    </div>
                  </div>

                  {/* Action buttons */}
                  <div className="eval-public-actions">
                    {publishResults && (
                      <>
                        <a
                          href={`${PUBLIC_SITE_URL}/events/${event.slug}?tab=results`}
                          target="_blank"
                          rel="noreferrer"
                          className="btn btn-ghost btn-sm"
                          style={{
                            display: "inline-flex",
                            alignItems: "center",
                            gap: "6px",
                            color: "#b4f046",
                            borderColor: "rgba(180, 240, 70, 0.36)",
                            background: "rgba(180, 240, 70, 0.08)",
                            fontSize: "0.8rem",
                            fontWeight: 700,
                          }}
                        >
                          <span>View Public Results ↗</span>
                        </a>

                        <button
                          type="button"
                          onClick={() => copyToClipboard(`${PUBLIC_SITE_URL}/events/${event.slug}?tab=results`, "pub-results-link")}
                          className="btn btn-ghost btn-sm"
                          style={{ fontSize: "0.8rem" }}
                        >
                          {copiedCode === "pub-results-link" ? "Copied Link!" : "Copy Public Link"}
                        </button>
                      </>
                    )}

                    {!isReadOnly && (
                      <button
                        type="button"
                        onClick={() => handleTogglePublishResults(!publishResults)}
                        disabled={publishingResults}
                        className="btn btn-primary btn-sm"
                        style={{
                          fontSize: "0.84rem",
                          fontWeight: 800,
                          padding: "8px 16px",
                          background: publishResults
                            ? "rgba(239, 68, 68, 0.2)"
                            : "#b4f046",
                          color: publishResults ? "#f87171" : "#0d110f",
                          borderColor: publishResults ? "rgba(239, 68, 68, 0.4)" : "#b4f046",
                        }}
                      >
                        {publishingResults
                          ? "Updating..."
                          : publishResults
                          ? "Unpublish Results"
                          : "Publish Results to Public Website"}
                      </button>
                    )}
                  </div>
                </div>
              </div>

              {/* Leaderboard Toolbar */}
              <div className="eval-leaderboard-toolbar">
                <div style={{ display: "flex", gap: "8px", alignItems: "center", flex: 1, minWidth: "220px", flexWrap: "wrap" }}>
                  <input
                    type="text"
                    placeholder="Search leaderboard by team, leader, or project..."
                    value={resultsSearch}
                    onChange={(e) => setResultsSearch(e.target.value)}
                    className="eval-input"
                    style={{ fontSize: "0.82rem", padding: "7px 12px", flex: 1, minWidth: "180px" }}
                  />

                  {distinctLeaderboardTracks.length > 1 && (
                    <select
                      value={resultsTrackFilter}
                      onChange={(e) => setResultsTrackFilter(e.target.value)}
                      className="eval-select"
                      style={{ width: "auto" }}
                    >
                      <option value="all">All Tracks</option>
                      {distinctLeaderboardTracks.map((tr) => (
                        <option key={tr} value={tr}>
                          {tr}
                        </option>
                      ))}
                    </select>
                  )}
                </div>

                <div style={{ display: "flex", gap: "8px", alignItems: "center", flexWrap: "wrap" }}>
                  {/* CSV Export */}
                  <a
                    href={`/api/events/${event._id}/evaluation/results?format=csv`}
                    download
                    className="btn btn-ghost btn-sm"
                    style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}
                  >
                    <span>Export CSV</span>
                  </a>

                  {/* Declare winners button */}
                  {!isReadOnly && leaderboard.some((t) => t.evaluatorCount > 0) && (
                    <button
                      type="button"
                      onClick={() => handleDeclareWinners(3)}
                      disabled={declaringWinners}
                      className="btn btn-primary btn-sm"
                      style={{ display: "inline-flex", alignItems: "center", gap: "6px", background: "linear-gradient(135deg, #e7d8a8 0%, #e7d8a8 100%)", color: "#000", fontWeight: 800 }}
                    >
                      <span>{declaringWinners ? "Publishing..." : "Declare Top 3 as Winners"}</span>
                    </button>
                  )}
                </div>
              </div>

              {/* Table / Scorecard Matrix */}
              {resultsLoading ? (
                <div style={{ textAlign: "center", padding: "3rem" }}>
                  <div className="eval-spinner" />
                  <p style={{ marginTop: "0.75rem", color: "#94a3b8" }}>Calculating live score standings...</p>
                </div>
              ) : filteredLeaderboard.length === 0 ? (
                <div className="eval-empty-state">
                  
                  <h4 style={{ fontSize: "1rem", fontWeight: 700, color: "#f8fafc", margin: "0.5rem 0 0.25rem" }}>
                    No Teams Evaluated Yet
                  </h4>
                  <p style={{ fontSize: "0.8rem", color: "#94a3b8", margin: 0 }}>
                    As judges submit marks using their temporary access passcodes, live rankings will appear here automatically.
                  </p>
                </div>
              ) : (
                <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                  {filteredLeaderboard.map((item, idx) => {
                    const isExpanded = expandedTeamId === item.registrationId;
                    const hasScores = item.evaluatorCount > 0;
                    const rankMedal = idx === 0 ? "1st" : idx === 1 ? "2nd" : idx === 2 ? "3rd" : `#${idx + 1}`;

                    return (
                      <div
                        key={item.registrationId}
                        className="eval-leaderboard-card"
                        style={{
                          background: hasScores ? "rgba(22, 27, 24, 0.82)" : "rgba(18, 23, 20, 0.5)",
                          borderColor: idx < 3 && hasScores ? "rgba(231, 216, 168, 0.35)" : "rgba(255, 255, 255, 0.08)",
                        }}
                      >
                        {/* Main Summary Row */}
                        <div
                          className="eval-leaderboard-card-main"
                          style={{ cursor: hasScores ? "pointer" : "default" }}
                          onClick={() => hasScores && setExpandedTeamId(isExpanded ? null : item.registrationId)}
                        >
                          <div className="eval-leaderboard-left">
                            <span className={`eval-rank-badge ${idx < 3 ? "eval-rank-top" : ""}`}>
                              {rankMedal}
 </span>

                            <div className="eval-team-meta">
                              <div className="eval-team-title-row">
                                <strong className="eval-team-title">{item.teamName}</strong>
                                <span className="eval-track-badge">{item.trackPreference}</span>
                                {item.prizeNominations > 0 && (
                                  <span className="eval-prize-badge">
                                    ⭐ {item.prizeNominations} Prize Nominations
 </span>
                                )}
                              </div>
                              <p className="eval-team-subinfo">
                                {item.projectTitle} · Lead: <span>{item.candidateName}</span>
                              </p>
                            </div>
                          </div>

                          {/* Scores & Progress */}
                          <div className="eval-leaderboard-right">
                            <div className="eval-score-metric">
                              {hasScores ? (
                                <>
                                  <div className="eval-score-nums">
                                    <span className="eval-score-big">{item.avgTotalScore}</span>
                                    <span className="eval-score-max"> / {item.maxPossibleScore}</span>
                                  </div>
                                  <span className="eval-score-percent">({item.avgPercentage}%)</span>
                                </>
                              ) : (
                                <span className="eval-score-pending">Pending Evaluation</span>
                              )}
                            </div>

                            <span className="eval-jury-count-badge">
                              {item.evaluatorCount} Jury {item.evaluatorCount === 1 ? "Score" : "Scores"}
 </span>

                            {hasScores && (
                              <span className="eval-breakdown-indicator">
                                {isExpanded ? "▲ Hide" : "▼ Breakdown"}
 </span>
                            )}
                          </div>
                        </div>

                        {/* Expanded Evaluator Breakdown */}
                        {isExpanded && item.evaluations.length > 0 && (
                          <div
                            style={{
                              padding: "1rem",
                              background: "rgba(13, 17, 15, 0.8)",
                              borderTop: "1px solid rgba(255, 255, 255, 0.06)",
                              display: "flex",
                              flexDirection: "column",
                              gap: "8px",
                            }}
                          >
                            <span style={{ fontSize: "0.75rem", fontWeight: 700, color: "#94a3b8", textTransform: "uppercase" }}>
                              Individual Jury Submissions:
 </span>

                            {item.evaluations.map((ev, i) => (
                              <div
                                key={i}
                                style={{
                                  padding: "8px 12px",
                                  borderRadius: "6px",
                                  background: "rgba(22, 27, 24, 0.78)",
                                  border: "1px solid rgba(255, 255, 255, 0.06)",
                                  display: "flex",
                                  flexDirection: "column",
                                  gap: "4px",
                                }}
                              >
                                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "6px" }}>
                                  <strong style={{ fontSize: "0.85rem", color: "#f8fafc" }}>
                                    {ev.evaluatorName} (ID: {ev.evaluatorCode})
 </strong>
                                  <span style={{ fontSize: "0.88rem", fontWeight: 800, color: "#b4f046" }}>
                                    {ev.totalScore} pts ({ev.percentage}%)
 </span>
                                </div>

                                {/* Criteria chips */}
                                <div style={{ display: "flex", gap: "6px", flexWrap: "wrap", marginTop: "4px" }}>
                                  {ev.scores.map((sc, sci) => (
                                    <span
                                      key={sci}
                                      style={{
                                        fontSize: "0.72rem",
                                        padding: "2px 6px",
                                        borderRadius: "4px",
                                        background: "rgba(255, 255, 255, 0.05)",
                                        color: "#cbd5e1",
                                      }}
                                    >
                                      {sc.criterionName}: <strong>{sc.score}/{sc.maxMarks}</strong>
 </span>
                                  ))}
                                </div>

                                {ev.generalFeedback && (
                                  <p style={{ fontSize: "0.78rem", color: "#94a3b8", margin: "4px 0 0", fontStyle: "italic" }}>
                                    &ldquo;{ev.generalFeedback}&rdquo;
                                  </p>
                                )}
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
