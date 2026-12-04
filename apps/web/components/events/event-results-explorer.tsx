"use client";

import { useState, useEffect, useMemo, useCallback } from "react";
import type { EventData } from "./dynamic-registration-form";

type CriteriaScore = {
  name: string;
  maxMarks: number;
  avgScore: number;
};

type LeaderboardEntry = {
  registrationId: string;
  referenceId?: string;
  teamName: string;
  leaderName: string;
  isTeam: boolean;
  teamSize: number;
  teammates: Array<{ name: string; role?: string; college?: string }>;
  projectTitle: string;
  problemStatement?: string;
  trackPreference: string;
  githubUrl?: string;
  evaluatorCount: number;
  avgTotalScore: number;
  avgPercentage: number;
  maxPossibleScore: number;
  criteriaAverages?: Record<string, CriteriaScore>;
  juryFeedback?: string[];
  winnerBadge?: string | null;
  prizeWon?: string | null;
  rank: number | string;
};

type ResultsResponse = {
  published: boolean;
  publishedAt?: string | null;
  eventTitle?: string;
  eventSlug?: string;
  publicNotice?: string;
  showDetailedScores?: boolean;
  totalTeams?: number;
  evaluatedTeamsCount?: number;
  criteria?: Array<{ id: string; name: string; maxMarks: number; description?: string }>;
  podium?: LeaderboardEntry[];
  results?: LeaderboardEntry[];
  allTracks?: string[];
  message?: string;
};

export function EventResultsExplorer({
  event,
  onSwitchTab,
}: {
  event: EventData;
  onSwitchTab?: (tab: string) => void;
}) {
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<ResultsResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedTrack, setSelectedTrack] = useState("all");
  const [expandedTeamId, setExpandedTeamId] = useState<string | null>(null);
  const [copiedShareId, setCopiedShareId] = useState<string | null>(null);

  // Fetch results from public API
  const fetchResults = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await fetch(`/api/events/${event.slug}/results`);
      const json: ResultsResponse = await res.json();
      if (!res.ok) {
        setError(json.message || "Failed to load hackathon results.");
      } else {
        setData(json);
      }
    } catch (e: unknown) {
      console.error("Failed to fetch results:", e);
      setError("Network error while retrieving hackathon results.");
    } finally {
      setLoading(false);
    }
  }, [event.slug]);

  useEffect(() => {
    let cancelled = false;
    fetch(`/api/events/${event.slug}/results`)
      .then(async (res) => {
        const json: ResultsResponse = await res.json();
        if (cancelled) return;
        if (!res.ok) {
          setError(json.message || "Failed to load hackathon results.");
        } else {
          setError(null);
          setData(json);
        }
      })
      .catch((e: unknown) => {
        if (cancelled) return;
        console.error("Failed to fetch results:", e);
        setError("Network error while retrieving hackathon results.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [event.slug]);

  // Client-side filtering for immediate feedback
  const filteredResults = useMemo(() => {
    if (!data?.results) return [];
    let list = data.results;

    if (selectedTrack !== "all") {
      list = list.filter(
        (t) => t.trackPreference.toLowerCase() === selectedTrack.toLowerCase(),
      );
    }

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      list = list.filter((t) => {
        const teamMatch = t.teamName.toLowerCase().includes(q);
        const leaderMatch = t.leaderName.toLowerCase().includes(q);
        const refMatch = t.referenceId?.toLowerCase().includes(q);
        const projMatch = t.projectTitle?.toLowerCase().includes(q);
        const teammateMatch = t.teammates?.some((m) =>
          m.name.toLowerCase().includes(q),
        );
        return teamMatch || leaderMatch || refMatch || projMatch || teammateMatch;
      });
    }

    return list;
  }, [data?.results, selectedTrack, searchQuery]);

  // Handle copying result share link
  const handleCopyShare = (entry: LeaderboardEntry) => {
    if (typeof window === "undefined") return;
    const url = `${window.location.origin}/events/${event.slug}?tab=results&query=${encodeURIComponent(
      entry.teamName,
    )}`;
    navigator.clipboard.writeText(url);
    setCopiedShareId(entry.registrationId);
    setTimeout(() => setCopiedShareId(null), 2500);
  };

  // Loading state
  if (loading) {
    return (
      <div
        style={{
          background: "rgba(22, 27, 24, 0.78)",
          border: "1px solid rgba(255, 255, 255, 0.08)",
          borderRadius: "18px",
          padding: "3.5rem 1.5rem",
          textAlign: "center",
        }}
      >
        <div
          style={{
            width: "42px",
            height: "42px",
            border: "3px solid rgba(180, 240, 70, 0.18)",
            borderTopColor: "#b4f046",
            borderRadius: "50%",
            animation: "gfz-spin 0.8s linear infinite",
            margin: "0 auto 1.25rem",
          }}
        />
        <h4 style={{ fontSize: "1.1rem", fontWeight: 700, color: "#f8fafc", margin: 0 }}>
          Retrieving Official Scorecards &amp; Leaderboard...
        </h4>
        <p style={{ fontSize: "0.84rem", color: "#94a3b8", marginTop: "6px" }}>
          Aggregating jury scores and rankings for {event.title}
        </p>
      </div>
    );
  }

  // Error state
  if (error) {
    return (
      <div
        style={{
          background: "rgba(239, 68, 68, 0.1)",
          border: "1px solid rgba(239, 68, 68, 0.3)",
          borderRadius: "16px",
          padding: "2rem",
          textAlign: "center",
        }}
      >
        
        <h4 style={{ fontSize: "1.1rem", fontWeight: 700, color: "#f87171", margin: "0.5rem 0 0.25rem" }}>
          Unable to Load Results
        </h4>
        <p style={{ fontSize: "0.85rem", color: "#cbd5e1" }}>{error}</p>
        <button
          type="button"
          onClick={fetchResults}
          className="btn btn-ghost btn-sm"
          style={{ marginTop: "1rem", borderColor: "rgba(239, 68, 68, 0.4)", color: "#fca5a5" }}
        >
          Try Again
        </button>
      </div>
    );
  }

  // Unpublished State
  if (!data?.published) {
    return (
      <div
        style={{
          background: "linear-gradient(135deg, rgba(22, 27, 24, 0.88), rgba(27, 33, 29, 0.85))",
          border: "1px solid rgba(231, 216, 168, 0.3)",
          borderRadius: "20px",
          padding: "3.5rem 2rem",
          textAlign: "center",
          boxShadow: "0 20px 50px rgba(0, 0, 0, 0.3)",
        }}
      >
        

        <span
          style={{
            display: "inline-block",
            padding: "4px 14px",
            borderRadius: "9999px",
            background: "rgba(231, 216, 168, 0.18)",
            border: "1px solid rgba(231, 216, 168, 0.4)",
            color: "#e7d8a8",
            fontSize: "0.78rem",
            fontWeight: 800,
            textTransform: "uppercase",
            letterSpacing: "0.06em",
            marginBottom: "12px",
          }}
        >
          Jury Deliberation in Progress
 </span>

        <h3 style={{ fontSize: "1.45rem", fontWeight: 800, color: "#f8fafc", margin: "0 0 8px 0" }}>
          Official Results Being Compiled
        </h3>

        <p style={{ fontSize: "0.92rem", color: "#cbd5e1", maxWidth: "560px", margin: "0 auto 1.75rem", lineHeight: 1.6 }}>
          {data?.message ||
            "The hackathon evaluation panel is actively scoring team submissions and reviewing criteria rubrics. Official ranks and individual scorecards will appear here once certified."}
        </p>

        <div style={{ display: "flex", justifyContent: "center", gap: "10px", flexWrap: "wrap" }}>
          {onSwitchTab && (
            <button
              type="button"
              onClick={() => onSwitchTab("overview")}
              className="btn btn-ghost btn-sm"
              style={{ color: "#94a3b8" }}
            >
              &larr; Back to Overview
            </button>
          )}

          <button
            type="button"
            onClick={fetchResults}
            className="btn btn-primary btn-sm"
            style={{ fontWeight: 700 }}
          >
 Check for Updates
          </button>
        </div>
      </div>
    );
  }

  const podium = data.podium || [];
  const allTracks = data.allTracks || [];
  const showDetailed = data.showDetailedScores !== false;
  const isSearchActive = Boolean(searchQuery.trim());

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "1.75rem" }}>
      {/* 1. RESULTS HERO ANNOUNCEMENT BANNER */}
      <div
        style={{
          background: "linear-gradient(135deg, rgba(180, 240, 70, 0.12), rgba(22, 27, 24, 0.96))",
          border: "1px solid rgba(180, 240, 70, 0.34)",
          borderRadius: "20px",
          padding: "1.75rem",
          boxShadow: "0 15px 40px rgba(0, 0, 0, 0.35)",
        }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: "1rem", flexWrap: "wrap" }}>
          <div>
            <div style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "8px", flexWrap: "wrap" }}>
              <span
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "6px",
                  padding: "4px 12px",
                  borderRadius: "9999px",
                  background: "rgba(180, 240, 70, 0.2)",
                  border: "1px solid rgba(180, 240, 70, 0.5)",
                  color: "#b4f046",
                  fontSize: "0.75rem",
                  fontWeight: 800,
                  textTransform: "uppercase",
                  letterSpacing: "0.06em",
                }}
              >
                ● Official Results Certified
 </span>

              {data.publishedAt && (
                <span style={{ fontSize: "0.78rem", color: "#94a3b8" }}>
                  Announced on {new Date(data.publishedAt).toLocaleDateString(undefined, {
                    month: "short",
                    day: "numeric",
                    year: "numeric",
                  })}
 </span>
              )}

              <span
                style={{
                  fontSize: "0.76rem",
                  background: "rgba(255, 255, 255, 0.06)",
                  color: "#e2e8f0",
                  padding: "3px 10px",
                  borderRadius: "6px",
                  fontWeight: 600,
                }}
              >
                {data.evaluatedTeamsCount || data.results?.length || 0} Teams Evaluated
 </span>
            </div>

            <h2 style={{ fontSize: "1.5rem", fontWeight: 800, color: "#f8fafc", margin: "0 0 6px 0" }}>
              Official Hackathon Standings &amp; Scorecards
            </h2>

            <p style={{ fontSize: "0.88rem", color: "#cbd5e1", margin: 0, maxWidth: "680px", lineHeight: 1.5 }}>
              Use the search bar below to look up your team name or participant name. Review your final standing,
              overall score percentage, criteria breakdown, and jury panel remarks.
            </p>
          </div>

          <button
            type="button"
            onClick={() => {
              const el = document.getElementById("search-results-input");
              el?.focus();
            }}
            className="btn btn-primary btn-sm"
            style={{
              fontWeight: 800,
              padding: "8px 16px",
            }}
          >
            Search Your Team
          </button>
        </div>

        {/* Public Notice from Organizer (if configured) */}
        {data.publicNotice && (
          <div
            style={{
              marginTop: "1.25rem",
              padding: "10px 14px",
              borderRadius: "10px",
              background: "rgba(180, 240, 70, 0.1)",
              border: "1px solid rgba(180, 240, 70, 0.32)",
              display: "flex",
              alignItems: "center",
              gap: "10px",
              color: "#7dd3fc",
              fontSize: "0.84rem",
            }}
          >
            
            <span style={{ fontWeight: 500 }}>{data.publicNotice}</span>
          </div>
        )}
      </div>

      {/* 2. PODIUM SHOWCASE (TOP 3 CHAMPIONS) */}
      {podium.length > 0 && !isSearchActive && (
        <div>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "1rem" }}>
            <h3 style={{ fontSize: "1.15rem", fontWeight: 800, color: "#f8fafc", margin: 0, display: "flex", alignItems: "center", gap: "8px" }}>
              
              <span>Podium Champions</span>
            </h3>
            <span style={{ fontSize: "0.78rem", color: "#94a3b8" }}>Top scoring teams across all tracks</span>
          </div>

          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))",
              gap: "1rem",
            }}
          >
            {podium.map((champ) => {
              const rankNum = Number(champ.rank);
              const isFirst = rankNum === 1;
              const isSecond = rankNum === 2;

              const medalEmoji = isFirst ? "1st" : isSecond ? "2nd" : "3rd";
              const rankLabel = isFirst ? "1st Place · Grand Champion" : isSecond ? "2nd Place · Runner-Up" : "3rd Place · 2nd Runner-Up";
              const borderCol = isFirst ? "rgba(231, 216, 168, 0.6)" : isSecond ? "rgba(203, 213, 225, 0.5)" : "rgba(231, 216, 168, 0.5)";
              const bgGradient = isFirst
                ? "linear-gradient(135deg, rgba(231, 216, 168, 0.14), rgba(22, 27, 24, 0.96))"
                : isSecond
                ? "linear-gradient(135deg, rgba(203, 213, 225, 0.1), rgba(22, 27, 24, 0.96))"
                : "linear-gradient(135deg, rgba(231, 216, 168, 0.1), rgba(22, 27, 24, 0.96))";

              return (
                <div
                  key={champ.registrationId}
                  style={{
                    background: bgGradient,
                    border: `1px solid ${borderCol}`,
                    borderRadius: "16px",
                    padding: "1.25rem",
                    display: "flex",
                    flexDirection: "column",
                    justifyContent: "space-between",
                    position: "relative",
                    overflow: "hidden",
                    boxShadow: isFirst ? "0 10px 30px rgba(231, 216, 168, 0.12)" : "0 8px 24px rgba(0, 0, 0, 0.2)",
                  }}
                >
                  <div>
                    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "8px" }}>
                      <span style={{ fontSize: "1.8rem" }}>{medalEmoji}</span>
                      <span
                        style={{
                          fontSize: "0.72rem",
                          fontWeight: 800,
                          textTransform: "uppercase",
                          letterSpacing: "0.05em",
                          padding: "3px 8px",
                          borderRadius: "4px",
                          background: isFirst ? "rgba(231, 216, 168, 0.2)" : "rgba(255, 255, 255, 0.08)",
                          color: isFirst ? "#e7d8a8" : "#e2e8f0",
                        }}
                      >
                        {rankLabel}
 </span>
                    </div>

                    <h4 style={{ fontSize: "1.2rem", fontWeight: 800, color: "#f8fafc", margin: "0 0 4px 0" }}>
                      {champ.teamName}
                    </h4>

                    <p style={{ fontSize: "0.82rem", color: "#b4f046", margin: "0 0 10px 0", fontWeight: 600 }}>
                      {champ.projectTitle}
                    </p>

                    <div style={{ display: "flex", alignItems: "center", gap: "6px", flexWrap: "wrap", marginBottom: "12px" }}>
                      <span style={{ fontSize: "0.72rem", color: "#94a3b8" }}>Lead:</span>
                      <strong style={{ fontSize: "0.76rem", color: "#e2e8f0" }}>{champ.leaderName}</strong>
                      {champ.teammates.length > 0 && (
                        <span style={{ fontSize: "0.72rem", color: "#64748b" }}>
                          +{champ.teammates.length} teammate{champ.teammates.length > 1 ? "s" : ""}
 </span>
                      )}
                    </div>
                  </div>

                  <div style={{ borderTop: "1px solid rgba(255, 255, 255, 0.08)", paddingTop: "10px", display: "flex", justifyContent: "space-between", alignItems: "flex-end" }}>
                    <div>
                      <span style={{ fontSize: "0.68rem", color: "#94a3b8", display: "block", textTransform: "uppercase" }}>
                        Final Score
 </span>
                      <strong style={{ fontSize: "1.25rem", color: isFirst ? "#e7d8a8" : "#f8fafc", fontWeight: 800 }}>
                        {champ.avgTotalScore}
 </strong>
                      <span style={{ fontSize: "0.75rem", color: "#94a3b8", marginLeft: "4px" }}>
                        ({champ.avgPercentage}%)
 </span>
                    </div>

                    <button
                      type="button"
                      onClick={() => setExpandedTeamId(expandedTeamId === champ.registrationId ? null : champ.registrationId)}
                      className="btn btn-ghost btn-sm"
                      style={{ fontSize: "0.74rem", padding: "4px 8px" }}
                    >
                      {expandedTeamId === champ.registrationId ? "Hide Scorecard" : "View Scorecard &rarr;"}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* 3. SEARCH & TRACK FILTER TOOLBAR */}
      <div
        style={{
          background: "rgba(22, 27, 24, 0.88)",
          border: "1px solid rgba(180, 240, 70, 0.28)",
          borderRadius: "16px",
          padding: "1.25rem",
          display: "flex",
          flexDirection: "column",
          gap: "12px",
        }}
      >
        <div style={{ display: "flex", gap: "10px", alignItems: "center", flexWrap: "wrap" }}>
          {/* Main Search Input */}
          <div style={{ position: "relative", flex: 1, minWidth: "260px" }}>
            
            <input
              id="search-results-input"
              type="text"
              placeholder="Search by Team Name, Leader Name, or Teammate..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              style={{
                width: "100%",
                padding: "11px 40px 11px 42px",
                borderRadius: "10px",
                border: "1px solid rgba(180, 240, 70, 0.28)",
                background: "rgba(13, 17, 15, 0.8)",
                color: "#f8fafc",
                fontSize: "0.92rem",
                outline: "none",
                transition: "border-color 0.2s",
              }}
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                style={{
                  position: "absolute",
                  right: "12px",
                  top: "50%",
                  transform: "translateY(-50%)",
                  background: "transparent",
                  border: "none",
                  color: "#94a3b8",
                  cursor: "pointer",
                  fontSize: "1.1rem",
                  padding: "4px",
                }}
                title="Clear search"
              >
                </button>
            )}
          </div>

          {/* Track Filter Select */}
          {allTracks.length > 1 && (
            <select
              value={selectedTrack}
              onChange={(e) => setSelectedTrack(e.target.value)}
              style={{
                padding: "11px 14px",
                borderRadius: "10px",
                border: "1px solid rgba(255, 255, 255, 0.12)",
                background: "rgba(13, 17, 15, 0.8)",
                color: "#f8fafc",
                fontSize: "0.85rem",
                outline: "none",
                cursor: "pointer",
              }}
            >
              <option value="all">All Tracks ({data.totalTeams || data.results?.length || 0})</option>
              {allTracks.map((tr) => (
                <option key={tr} value={tr}>
                  {tr}
                </option>
              ))}
            </select>
          )}
        </div>

        {/* Quick Helper Chips */}
        <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap", fontSize: "0.78rem", color: "#94a3b8" }}>
          <span>Quick search tips:</span>
          <span style={{ color: "#cbd5e1" }}>Type your full team name or your own first/last name.</span>
          {isSearchActive && (
            <span style={{ marginLeft: "auto", color: "#b4f046", fontWeight: 700 }}>
              Found {filteredResults.length} matching team{filteredResults.length !== 1 ? "s" : ""}
 </span>
          )}
        </div>
      </div>

      {/* 4. SEARCH RESULTS OR FULL STANDINGS LIST */}
      <div>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "1rem", flexWrap: "wrap", gap: "8px" }}>
          <h3 style={{ fontSize: "1.2rem", fontWeight: 800, color: "#f8fafc", margin: 0 }}>
            {isSearchActive ? `Search Results (${filteredResults.length})` : "Official Team Standings & Scorecards"}
          </h3>
          <span style={{ fontSize: "0.78rem", color: "#94a3b8" }}>
            Showing {filteredResults.length} of {data.totalTeams || data.results?.length || 0} teams
 </span>
        </div>

        {filteredResults.length === 0 ? (
          <div
            style={{
              background: "rgba(22, 27, 24, 0.56)",
              border: "1px dashed rgba(255, 255, 255, 0.15)",
              borderRadius: "16px",
              padding: "3rem 1.5rem",
              textAlign: "center",
            }}
          >
            
            <h4 style={{ fontSize: "1.05rem", fontWeight: 700, color: "#f8fafc", margin: "0.5rem 0 0.25rem" }}>
              No Teams Found
            </h4>
            <p style={{ fontSize: "0.84rem", color: "#94a3b8", maxWidth: "420px", margin: "0 auto 1rem" }}>
              We could not find any team or participant matching &quot;{searchQuery}&quot;. Please check the spelling or
              search by your teammate&apos;s name.
            </p>
            <button
              type="button"
              onClick={() => {
                setSearchQuery("");
                setSelectedTrack("all");
              }}
              className="btn btn-ghost btn-sm"
              style={{ color: "#b4f046" }}
            >
              Clear Search &amp; View All
            </button>
          </div>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
            {filteredResults.map((team) => {
              const isExpanded = expandedTeamId === team.registrationId;
              const rankNum = Number(team.rank);
              const isTop3 = typeof rankNum === "number" && rankNum >= 1 && rankNum <= 3;
              const isCopied = copiedShareId === team.registrationId;

              return (
                <div
                  key={team.registrationId}
                  style={{
                    background: isTop3
                      ? "linear-gradient(135deg, rgba(231, 216, 168, 0.05), rgba(22, 27, 24, 0.88))"
                      : "rgba(22, 27, 24, 0.82)",
                    border: isTop3 ? "1px solid rgba(231, 216, 168, 0.3)" : "1px solid rgba(255, 255, 255, 0.08)",
                    borderRadius: "16px",
                    overflow: "hidden",
                    transition: "all 0.2s",
                  }}
                >
                  {/* Card Header / Summary Row */}
                  <div
                    style={{
                      padding: "1.25rem",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      gap: "1rem",
                      flexWrap: "wrap",
                      cursor: "pointer",
                    }}
                    onClick={() => setExpandedTeamId(isExpanded ? null : team.registrationId)}
                  >
                    {/* Left: Rank & Team Identity */}
                    <div style={{ display: "flex", alignItems: "center", gap: "14px", flex: 1, minWidth: "260px" }}>
                      {/* Rank Badge */}
                      <div
                        style={{
                          width: "48px",
                          height: "48px",
                          borderRadius: "12px",
                          background:
                            rankNum === 1
                              ? "rgba(231, 216, 168, 0.2)"
                              : rankNum === 2
                              ? "rgba(203, 213, 225, 0.15)"
                              : rankNum === 3
                              ? "rgba(231, 216, 168, 0.2)"
                              : "rgba(255, 255, 255, 0.05)",
                          border:
                            rankNum === 1
                              ? "1px solid rgba(231, 216, 168, 0.5)"
                              : rankNum === 2
                              ? "1px solid rgba(203, 213, 225, 0.4)"
                              : rankNum === 3
                              ? "1px solid rgba(231, 216, 168, 0.5)"
                              : "1px solid rgba(255, 255, 255, 0.1)",
                          display: "flex",
                          flexDirection: "column",
                          alignItems: "center",
                          justifyContent: "center",
                          flexShrink: 0,
                        }}
                      >
                        <span style={{ fontSize: "0.62rem", textTransform: "uppercase", color: "#94a3b8", fontWeight: 700 }}>
                          RANK
 </span>
                        <strong
                          style={{
                            fontSize: "1.1rem",
                            fontWeight: 800,
                            color:
                              rankNum === 1
                                ? "#e7d8a8"
                                : rankNum === 2
                                ? "#f1f5f9"
                                : rankNum === 3
                                ? "#e7d8a8"
                                : "#cbd5e1",
                          }}
                        >
                          {rankNum === 1 ? "1st #1" : rankNum === 2 ? "2nd #2" : rankNum === 3 ? "3rd #3" : `#${team.rank}`}
 </strong>
                      </div>

                      {/* Team & Project Details */}
                      <div>
                        <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap", marginBottom: "3px" }}>
                          <h4 style={{ fontSize: "1.15rem", fontWeight: 800, color: "#f8fafc", margin: 0 }}>
                            {team.teamName}
                          </h4>

                          {team.winnerBadge && (
                            <span
                              style={{
                                fontSize: "0.7rem",
                                padding: "2px 8px",
                                borderRadius: "4px",
                                background: "rgba(231, 216, 168, 0.2)",
                                color: "#e7d8a8",
                                border: "1px solid rgba(231, 216, 168, 0.4)",
                                fontWeight: 700,
                              }}
                            >
                              {team.winnerBadge}
 </span>
                          )}

                          <span
                            style={{
                              fontSize: "0.72rem",
                              padding: "2px 8px",
                              borderRadius: "4px",
                              background: "rgba(180, 240, 70, 0.08)",
                              color: "#7dd3fc",
                              fontWeight: 600,
                            }}
                          >
                            {team.trackPreference}
 </span>
                        </div>

                        <p style={{ fontSize: "0.85rem", color: "#94a3b8", margin: "0 0 4px 0" }}>
                          {team.projectTitle}
                        </p>

                        <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap", fontSize: "0.75rem", color: "#64748b" }}>
                          <span>
                            Lead: <strong style={{ color: "#cbd5e1" }}>{team.leaderName}</strong>
 </span>
                          {team.teammates.length > 0 && (
                            <span>
                              · Members:{" "}
                              <span style={{ color: "#cbd5e1" }}>
                                {team.teammates.map((m) => m.name).join(", ")}
 </span>
 </span>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Right: Score Standings & Toggle Button */}
                    <div style={{ display: "flex", alignItems: "center", gap: "16px" }}>
                      <div style={{ textAlign: "right" }}>
                        <span style={{ fontSize: "0.68rem", color: "#94a3b8", display: "block", textTransform: "uppercase" }}>
                          Overall Marks
 </span>
                        <strong
                          style={{
                            fontSize: "1.25rem",
                            fontWeight: 800,
                            color: team.avgTotalScore > 0 ? "#b4f046" : "#94a3b8",
                          }}
                        >
                          {team.avgTotalScore > 0 ? `${team.avgTotalScore}` : "Pending"}
 </strong>
                        {team.avgTotalScore > 0 && (
                          <span style={{ fontSize: "0.75rem", color: "#94a3b8", marginLeft: "4px" }}>
                            / {team.maxPossibleScore} ({team.avgPercentage}%)
 </span>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setExpandedTeamId(isExpanded ? null : team.registrationId);
                        }}
                        className="btn btn-ghost btn-sm"
                        style={{ fontSize: "0.8rem", padding: "6px 12px" }}
                      >
                        {isExpanded ? "▲ Hide" : "▼ Scorecard"}
                      </button>
                    </div>
                  </div>

                  {/* Expanded Scorecard Drawer */}
                  {isExpanded && (
                    <div
                      style={{
                        borderTop: "1px solid rgba(255, 255, 255, 0.08)",
                        background: "rgba(13, 17, 15, 0.65)",
                        padding: "1.25rem",
                        display: "flex",
                        flexDirection: "column",
                        gap: "1.25rem",
                      }}
                    >
                      {/* Criteria Breakdown Grid */}
                      {showDetailed && team.criteriaAverages && Object.keys(team.criteriaAverages).length > 0 && (
                        <div>
                          <h5 style={{ fontSize: "0.86rem", fontWeight: 700, color: "#f8fafc", margin: "0 0 10px 0", textTransform: "uppercase", letterSpacing: "0.04em" }}>
                            Evaluation Rubrics Breakdown
                          </h5>

                          <div
                            style={{
                              display: "grid",
                              gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
                              gap: "10px",
                            }}
                          >
                            {Object.entries(team.criteriaAverages).map(([critId, crit]) => {
                              const pct = crit.maxMarks > 0 ? (crit.avgScore / crit.maxMarks) * 100 : 0;
                              return (
                                <div
                                  key={critId}
                                  style={{
                                    background: "rgba(22, 27, 24, 0.85)",
                                    border: "1px solid rgba(255, 255, 255, 0.06)",
                                    borderRadius: "10px",
                                    padding: "10px 12px",
                                  }}
                                >
                                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "6px" }}>
                                    <span style={{ fontSize: "0.8rem", color: "#cbd5e1", fontWeight: 600 }}>
                                      {crit.name}
 </span>
                                    <strong style={{ fontSize: "0.85rem", color: "#b4f046", fontWeight: 700 }}>
                                      {crit.avgScore} <span style={{ fontSize: "0.72rem", color: "#64748b" }}>/ {crit.maxMarks}</span>
 </strong>
                                  </div>

                                  {/* Progress bar */}
                                  <div
                                    style={{
                                      width: "100%",
                                      height: "6px",
                                      borderRadius: "9999px",
                                      background: "rgba(255, 255, 255, 0.08)",
                                      overflow: "hidden",
                                    }}
                                  >
                                    <div
                                      style={{
                                        width: `${Math.min(pct, 100)}%`,
                                        height: "100%",
                                        borderRadius: "9999px",
                                        background:
                                          pct >= 85
                                            ? "linear-gradient(90deg, #b4f046, #b4f046)"
                                            : pct >= 60
                                            ? "linear-gradient(90deg, #b4f046, #7dd3fc)"
                                            : "linear-gradient(90deg, #e7d8a8, #e7d8a8)",
                                      }}
                                    />
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      )}

                      {/* Jury Feedback Remarks */}
                      {team.juryFeedback && team.juryFeedback.length > 0 && (
                        <div>
                          <h5 style={{ fontSize: "0.86rem", fontWeight: 700, color: "#f8fafc", margin: "0 0 8px 0", textTransform: "uppercase", letterSpacing: "0.04em" }}>
                            Jury Deliberation Feedback
                          </h5>
                          <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                            {team.juryFeedback.map((feedback, idx) => (
                              <div
                                key={idx}
                                style={{
                                  background: "rgba(180, 240, 70, 0.06)",
                                  border: "1px solid rgba(180, 240, 70, 0.18)",
                                  borderRadius: "8px",
                                  padding: "8px 12px",
                                  fontSize: "0.82rem",
                                  color: "#cbd5e1",
                                  fontStyle: "italic",
                                  lineHeight: 1.4,
                                }}
                              >
                                &ldquo;{feedback}&rdquo;
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* Team Member Badges and Links Footer */}
                      <div
                        style={{
                          display: "flex",
                          justifyContent: "space-between",
                          alignItems: "center",
                          gap: "8px",
                          flexWrap: "wrap",
                          borderTop: "1px solid rgba(255, 255, 255, 0.06)",
                          paddingTop: "10px",
                        }}
                      >
                        <div style={{ display: "flex", gap: "6px", alignItems: "center", flexWrap: "wrap" }}>
                          {team.githubUrl && (
                            <a
                              href={team.githubUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="btn btn-ghost btn-sm"
                              style={{ fontSize: "0.74rem", padding: "4px 8px", color: "#b4f046" }}
                            >
                              GitHub Repo ↗
                            </a>
                          )}
                          {team.referenceId && (
                            <span style={{ fontSize: "0.72rem", color: "#64748b" }}>
                              Ref ID: <code>{team.referenceId}</code>
 </span>
                          )}
                        </div>

                        <button
                          type="button"
                          onClick={() => handleCopyShare(team)}
                          className="btn btn-ghost btn-sm"
                          style={{ fontSize: "0.75rem", padding: "4px 10px" }}
                        >
                          {isCopied ? "Scorecard Link Copied!" : "Share Scorecard"}
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
