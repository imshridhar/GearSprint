"use client";

import { useState, useEffect } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { siteConfig } from "@/components/site/site-data";
import type { EventData } from "@/components/events/dynamic-registration-form";

const DynamicRegistrationForm = dynamic(
  () =>
    import("@/components/events/dynamic-registration-form").then(
      (mod) => mod.DynamicRegistrationForm,
    ),
  {
    loading: () => (
      <div style={{ padding: "1.5rem", textAlign: "center", color: "#95a39b", fontSize: "0.88rem" }}>
        Loading registration form...
      </div>
    ),
  },
);

const EventResultsExplorer = dynamic(
  () =>
    import("@/components/events/event-results-explorer").then(
      (mod) => mod.EventResultsExplorer,
    ),
  {
    loading: () => (
      <div style={{ padding: "2rem", textAlign: "center", color: "#95a39b", fontSize: "0.88rem" }}>
        Loading leaderboard...
      </div>
    ),
  },
);

function HostingBadge({ type }: { type: string; partnerName?: string }) {
  switch (type) {
    case "powered_by":
      return (
        <span
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: "5px",
            padding: "5px 12px",
            borderRadius: "9999px",
            background: "rgba(180, 240, 70, 0.12)",
            border: "1px solid rgba(180, 240, 70, 0.36)",
            color: "#b4f046",
            fontSize: "0.76rem",
            fontWeight: 800,
            textTransform: "uppercase",
            letterSpacing: "0.06em",
            whiteSpace: "nowrap",
          }}
        >
          <svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor">
            <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" />
          </svg>
          Powered by {siteConfig.brandName}
 </span>
      );
    case "collaboration":
      return (
        <span
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: "5px",
            padding: "5px 12px",
            borderRadius: "9999px",
            background: "rgba(231, 216, 168, 0.14)",
            border: "1px solid rgba(231, 216, 168, 0.4)",
            color: "#e7d8a8",
            fontSize: "0.76rem",
            fontWeight: 800,
            textTransform: "uppercase",
            letterSpacing: "0.06em",
            whiteSpace: "nowrap",
          }}
        >
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
            <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
            <circle cx="9" cy="7" r="4" />
            <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
            <path d="M16 3.13a4 4 0 0 1 0 7.75" />
          </svg>
          In Collaboration
 </span>
      );
    case "partner_event":
      return (
        <span
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: "5px",
            padding: "5px 12px",
            borderRadius: "9999px",
            background: "rgba(231, 216, 168, 0.14)",
            border: "1px solid rgba(231, 216, 168, 0.4)",
            color: "#e7d8a8",
            fontSize: "0.76rem",
            fontWeight: 800,
            textTransform: "uppercase",
            letterSpacing: "0.06em",
            whiteSpace: "nowrap",
          }}
        >
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <circle cx="12" cy="12" r="10" />
            <line x1="2" y1="12" x2="22" y2="12" />
            <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z" />
          </svg>
          Partner Event
 </span>
      );
    case "organized_by":
      return (
        <span
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: "5px",
            padding: "5px 12px",
            borderRadius: "9999px",
            background: "rgba(180, 240, 70, 0.16)",
            border: "1px solid rgba(180, 240, 70, 0.4)",
            color: "#b4f046",
            fontSize: "0.76rem",
            fontWeight: 800,
            textTransform: "uppercase",
            letterSpacing: "0.06em",
            whiteSpace: "nowrap",
          }}
        >
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
            <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z" />
          </svg>
          Organized by {siteConfig.brandName}
 </span>
      );
    case "hosted_by":
    case "own_host":
    default:
      return (
        <span
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: "5px",
            padding: "5px 12px",
            borderRadius: "9999px",
            background: "rgba(125, 211, 252, 0.1)",
            border: "1px solid rgba(125, 211, 252, 0.35)",
            color: "#7dd3fc",
            fontSize: "0.76rem",
            fontWeight: 800,
            textTransform: "uppercase",
            letterSpacing: "0.06em",
            whiteSpace: "nowrap",
          }}
        >
          <svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor">
            <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
          </svg>
          Hosted by {siteConfig.brandName}
 </span>
      );
  }
}

function formatMode(mode?: string): string {
  if (!mode) return "In-Person";
  const m = mode.toLowerCase().trim();
  if (m === "in_person" || m === "in-person" || m === "offline") return "In-Person";
  if (m === "online" || m === "virtual") return "Online";
  if (m === "hybrid") return "Hybrid";
  return mode.replace(/_/g, "-");
}

type TabType = "overview" | "problem-statements" | "winners" | "results" | "schedule" | "prizes" | "rules";

export function EventDetailPageClient({
  event,
  initialTab,
}: {
  event: EventData;
  initialTab?: TabType;
}) {
  const isResultsPublished = Boolean(event.evaluationConfig?.publishResults);
  const winnersList = event.winners || [];
  const rawPs = Array.isArray(event.problemStatements) && event.problemStatements.length > 0
    ? event.problemStatements
    : (Array.isArray(event.formConfig?.problemStatement?.options) ? event.formConfig.problemStatement.options : []);
  const psList: string[] = Array.isArray(rawPs)
    ? rawPs.filter((s): s is string => typeof s === "string" && s.trim().length > 0)
    : [];
  const showProblemStatements = event.showProblemStatements !== false && psList.length > 0;

  const [activeTab, setActiveTab] = useState<TabType>(
    initialTab ||
      (isResultsPublished && event.status === "completed"
        ? "results"
        : winnersList.length > 0 && event.status === "completed"
        ? "winners"
        : "overview")
  );
  const [lightbox, setLightbox] = useState<{ images: string[]; index: number; title: string } | null>(null);
  const [copiedPsIdx, setCopiedPsIdx] = useState<number | null>(null);

  useEffect(() => {
    const syncHashTab = () => {
      if (typeof window !== "undefined") {
        if (window.location.hash === "#problem-statements") {
          setActiveTab("problem-statements");
        } else if (window.location.hash === "#results") {
          setActiveTab("results");
        }
      }
    };

    window.addEventListener("hashchange", syncHashTab);
    const timer = setTimeout(syncHashTab, 0);

    return () => {
      window.removeEventListener("hashchange", syncHashTab);
      clearTimeout(timer);
    };
  }, []);

  const formCfg = event.formConfig || {};
  const scheduleList = event.schedule || [];
  const prizesList = event.prizes || [];
  const rulesList: string[] = event.rules || [];

  return (
    <main style={{ minHeight: "100vh", position: "relative", padding: "6rem 1.5rem 6rem" }}>
      {/* Background ambient lighting */}
      <div
        style={{
          position: "absolute",
          top: 0,
          left: "50%",
          transform: "translateX(-50%)",
          width: "1000px",
          height: "500px",
          background: "radial-gradient(circle at 50% 0%, rgba(180, 240, 70, 0.1) 0%, rgba(125, 211, 252, 0.08) 50%, transparent 70%)",
          pointerEvents: "none",
          zIndex: 0,
        }}
      />

      <div style={{ maxWidth: "1160px", margin: "0 auto", position: "relative", zIndex: 1 }}>
        {/* Back Link */}
        <div style={{ marginBottom: "1.5rem" }}>
          <Link
            href="/events"
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "6px",
              color: "#b4f046",
              fontSize: "0.88rem",
              fontWeight: 600,
              textDecoration: "none",
            }}
          >
            ← Back to All Events &amp; Hackathons
          </Link>
        </div>

        {/* HERO BANNER CARD */}
        <section
          style={{
            background: "linear-gradient(135deg, rgba(22, 27, 24, 0.96), rgba(13, 17, 15, 0.98))",
            border: "1px solid rgba(180, 240, 70, 0.32)",
            borderRadius: "24px",
            padding: "clamp(1.75rem, 4vw, 3rem)",
            marginBottom: "2.5rem",
            position: "relative",
            overflow: "hidden",
            boxShadow: "0 25px 70px rgba(0, 0, 0, 0.6)",
          }}
        >
          <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "10px", marginBottom: "1rem" }}>
            <HostingBadge type={event.hostingType} partnerName={event.partnerName} />
            <span style={{ fontSize: "0.75rem", color: "#94a3b8", textTransform: "uppercase", fontWeight: 700, padding: "4px 10px", borderRadius: "9999px", background: "rgba(255,255,255,0.05)" }}>
              {event.eventType.replace(/_/g, " ")} · {formatMode(event.mode)}
 </span>
            {winnersList.length > 0 ? (
              <span style={{ fontSize: "0.75rem", color: "#e7d8a8", fontWeight: 800, padding: "4px 12px", borderRadius: "9999px", background: "rgba(231, 216, 168, 0.18)", border: "1px solid rgba(231, 216, 168, 0.4)" }}>
                WINNERS ANNOUNCED ({winnersList.length})
 </span>
            ) : event.status === "live" ? (
              <span style={{ fontSize: "0.75rem", color: "#b4f046", fontWeight: 700, padding: "4px 10px", borderRadius: "9999px", background: "rgba(180, 240, 70, 0.14)" }}>
                ● LIVE NOW
 </span>
            ) : (
              <span style={{ fontSize: "0.75rem", color: "#b4f046", fontWeight: 700, padding: "4px 10px", borderRadius: "9999px", background: "rgba(180, 240, 70, 0.12)" }}>
                ● REGISTRATION OPEN
 </span>
            )}
          </div>

          <h1
            style={{
              fontSize: "clamp(2rem, 4vw, 3.2rem)",
              fontWeight: 800,
              color: "#f8fafc",
              lineHeight: 1.18,
              letterSpacing: "-0.02em",
              marginBottom: "1rem",
            }}
          >
            {event.title}
          </h1>

          {event.tagline && (
            <p
              style={{
                fontSize: "clamp(1.05rem, 2vw, 1.25rem)",
                color: "#94a3b8",
                maxWidth: "820px",
                lineHeight: 1.5,
                marginBottom: "1.75rem",
              }}
            >
              {event.tagline}
            </p>
          )}

          {/* Quick Metrics */}
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))",
              gap: "1rem",
              paddingTop: "1.25rem",
              borderTop: "1px solid rgba(255, 255, 255, 0.08)",
            }}
          >
            <div>
              <span style={{ fontSize: "0.72rem", color: "#7d8c84", textTransform: "uppercase", letterSpacing: "0.05em", fontWeight: 700 }}>
                Event Dates
 </span>
              <div style={{ fontSize: "0.95rem", fontWeight: 700, color: "#f3f5f4", marginTop: "4px" }}>
                {new Date(event.startDate).toLocaleDateString("en-IN", { month: "short", day: "numeric", year: "numeric" })} – {new Date(event.endDate).toLocaleDateString("en-IN", { month: "short", day: "numeric", year: "numeric" })}
              </div>
            </div>

            <div>
              <span style={{ fontSize: "0.72rem", color: "#7d8c84", textTransform: "uppercase", letterSpacing: "0.05em", fontWeight: 700 }}>
                Venue &amp; Platform
 </span>
              <div style={{ fontSize: "0.95rem", fontWeight: 700, color: "#f3f5f4", marginTop: "4px" }}>
                {event.venue}
              </div>
            </div>

            {event.prizePool && (
              <div>
                <span style={{ fontSize: "0.72rem", color: "#7d8c84", textTransform: "uppercase", letterSpacing: "0.05em", fontWeight: 700 }}>
                  Prize Pool &amp; Grants
 </span>
                <div style={{ fontSize: "0.95rem", fontWeight: 700, color: "#e7d8a8", marginTop: "4px" }}>
                  {event.prizePool}
                </div>
              </div>
            )}

            <div>
              <span style={{ fontSize: "0.72rem", color: "#7d8c84", textTransform: "uppercase", letterSpacing: "0.05em", fontWeight: 700 }}>
                Participation Model
 </span>
              <div style={{ fontSize: "0.95rem", fontWeight: 700, color: "#f3f5f4", marginTop: "4px" }}>
                {formCfg.teamRegistration?.enabled
                  ? `Teams of ${formCfg.teamRegistration?.minTeamSize}-${formCfg.teamRegistration?.maxTeamSize} or Solo`
                  : "Solo Pass"}
              </div>
            </div>

            {showProblemStatements && (
              <div
                onClick={() => setActiveTab("problem-statements")}
                style={{ cursor: "pointer" }}
                title="Click to view all declared challenges and problem statements"
              >
                <span style={{ fontSize: "0.72rem", color: "#b4f046", textTransform: "uppercase", letterSpacing: "0.05em", fontWeight: 700, display: "flex", alignItems: "center", gap: "4px" }}>
                  Problem Statements
 </span>
                <div style={{ fontSize: "0.95rem", fontWeight: 700, color: "#b4f046", marginTop: "4px", display: "flex", alignItems: "center", gap: "4px" }}>
                  <span>{psList.length} Challenges Declared</span>
                  <span style={{ fontSize: "0.8rem" }}>&rarr;</span>
                </div>
              </div>
            )}
          </div>
        </section>

        {/* CELEBRATORY WINNERS BANNER */}
        {winnersList.length > 0 && (
          <div
            onClick={() => setActiveTab("winners")}
            style={{
              background: "linear-gradient(90deg, rgba(231, 216, 168, 0.16), rgba(231, 216, 168, 0.08), rgba(180, 240, 70, 0.08))",
              border: "1px solid rgba(231, 216, 168, 0.45)",
              borderRadius: "16px",
              padding: "1rem 1.5rem",
              marginBottom: "2rem",
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              flexWrap: "wrap",
              gap: "12px",
              cursor: "pointer",
              boxShadow: "0 10px 30px rgba(231, 216, 168, 0.08)",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
              <div style={{ width: "44px", height: "44px", borderRadius: "12px", background: "rgba(231, 216, 168, 0.2)", border: "1px solid rgba(231, 216, 168, 0.5)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "1.4rem" }}>
                </div>
              <div>
                <strong style={{ fontSize: "1.05rem", color: "#e7d8a8", display: "block" }}>
                  Official Event Winners &amp; Champions Announced!
 </strong>
                <span style={{ fontSize: "0.84rem", color: "#cbd5e1" }}>
                  1st Place: <strong>{winnersList[0].teamName}</strong> ({winnersList[0].rank})
                  {winnersList.length > 1 ? ` and ${winnersList.length - 1} more winning team${winnersList.length > 2 ? "s" : ""}` : ""}
 </span>
              </div>
            </div>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setActiveTab("winners");
              }}
              className="btn btn-primary btn-sm"
              style={{ background: "#e7d8a8", borderColor: "#e7d8a8", color: "#141916", fontWeight: 700 }}
            >
              Explore Winner Gallery &rarr;
            </button>
          </div>
        )}

        {/* Official Published Evaluation Results Callout */}
        {isResultsPublished && (
          <div
            onClick={() => setActiveTab("results")}
            style={{
              background: "linear-gradient(135deg, rgba(180, 240, 70, 0.18), rgba(6, 78, 59, 0.45))",
              border: "1px solid rgba(180, 240, 70, 0.5)",
              borderRadius: "16px",
              padding: "1rem 1.5rem",
              marginBottom: "2rem",
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              flexWrap: "wrap",
              gap: "12px",
              cursor: "pointer",
              boxShadow: "0 10px 30px rgba(180, 240, 70, 0.12)",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
              <div style={{ width: "44px", height: "44px", borderRadius: "12px", background: "rgba(180, 240, 70, 0.25)", border: "1px solid rgba(180, 240, 70, 0.5)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "1.4rem" }}>
                </div>
              <div>
                <strong style={{ fontSize: "1.05rem", color: "#b4f046", display: "block" }}>
                  Official Hackathon Results &amp; Scorecards Announced!
 </strong>
                <span style={{ fontSize: "0.84rem", color: "#cbd5e1" }}>
                  Search your team name or participant name to view your official rank, scores, and jury feedback.
 </span>
              </div>
            </div>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setActiveTab("results");
              }}
              className="btn btn-primary btn-sm"
              style={{ background: "#b4f046", borderColor: "#b4f046", color: "#0d110f", fontWeight: 800 }}
            >
              Search Your Scorecard &rarr;
            </button>
          </div>
        )}

        {/* TWO-COLUMN LAYOUT: Content Tabs (Left 60%) + Registration Form (Right 40%) */}
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(360px, 1fr))", gap: "2.5rem", alignItems: "flex-start" }}>
          {/* LEFT COLUMN: TABS & CONTENT */}
          <div>
            {/* Tab Navigation */}
            <div style={{ display: "flex", flexWrap: "wrap", gap: "8px", borderBottom: "1px solid rgba(255, 255, 255, 0.08)", paddingBottom: "12px", marginBottom: "1.5rem" }}>
              {[
                { id: "overview", label: "Overview" },
                ...(isResultsPublished || initialTab === "results"
                  ? [{ id: "results", label: "Results & Scorecard" }]
                  : []),
                ...(showProblemStatements ? [{ id: "problem-statements", label: `Problem Statements (${psList.length})` }] : []),
                ...(winnersList.length > 0 ? [{ id: "winners", label: `Winners (${winnersList.length})` }] : []),
                { id: "schedule", label: `Schedule (${scheduleList.length})` },
                { id: "prizes", label: `Prizes & Perks (${prizesList.length})` },
                { id: "rules", label: "Rules & Guidelines" },
              ].map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id as TabType)}
                  style={{
                    padding: "8px 16px",
                    borderRadius: "8px",
                    border: activeTab === tab.id
                      ? tab.id === "results"
                        ? "1px solid #b4f046"
                        : tab.id === "winners"
                        ? "1px solid #e7d8a8"
                        : "1px solid #b4f046"
                      : "1px solid rgba(255, 255, 255, 0.08)",
                    background: activeTab === tab.id
                      ? tab.id === "results"
                        ? "rgba(180, 240, 70, 0.2)"
                        : tab.id === "winners"
                        ? "rgba(231, 216, 168, 0.18)"
                        : "rgba(180, 240, 70, 0.14)"
                      : "rgba(255, 255, 255, 0.03)",
                    color: activeTab === tab.id
                      ? tab.id === "results"
                        ? "#b4f046"
                        : tab.id === "winners"
                        ? "#e7d8a8"
                        : "#b4f046"
                      : "#94a3b8",
                    fontSize: "0.85rem",
                    fontWeight: activeTab === tab.id ? 700 : 500,
                    cursor: "pointer",
                    transition: "all 0.2s",
                  }}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {/* TAB CONTENT: Overview */}
            {activeTab === "overview" && (
              <div style={{ display: "flex", flexDirection: "column", gap: "1.5rem" }}>
                {/* Official Problem Statements Preview Callout */}
                {showProblemStatements && (
                  <div
                    style={{
                      background: "linear-gradient(135deg, rgba(180, 240, 70, 0.1), rgba(22, 27, 24, 0.92))",
                      border: "1px solid rgba(180, 240, 70, 0.36)",
                      borderRadius: "16px",
                      padding: "1.25rem 1.5rem",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      flexWrap: "wrap",
                      gap: "12px",
                      boxShadow: "0 10px 30px rgba(180, 240, 70, 0.08)",
                    }}
                  >
                    <div>
                      <div style={{ display: "flex", alignItems: "center", gap: "8px", color: "#b4f046", fontWeight: 700, fontSize: "0.98rem" }}>
                        
                        <span>Official Hackathon Challenges Released</span>
                        <span style={{ fontSize: "0.74rem", background: "rgba(180, 240, 70, 0.18)", color: "#7dd3fc", padding: "2px 8px", borderRadius: "9999px", fontWeight: 700 }}>
                          {psList.length} Problem Statements
 </span>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setActiveTab("problem-statements")}
                      className="btn btn-ghost btn-sm"
                      style={{ color: "#b4f046", borderColor: "rgba(180, 240, 70, 0.36)", fontSize: "0.82rem", fontWeight: 700 }}
                    >
                      Explore All {psList.length} Challenges &rarr;
                    </button>
                  </div>
                )}

                {/* Winner callout card on overview */}
                {winnersList.length > 0 && (
                  <div
                    style={{
                      background: "linear-gradient(135deg, rgba(231, 216, 168, 0.1), rgba(22, 27, 24, 0.88))",
                      border: "1px solid rgba(231, 216, 168, 0.35)",
                      borderRadius: "16px",
                      padding: "1.25rem 1.5rem",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      flexWrap: "wrap",
                      gap: "12px",
                    }}
                  >
                    <div>
                      <div style={{ display: "flex", alignItems: "center", gap: "8px", color: "#e7d8a8", fontWeight: 700, fontSize: "0.98rem" }}>
                        
                        <span>Official Event Champions</span>
                      </div>
                      <p style={{ fontSize: "0.84rem", color: "#cbd5e1", margin: "4px 0 0" }}>
                        1st Place: <strong>{winnersList[0].teamName}</strong> ({winnersList[0].rank})
                        {winnersList[0].projectTitle ? ` — ${winnersList[0].projectTitle}` : ""}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setActiveTab("winners")}
                      className="btn btn-ghost btn-sm"
                      style={{ color: "#e7d8a8", borderColor: "rgba(231, 216, 168, 0.4)", fontSize: "0.82rem" }}
                    >
 View All {winnersList.length} Winners &amp; Photos &rarr;
                    </button>
                  </div>
                )}

                <div style={{ background: "rgba(22, 27, 24, 0.78)", border: "1px solid rgba(255, 255, 255, 0.08)", borderRadius: "18px", padding: "1.75rem" }}>
                  <h3 style={{ fontSize: "1.2rem", fontWeight: 700, color: "#f8fafc", marginBottom: "12px" }}>
                    About This Challenge
                  </h3>
                  <div style={{ color: "#cbd5e1", fontSize: "0.95rem", lineHeight: 1.7, whiteSpace: "pre-wrap" }}>
                    {event.description}
                  </div>
                </div>
              </div>
            )}

            {/* TAB CONTENT: Problem Statements & Challenges Showcase */}
            {activeTab === "problem-statements" && (
              <div style={{ display: "flex", flexDirection: "column", gap: "1.5rem" }}>
                {/* Challenges Grid */}
                {psList.length === 0 ? (
                  <div
                    style={{
                      background: "rgba(22, 27, 24, 0.78)",
                      border: "1px solid rgba(255, 255, 255, 0.08)",
                      borderRadius: "16px",
                      padding: "2.5rem 1.5rem",
                      textAlign: "center",
                    }}
                  >
                    <span style={{ fontSize: "2rem", display: "block", marginBottom: "8px" }}>⏳</span>
                    <h4 style={{ color: "#f8fafc", fontSize: "1.05rem", fontWeight: 700, margin: 0 }}>
                      Problem Statements Coming Soon
                    </h4>
                    <p style={{ color: "#94a3b8", fontSize: "0.85rem", maxWidth: "440px", margin: "6px auto 0" }}>
                      The challenge statements will be announced live during the keynote ceremony.
                    </p>
                  </div>
                ) : (
                  <div style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
                    {psList.map((statement, idx) => {
                      const match = statement.match(/^([^:]+):\s*(.*)$/);
                      const badge = match ? match[1].trim() : `CHALLENGE #${String(idx + 1).padStart(2, "0")}`;
                      const content = match ? match[2].trim() : statement;
                      const isCopied = copiedPsIdx === idx;

                      return (
                        <div
                          key={idx}
                          style={{
                            background: "linear-gradient(135deg, rgba(22, 27, 24, 0.88), rgba(16, 20, 18, 0.96))",
                            border: "1px solid rgba(180, 240, 70, 0.24)",
                            borderRadius: "16px",
                            padding: "1.35rem 1.5rem",
                            transition: "all 0.2s ease",
                            display: "flex",
                            flexDirection: "column",
                            gap: "12px",
                            boxShadow: "0 8px 24px rgba(0, 0, 0, 0.3)",
                          }}
                        >
                          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "8px" }}>
                            <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                              <span
                                style={{
                                  background: "linear-gradient(135deg, rgba(180, 240, 70, 0.18), rgba(125, 211, 252, 0.08))",
                                  border: "1px solid rgba(180, 240, 70, 0.42)",
                                  color: "#b4f046",
                                  padding: "4px 10px",
                                  borderRadius: "8px",
                                  fontSize: "0.78rem",
                                  fontWeight: 800,
                                  letterSpacing: "0.04em",
                                }}
                              >
                                {badge}
 </span>
                              <span style={{ fontSize: "0.74rem", color: "#94a3b8", display: "inline-flex", alignItems: "center", gap: "5px" }}>
                                <span>Official Track</span>
                                <span>·</span>
                                <span>Open for All Registrants</span>
 </span>
                            </div>

                            <button
                              type="button"
                              onClick={() => {
                                navigator.clipboard.writeText(statement);
                                setCopiedPsIdx(idx);
                                setTimeout(() => setCopiedPsIdx(null), 2000);
                              }}
                              className="btn btn-ghost btn-sm"
                              style={{
                                fontSize: "0.74rem",
                                padding: "4px 10px",
                                color: isCopied ? "#b4f046" : "#cbd5e1",
                                borderColor: isCopied ? "rgba(180, 240, 70, 0.4)" : "rgba(255, 255, 255, 0.12)",
                              }}
                            >
                              {isCopied ? "Statement Copied!" : "Copy Statement"}
                            </button>
                          </div>

                          <div style={{ fontSize: "1.05rem", fontWeight: 700, color: "#f8fafc", lineHeight: 1.5 }}>
                            {content}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* TAB CONTENT: Winners & Champions Showcase */}
            {activeTab === "winners" && (
              <div style={{ display: "flex", flexDirection: "column", gap: "1.75rem" }}>
                {/* Header card */}
                <div
                  style={{
                    background: "linear-gradient(135deg, rgba(231, 216, 168, 0.12), rgba(22, 27, 24, 0.92))",
                    border: "1px solid rgba(231, 216, 168, 0.35)",
                    borderRadius: "20px",
                    padding: "1.75rem",
                    boxShadow: "0 15px 40px rgba(0, 0, 0, 0.5)",
                  }}
                >
                  <div style={{ display: "flex", alignItems: "center", gap: "10px", marginBottom: "6px" }}>
                    
                    <div>
                      <h3 style={{ fontSize: "1.4rem", fontWeight: 800, color: "#e7d8a8", margin: 0 }}>
                        Hall of Champions &amp; Winning Teams
                      </h3>
                      <p style={{ fontSize: "0.85rem", color: "#cbd5e1", margin: "4px 0 0" }}>
                        Honoring the top engineering teams, game-changing prototypes, and award winners from {event.title}.
                      </p>
                    </div>
                  </div>
                </div>

                {/* Winner cards list */}
                {winnersList.map((winner, idx: number) => {
                  const isFirst = idx === 0;
                  const isSecond = idx === 1;
                  const isThird = idx === 2;

                  const badgeColor = isFirst
                    ? { bg: "rgba(231, 216, 168, 0.2)", border: "rgba(231, 216, 168, 0.5)", text: "#e7d8a8", medal: "1st" }
                    : isSecond
                    ? { bg: "rgba(226, 232, 240, 0.2)", border: "rgba(226, 232, 240, 0.5)", text: "#f8fafc", medal: "2nd" }
                    : isThird
                    ? { bg: "rgba(231, 216, 168, 0.2)", border: "rgba(231, 216, 168, 0.5)", text: "#e7d8a8", medal: "3rd" }
                    : { bg: "rgba(180, 240, 70, 0.14)", border: "rgba(180, 240, 70, 0.36)", text: "#b4f046", medal: "⭐" };

                  const images = Array.isArray(winner.images) ? winner.images.filter(Boolean) : [];

                  return (
                    <article
                      key={idx}
                      style={{
                        background: isFirst
                          ? "linear-gradient(145deg, rgba(27, 33, 29, 0.96), rgba(22, 27, 24, 0.96))"
                          : "rgba(22, 27, 24, 0.85)",
                        border: isFirst ? "1px solid rgba(231, 216, 168, 0.45)" : "1px solid rgba(255, 255, 255, 0.1)",
                        borderRadius: "20px",
                        padding: "1.75rem",
                        display: "flex",
                        flexDirection: "column",
                        gap: "1.25rem",
                        position: "relative",
                        overflow: "hidden",
                        boxShadow: isFirst ? "0 20px 50px rgba(0, 0, 0, 0.6), 0 0 30px rgba(231, 216, 168, 0.08)" : "none",
                      }}
                    >
                      {/* Top Header Row: Medal + Rank + Prize */}
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", flexWrap: "wrap", gap: "12px" }}>
                        <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                          <span
                            style={{
                              display: "inline-flex",
                              alignItems: "center",
                              gap: "6px",
                              padding: "6px 14px",
                              borderRadius: "9999px",
                              background: badgeColor.bg,
                              border: `1px solid ${badgeColor.border}`,
                              color: badgeColor.text,
                              fontSize: "0.82rem",
                              fontWeight: 800,
                              textTransform: "uppercase",
                              letterSpacing: "0.04em",
                            }}
                          >
                            <span>{badgeColor.medal}</span>
                            <span>{winner.rank || `Rank #${idx + 1}`}</span>
 </span>

                          {winner.badge && (
                            <span
                              style={{
                                fontSize: "0.75rem",
                                padding: "4px 10px",
                                borderRadius: "6px",
                                background: "rgba(125, 211, 252, 0.08)",
                                border: "1px solid rgba(129, 140, 248, 0.35)",
                                color: "#7dd3fc",
                                fontWeight: 700,
                              }}
                            >
                              {winner.badge}
 </span>
                          )}
                        </div>

                        {winner.prizeWon && (
                          <div
                            style={{
                              display: "inline-flex",
                              alignItems: "center",
                              gap: "6px",
                              padding: "6px 14px",
                              borderRadius: "10px",
                              background: "rgba(231, 216, 168, 0.14)",
                              border: "1px solid rgba(231, 216, 168, 0.35)",
                              color: "#e7d8a8",
                              fontWeight: 800,
                              fontSize: "0.95rem",
                            }}
                          >
                            
                            <span>{winner.prizeWon}</span>
                          </div>
                        )}
                      </div>

                      {/* Team Name & Project Title */}
                      <div>
                        <h4 style={{ fontSize: "1.45rem", fontWeight: 800, color: "#f8fafc", margin: "0 0 6px" }}>
                          {winner.teamName}
                        </h4>

                        {winner.projectTitle && (
                          <div style={{ fontSize: "1.05rem", fontWeight: 700, color: "#b4f046", marginBottom: "8px" }}>
                            {winner.projectTitle}
                          </div>
                        )}

                        {winner.members && (
                          <div style={{ display: "flex", alignItems: "center", gap: "6px", fontSize: "0.84rem", color: "#94a3b8", flexWrap: "wrap" }}>
                            <strong style={{ color: "#cbd5e1" }}>Team Members:</strong>
                            <span>{winner.members}</span>
                          </div>
                        )}
                      </div>

                      {/* Project Synopsis */}
                      {winner.projectDescription && (
                        <div style={{ background: "rgba(18, 23, 20, 0.6)", borderRadius: "12px", padding: "14px 16px", border: "1px solid rgba(255, 255, 255, 0.06)", color: "#cbd5e1", fontSize: "0.9rem", lineHeight: 1.65 }}>
                          {winner.projectDescription}
                        </div>
                      )}

                      {/* Action Links */}
                      {(winner.demoUrl || winner.githubUrl) && (
                        <div style={{ display: "flex", flexWrap: "wrap", gap: "10px" }}>
                          {winner.demoUrl && (
                            <a
                              href={winner.demoUrl}
                              target="_blank"
                              rel="noreferrer"
                              style={{
                                display: "inline-flex",
                                alignItems: "center",
                                gap: "6px",
                                padding: "8px 16px",
                                borderRadius: "8px",
                                background: "#b4f046",
                                color: "#fff",
                                textDecoration: "none",
                                fontSize: "0.84rem",
                                fontWeight: 700,
                                transition: "all 0.15s",
                              }}
                            >
                              <span>Live Prototype Demo</span>
                              <span>↗</span>
                            </a>
                          )}

                          {winner.githubUrl && (
                            <a
                              href={winner.githubUrl}
                              target="_blank"
                              rel="noreferrer"
                              style={{
                                display: "inline-flex",
                                alignItems: "center",
                                gap: "6px",
                                padding: "8px 16px",
                                borderRadius: "8px",
                                background: "rgba(255, 255, 255, 0.06)",
                                border: "1px solid rgba(255, 255, 255, 0.12)",
                                color: "#f1f5f9",
                                textDecoration: "none",
                                fontSize: "0.84rem",
                                fontWeight: 600,
                                transition: "all 0.15s",
                              }}
                            >
                              <span>GitHub Repository</span>
                              <span>↗</span>
                            </a>
                          )}
                        </div>
                      )}

                      {/* IMAGE GALLERY (SINGLE AND MULTIPLE PHOTOS VIA CLOUDFLARE R2) */}
                      {images.length > 0 && (
                        <div style={{ marginTop: "4px", borderTop: "1px solid rgba(255, 255, 255, 0.08)", paddingTop: "14px" }}>
                          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "10px" }}>
                            <span style={{ fontSize: "0.82rem", fontWeight: 700, color: "#cbd5e1", display: "flex", alignItems: "center", gap: "6px" }}>
                              
                              <span>
                                {images.length === 1 ? "Ceremony Photo" : `Ceremony & Prototype Photos (${images.length})`}
 </span>
 </span>
                            <span style={{ fontSize: "0.72rem", color: "#64748b" }}>
                              Click photo to enlarge
 </span>
                          </div>

                          {images.length === 1 ? (
                            /* Single Image Showcase */
                            <div
                              onClick={() => setLightbox({ images, index: 0, title: `${winner.teamName} — ${winner.rank}` })}
                              style={{
                                position: "relative",
                                borderRadius: "14px",
                                overflow: "hidden",
                                border: "1px solid rgba(255, 255, 255, 0.12)",
                                background: "#161b18",
                                cursor: "pointer",
                                maxHeight: "380px",
                              }}
                            >
                              {/* eslint-disable-next-line @next/next/no-img-element */}
                              <img
                                src={images[0]}
                                alt={`${winner.teamName} Winner photo`}
                                style={{ width: "100%", height: "auto", maxHeight: "380px", objectFit: "cover", display: "block", transition: "transform 0.3s ease" }}
                                onMouseEnter={(e) => { e.currentTarget.style.transform = "scale(1.02)"; }}
                                onMouseLeave={(e) => { e.currentTarget.style.transform = "scale(1)"; }}
                              />
                              <div
                                style={{
                                  position: "absolute",
                                  bottom: 0,
                                  left: 0,
                                  right: 0,
                                  padding: "8px 14px",
                                  background: "linear-gradient(to top, rgba(0,0,0,0.8), transparent)",
                                  color: "#cbd5e1",
                                  fontSize: "0.78rem",
                                  display: "flex",
                                  alignItems: "center",
                                  gap: "6px",
                                }}
                              >
                                <span>Click to view full high-res photo</span>
                              </div>
                            </div>
                          ) : (
                            /* Multiple Images Grid Showcase */
                            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(180px, 1fr))", gap: "10px" }}>
                              {images.map((imgUrl: string, imgIdx: number) => (
                                <div
                                  key={imgIdx}
                                  onClick={() => setLightbox({ images, index: imgIdx, title: `${winner.teamName} — ${winner.rank} (Photo ${imgIdx + 1}/${images.length})` })}
                                  style={{
                                    position: "relative",
                                    borderRadius: "12px",
                                    overflow: "hidden",
                                    border: "1px solid rgba(255, 255, 255, 0.1)",
                                    background: "#161b18",
                                    aspectRatio: "4 / 3",
                                    cursor: "pointer",
                                  }}
                                >
                                  {/* eslint-disable-next-line @next/next/no-img-element */}
                                  <img
                                    src={imgUrl}
                                    alt={`${winner.teamName} Photo ${imgIdx + 1}`}
                                    style={{ width: "100%", height: "100%", objectFit: "cover", transition: "transform 0.25s ease" }}
                                    onMouseEnter={(e) => { e.currentTarget.style.transform = "scale(1.05)"; }}
                                    onMouseLeave={(e) => { e.currentTarget.style.transform = "scale(1)"; }}
                                  />
                                  <span
                                    style={{
                                      position: "absolute",
                                      bottom: "6px",
                                      left: "6px",
                                      fontSize: "0.68rem",
                                      padding: "2px 6px",
                                      borderRadius: "4px",
                                      background: "rgba(0, 0, 0, 0.75)",
                                      color: "#f1f5f9",
                                      fontWeight: 600,
                                    }}
                                  >
                                    #{imgIdx + 1}
 </span>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      )}
                    </article>
                  );
                })}
              </div>
            )}



            {/* TAB CONTENT: Schedule */}
            {activeTab === "schedule" && (
              <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
                {scheduleList.length === 0 ? (
                  <p style={{ color: "#94a3b8" }}>Schedule milestones will be published closer to the event launch date.</p>
                ) : (
                  scheduleList.map((item, idx) => (
                    <div
                      key={idx}
                      style={{
                        background: "rgba(22, 27, 24, 0.78)",
                        border: "1px solid rgba(255, 255, 255, 0.08)",
                        borderRadius: "12px",
                        padding: "1rem 1.25rem",
                        display: "flex",
                        gap: "16px",
                      }}
                    >
                      <div style={{ minWidth: "120px", color: "#b4f046", fontWeight: 700, fontSize: "0.85rem", fontFamily: "monospace" }}>
                        {item.time}
                      </div>
                      <div>
                        <strong style={{ color: "#f8fafc", fontSize: "0.95rem", display: "block" }}>
                          {item.title}
 </strong>
                        {item.speaker && (
                          <div style={{ fontSize: "0.8rem", color: "#94a3b8", marginTop: "2px" }}>
                            Led by: <span style={{ color: "#cbd5e1" }}>{item.speaker}</span>
                          </div>
                        )}
                        {item.description && (
                          <p style={{ color: "#94a3b8", fontSize: "0.82rem", marginTop: "4px", lineHeight: 1.4 }}>
                            {item.description}
                          </p>
                        )}
                      </div>
                    </div>
                  ))
                )}
              </div>
            )}

            {/* TAB CONTENT: Prizes */}
            {activeTab === "prizes" && (
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))", gap: "1rem" }}>
                {prizesList.length === 0 ? (
                  <p style={{ color: "#94a3b8" }}>Prize details are currently being finalized.</p>
                ) : (
                  prizesList.map((prize, idx) => (
                    <div
                      key={idx}
                      style={{
                        background: "rgba(22, 27, 24, 0.85)",
                        border: idx === 0 ? "1px solid rgba(231, 216, 168, 0.45)" : "1px solid rgba(255, 255, 255, 0.08)",
                        borderRadius: "16px",
                        padding: "1.25rem",
                        textAlign: "center",
                      }}
                    >
                      
                      <h4 style={{ color: "#f8fafc", fontSize: "1rem", fontWeight: 700, marginBottom: "4px" }}>
                        {prize.title}
                      </h4>
                      <div style={{ fontSize: "1.45rem", fontWeight: 800, color: "#e7d8a8", margin: "6px 0" }}>
                        {prize.amount}
                      </div>
                      {prize.description && (
                        <p style={{ color: "#94a3b8", fontSize: "0.8rem", lineHeight: 1.4 }}>
                          {prize.description}
                        </p>
                      )}
                    </div>
                  ))
                )}
              </div>
            )}

            {/* TAB CONTENT: Rules */}
            {activeTab === "rules" && (
              <div style={{ background: "rgba(22, 27, 24, 0.78)", border: "1px solid rgba(255, 255, 255, 0.08)", borderRadius: "18px", padding: "1.75rem" }}>
                <h3 style={{ fontSize: "1.2rem", fontWeight: 700, color: "#f8fafc", marginBottom: "14px" }}>
                  Rules &amp; Code of Conduct
                </h3>
                {rulesList.length === 0 ? (
                  <p style={{ color: "#94a3b8" }}>Standard Events open engineering guidelines apply.</p>
                ) : (
                  <ul style={{ paddingLeft: "1.25rem", color: "#cbd5e1", fontSize: "0.92rem", lineHeight: 1.8 }}>
                    {rulesList.map((rule, idx) => (
                      <li key={idx}>{rule}</li>
                    ))}
                  </ul>
                )}
              </div>
            )}

            {/* TAB CONTENT: Results & Scorecards */}
            {activeTab === "results" && (
              <EventResultsExplorer
                event={event}
                onSwitchTab={(t) => setActiveTab(t as TabType)}
              />
            )}
          </div>

          {/* RIGHT COLUMN: DYNAMIC REGISTRATION FORM EMBEDDED */}
          <div
            id="registration-form"
            style={{
              background: "rgba(22, 27, 24, 0.92)",
              backdropFilter: "blur(18px)",
              border: "1px solid rgba(180, 240, 70, 0.32)",
              borderRadius: "22px",
              padding: "1.75rem",
              position: "sticky",
              top: "5rem",
              boxShadow: "0 20px 60px rgba(0, 0, 0, 0.6)",
            }}
          >
            <div style={{ marginBottom: "1.25rem", borderBottom: "1px solid rgba(255,255,255,0.08)", paddingBottom: "12px" }}>
              <span style={{ fontSize: "0.72rem", color: "#b4f046", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.06em" }}>
                OFFICIAL REGISTRATION PASS
 </span>
              <h2 style={{ fontSize: "1.35rem", fontWeight: 800, color: "#f8fafc", marginTop: "4px" }}>
                Claim Your Free Spot
              </h2>
              <p style={{ fontSize: "0.82rem", color: "#94a3b8", marginTop: "2px" }}>
                Only the fields required by the organizers for this event are listed below.
              </p>
            </div>

            <DynamicRegistrationForm event={event} />
          </div>
        </div>
      </div>

      {/* FULLSCREEN PHOTO LIGHTBOX MODAL */}
      {lightbox && (
        <div
          onClick={() => setLightbox(null)}
          style={{
            position: "fixed",
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            background: "rgba(0, 0, 0, 0.94)",
            backdropFilter: "blur(14px)",
            zIndex: 9999,
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            padding: "20px",
          }}
        >
          {/* Top Bar with title and close */}
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              position: "absolute",
              top: "20px",
              left: "24px",
              right: "24px",
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              color: "#fff",
            }}
          >
            <div>
              <strong style={{ fontSize: "1.1rem", color: "#f8fafc", display: "block" }}>
                {lightbox.title}
 </strong>
              {lightbox.images.length > 1 && (
                <span style={{ fontSize: "0.8rem", color: "#94a3b8" }}>
                  Photo {lightbox.index + 1} of {lightbox.images.length}
 </span>
              )}
            </div>

            <button
              type="button"
              onClick={() => setLightbox(null)}
              style={{
                background: "rgba(255, 255, 255, 0.12)",
                border: "1px solid rgba(255, 255, 255, 0.25)",
                color: "#fff",
                borderRadius: "50%",
                width: "42px",
                height: "42px",
                fontSize: "1.3rem",
                cursor: "pointer",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              </button>
          </div>

          {/* Main Image Container */}
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              position: "relative",
              maxWidth: "92vw",
              maxHeight: "82vh",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={lightbox.images[lightbox.index]}
              alt={`Photo ${lightbox.index + 1}`}
              style={{
                maxWidth: "100%",
                maxHeight: "82vh",
                borderRadius: "14px",
                objectFit: "contain",
                boxShadow: "0 25px 70px rgba(0, 0, 0, 0.95)",
              }}
            />

            {/* Prev Button */}
            {lightbox.images.length > 1 && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setLightbox((prev) =>
                    prev
                      ? {
                          ...prev,
                          index: (prev.index - 1 + prev.images.length) % prev.images.length,
                        }
                      : null,
                  );
                }}
                style={{
                  position: "absolute",
                  left: "-56px",
                  background: "rgba(22, 27, 24, 0.88)",
                  border: "1px solid rgba(255, 255, 255, 0.25)",
                  color: "#fff",
                  borderRadius: "50%",
                  width: "48px",
                  height: "48px",
                  fontSize: "1.6rem",
                  cursor: "pointer",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                }}
                title="Previous photo"
              >
                ‹
              </button>
            )}

            {/* Next Button */}
            {lightbox.images.length > 1 && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setLightbox((prev) =>
                    prev
                      ? {
                          ...prev,
                          index: (prev.index + 1) % prev.images.length,
                        }
                      : null,
                  );
                }}
                style={{
                  position: "absolute",
                  right: "-56px",
                  background: "rgba(22, 27, 24, 0.88)",
                  border: "1px solid rgba(255, 255, 255, 0.25)",
                  color: "#fff",
                  borderRadius: "50%",
                  width: "48px",
                  height: "48px",
                  fontSize: "1.6rem",
                  cursor: "pointer",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                }}
                title="Next photo"
              >
                ›
              </button>
            )}
          </div>
        </div>
      )}
    </main>
  );
}
