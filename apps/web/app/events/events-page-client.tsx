"use client";

import type { ReactNode } from "react";
import { useState, useMemo, useEffect, useRef, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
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
    ssr: false,
    loading: () => (
      <div
        style={{
          padding: "2rem",
          textAlign: "center",
          color: "#94a3b8",
          fontSize: "0.9rem",
        }}
      >
        Loading registration form...
      </div>
    ),
  },
);

const emptySubscribe = () => () => {};
function useIsMounted() {
  return useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false,
  );
}

function HostingBadge({ type }: { type: string; partnerName?: string }) {
  switch (type) {
    case "powered_by":
      return (
        <span
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: "5px",
            padding: "4px 10px",
            borderRadius: "9999px",
            background: "rgba(180, 240, 70, 0.12)",
            border: "1px solid rgba(180, 240, 70, 0.34)",
            color: "#b4f046",
            fontSize: "0.72rem",
            fontWeight: 800,
            textTransform: "uppercase",
            letterSpacing: "0.06em",
            boxShadow: "0 0 12px rgba(180, 240, 70, 0.18)",
            whiteSpace: "nowrap",
          }}
        >
          <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor">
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
            padding: "4px 10px",
            borderRadius: "9999px",
            background: "rgba(231, 216, 168, 0.14)",
            border: "1px solid rgba(231, 216, 168, 0.38)",
            color: "#e7d8a8",
            fontSize: "0.72rem",
            fontWeight: 800,
            textTransform: "uppercase",
            letterSpacing: "0.06em",
            whiteSpace: "nowrap",
          }}
        >
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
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
            padding: "4px 10px",
            borderRadius: "9999px",
            background: "rgba(231, 216, 168, 0.14)",
            border: "1px solid rgba(231, 216, 168, 0.38)",
            color: "#e7d8a8",
            fontSize: "0.72rem",
            fontWeight: 800,
            textTransform: "uppercase",
            letterSpacing: "0.06em",
            whiteSpace: "nowrap",
          }}
        >
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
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
            padding: "4px 10px",
            borderRadius: "9999px",
            background: "rgba(180, 240, 70, 0.14)",
            border: "1px solid rgba(180, 240, 70, 0.38)",
            color: "#b4f046",
            fontSize: "0.72rem",
            fontWeight: 800,
            textTransform: "uppercase",
            letterSpacing: "0.06em",
            boxShadow: "0 0 12px rgba(180, 240, 70, 0.2)",
            whiteSpace: "nowrap",
          }}
        >
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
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
            padding: "4px 10px",
            borderRadius: "9999px",
            background: "rgba(180, 240, 70, 0.14)",
            border: "1px solid rgba(180, 240, 70, 0.36)",
            color: "#b4f046",
            fontSize: "0.72rem",
            fontWeight: 800,
            textTransform: "uppercase",
            letterSpacing: "0.06em",
            boxShadow: "0 0 14px rgba(180, 240, 70, 0.16)",
            whiteSpace: "nowrap",
          }}
        >
          <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor">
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

function normalizeEventMode(mode?: string): string {
  if (!mode) return "in_person";
  const m = mode.toLowerCase().trim();
  if (m === "online" || m === "virtual") return "online";
  if (m === "hybrid") return "hybrid";
  if (m === "in_person" || m === "in-person" || m === "offline") return "in_person";
  return m;
}

const HOSTING_FILTER_OPTIONS = [
  { id: "all", label: "All Challenges" },
  { id: "hosted_by", label: "Hosted by Events" },
  { id: "organized_by", label: "Organized by Events" },
  { id: "powered_by", label: "Powered by Events" },
  { id: "collaboration", label: "Co-Hosted Collaborations" },
  { id: "partner_event", label: "Partner Events" },
] as const;

const TYPE_FILTER_OPTIONS = [
  { id: "all", label: "All Types" },
  { id: "hackathon", label: "Hackathon" },
  { id: "workshop", label: "Workshop" },
  { id: "coding_contest", label: "Coding Contest" },
  { id: "meetup", label: "Meetup" },
  { id: "conference", label: "Conference" },
  { id: "webinar", label: "Webinar" },
] as const;

const STATUS_FILTER_OPTIONS = [
  { id: "all", label: "All Status" },
  { id: "live", label: "Live Now" },
  { id: "upcoming", label: "Upcoming" },
  { id: "completed", label: "Completed" },
] as const;

const MODE_FILTER_OPTIONS = [
  { id: "all", label: "All Modes" },
  { id: "online", label: "Online" },
  { id: "in_person", label: "In-Person" },
  { id: "hybrid", label: "Hybrid" },
] as const;

const SORT_OPTIONS = [
  { id: "featured", label: "Featured First" },
  { id: "soonest", label: "Soonest Date" },
  { id: "latest", label: "Latest First" },
] as const;

function CountdownTimer({ targetDate }: { targetDate: string }) {
  const [timeLeft, setTimeLeft] = useState<{ days: number; hours: number; minutes: number; seconds: number }>({
    days: 0,
    hours: 0,
    minutes: 0,
    seconds: 0,
  });

  useEffect(() => {
    const target = new Date(targetDate).getTime();
    let timer: ReturnType<typeof setInterval> | null = null;
    const update = () => {
      const now = Date.now();
      const diff = Math.max(0, target - now);
      const days = Math.floor(diff / (1000 * 60 * 60 * 24));
      const hours = Math.floor((diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
      const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
      const seconds = Math.floor((diff % (1000 * 60)) / 1000);
      setTimeLeft({ days, hours, minutes, seconds });
      if (diff === 0 && timer) {
        clearInterval(timer);
        timer = null;
      }
    };

    update();
    if (target > Date.now()) {
      timer = setInterval(update, 1000);
    }
    return () => {
      if (timer) clearInterval(timer);
    };
  }, [targetDate]);

  return (
    <div style={{ display: "flex", gap: "8px", alignItems: "center" }}>
      {[
        { label: "DAYS", val: timeLeft.days },
        { label: "HOURS", val: timeLeft.hours },
        { label: "MINS", val: timeLeft.minutes },
        { label: "SECS", val: timeLeft.seconds },
      ].map((item, idx) => (
        <div
          key={idx}
          style={{
            background: "rgba(16, 20, 18, 0.85)",
            border: "1px solid rgba(255, 255, 255, 0.1)",
            borderRadius: "8px",
            padding: "6px 10px",
            textAlign: "center",
            minWidth: "52px",
          }}
        >
          <div style={{ fontSize: "1.15rem", fontWeight: 800, color: "#f8fafc", fontFamily: "monospace" }}>
            {String(item.val).padStart(2, "0")}
          </div>
          <div style={{ fontSize: "0.62rem", color: "#64748b", fontWeight: 700, letterSpacing: "0.06em" }}>
            {item.label}
          </div>
        </div>
      ))}
    </div>
  );
}

export function EventsPageClient({
  initialEvents,
  bottomSlot,
}: {
  initialEvents: EventData[];
  bottomSlot?: ReactNode;
}) {
  const events = initialEvents;
  const [statusFilter, setStatusFilter] = useState("all");
  const [hostingFilter, setHostingFilter] = useState("all");
  const [hostingMenuOpen, setHostingMenuOpen] = useState(false);
  const hostingDropdownRef = useRef<HTMLDivElement>(null);
  const [typeFilter, setTypeFilter] = useState("all");
  const [modeFilter, setModeFilter] = useState("all");
  const [sortBy, setSortBy] = useState<"featured" | "soonest" | "latest">("featured");
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");

  useEffect(() => {
    if (!hostingMenuOpen) return;

    function handlePointerDown(event: MouseEvent) {
      if (
        hostingDropdownRef.current &&
        !hostingDropdownRef.current.contains(event.target as Node)
      ) {
        setHostingMenuOpen(false);
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setHostingMenuOpen(false);
      }
    }

    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [hostingMenuOpen]);

  const selectedHostingOption =
    HOSTING_FILTER_OPTIONS.find((item) => item.id === hostingFilter) ??
    HOSTING_FILTER_OPTIONS[0];
  const selectedHostingLabel =
    selectedHostingOption.id === "all"
      ? `${selectedHostingOption.label} (${events.length})`
      : selectedHostingOption.label;

  // Modal State
  const [registeringEvent, setRegisteringEvent] = useState<EventData | null>(null);
  const isMounted = useIsMounted();

  // Lock body scroll and handle Escape key when registration modal is open
  useEffect(() => {
    if (!registeringEvent) return;

    const originalBodyOverflow = document.body.style.overflow;
    const originalDocOverflow = document.documentElement.style.overflow;
    const originalPaddingRight = document.body.style.paddingRight;
    const scrollbarWidth = window.innerWidth - document.documentElement.clientWidth;

    document.body.style.overflow = "hidden";
    document.documentElement.style.overflow = "hidden";
    if (scrollbarWidth > 0) {
      document.body.style.paddingRight = `${scrollbarWidth}px`;
    }

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setRegisteringEvent(null);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = originalBodyOverflow;
      document.documentElement.style.overflow = originalDocOverflow;
      document.body.style.paddingRight = originalPaddingRight;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [registeringEvent]);

  // Spotlight Event (Flagship or first featured upcoming event)
  const spotlightEvent = useMemo(() => {
    return (
      events.find((e) => e.isFeatured && (e.status === "upcoming" || e.status === "live")) ||
      events.find((e) => e.status === "upcoming" || e.status === "live") ||
      events[0]
    );
  }, [events]);

  const activeFilterCount =
    (hostingFilter !== "all" ? 1 : 0) +
    (typeFilter !== "all" ? 1 : 0) +
    (statusFilter !== "all" ? 1 : 0) +
    (modeFilter !== "all" ? 1 : 0) +
    (sortBy !== "featured" ? 1 : 0);

  const hasActiveCriteria = activeFilterCount > 0 || searchQuery.trim().length > 0;

  function resetAllFilters() {
    setStatusFilter("all");
    setHostingFilter("all");
    setTypeFilter("all");
    setModeFilter("all");
    setSortBy("featured");
    setSearchQuery("");
  }

  // Filtered & Sorted Events List
  const filteredEvents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return events
      .filter((e) => {
        if (statusFilter !== "all" && e.status !== statusFilter) return false;
        if (hostingFilter !== "all") {
          if (hostingFilter === "hosted_by") {
            if (e.hostingType !== "hosted_by" && (e.hostingType as string) !== "own_host") return false;
          } else if (e.hostingType !== hostingFilter) {
            return false;
          }
        }
        if (typeFilter !== "all" && e.eventType !== typeFilter) return false;
        if (modeFilter !== "all" && normalizeEventMode(e.mode) !== modeFilter) return false;
        if (q) {
          const mTitle = e.title.toLowerCase().includes(q);
          const mTag = (e.tagline || "").toLowerCase().includes(q);
          const mVenue = (e.venue || "").toLowerCase().includes(q);
          const mPartner = (e.partnerName || "").toLowerCase().includes(q);
          const mType = (e.eventType || "").replace(/_/g, " ").toLowerCase().includes(q);
          const mProblems = Array.isArray(e.problemStatements)
            ? e.problemStatements.some((ps) => ps.toLowerCase().includes(q))
            : false;
          if (!mTitle && !mTag && !mVenue && !mPartner && !mType && !mProblems) return false;
        }
        return true;
      })
      .sort((a, b) => {
        const aTime = new Date(a.startDate).getTime() || 0;
        const bTime = new Date(b.startDate).getTime() || 0;
        if (sortBy === "soonest") return aTime - bTime;
        if (sortBy === "latest") return bTime - aTime;
        const aFeat = a.isFeatured ? 1 : 0;
        const bFeat = b.isFeatured ? 1 : 0;
        if (bFeat !== aFeat) return bFeat - aFeat;
        return aTime - bTime;
      });
  }, [events, statusFilter, hostingFilter, typeFilter, modeFilter, sortBy, searchQuery]);

  return (
    <main style={{ minHeight: "100vh", position: "relative", overflowX: "hidden" }}>
      {/* Ambient background glow accents */}
      <div
        style={{
          position: "absolute",
          top: 0,
          left: "50%",
          transform: "translateX(-50%)",
          width: "1200px",
          height: "650px",
          background:
            "radial-gradient(ellipse at 50% 10%, rgba(180, 240, 70, 0.1) 0%, rgba(125, 211, 252, 0.08) 45%, transparent 70%)",
          pointerEvents: "none",
          zIndex: 0,
        }}
      />

      <div style={{ maxWidth: "1280px", margin: "0 auto", padding: "clamp(92px, 8vw, 112px) 1.5rem 5rem", position: "relative", zIndex: 1 }}>
        {/* SYLVA-STYLE WORKSPACE HEADER */}
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            alignItems: "flex-end",
            justifyContent: "space-between",
            gap: "1.25rem",
            marginBottom: events.length > 0 ? "1.75rem" : "1.5rem",
            paddingBottom: "1.5rem",
            borderBottom: "1px solid rgba(255, 255, 255, 0.08)",
          }}
        >
          <div style={{ maxWidth: "740px" }}>
            <div
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "8px",
                padding: "4px 10px",
                borderRadius: "9999px",
                background: "rgba(180, 240, 70, 0.1)",
                border: "1px solid rgba(180, 240, 70, 0.25)",
                color: "#b4f046",
                fontSize: "0.72rem",
                fontWeight: 700,
                letterSpacing: "0.06em",
                textTransform: "uppercase",
                marginBottom: "0.85rem",
              }}
            >
              {siteConfig.brandName} · Events &amp; Challenges
            </div>
            <h1
              style={{
                fontFamily: "var(--font-display), sans-serif",
                fontSize: "clamp(1.85rem, 3.6vw, 2.75rem)",
                fontWeight: 800,
                lineHeight: 1.15,
                color: "#f3f5f4",
                letterSpacing: "-0.03em",
                margin: "0 0 0.6rem",
              }}
            >
              {siteConfig.name} &amp; <span style={{ color: "#b4f046" }}>Hackathons</span>
            </h1>
            <p
              style={{
                fontSize: "clamp(0.92rem, 1.5vw, 1.04rem)",
                color: "#95a39b",
                margin: 0,
                lineHeight: 1.55,
              }}
            >
              Browse upcoming hackathons, coding sprints, and technical challenges with {siteConfig.brandName}.
            </p>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap" }}>
            <Link
              href="/co-host"
              className="btn btn-primary gfz-cta-btn"
              style={{ padding: "10px 18px", fontSize: "0.86rem", fontWeight: 700 }}
            >
              + Co-Host Event
            </Link>
          </div>
        </div>

        {/* SYLVA-INSPIRED 4-CARD OVERVIEW STRIP */}
        {events.length > 0 && (
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(min(210px, 100%), 1fr))",
              gap: "14px",
              marginBottom: "1.75rem",
            }}
          >
            {[
              {
                label: "Active Challenges",
                value: events.length,
                hint: "Published on portal",
                bg: "linear-gradient(145deg, rgba(180, 240, 70, 0.1), rgba(22, 27, 24, 0.94))",
                border: "rgba(180, 240, 70, 0.24)",
                accent: "#b4f046",
              },
              {
                label: "Open Registration",
                value: events.filter((e) => e.status === "upcoming" || e.status === "live").length,
                hint: "Accepting teams & solo",
                bg: "linear-gradient(145deg, rgba(231, 216, 168, 0.1), rgba(22, 27, 24, 0.94))",
                border: "rgba(231, 216, 168, 0.24)",
                accent: "#e7d8a8",
              },
              {
                label: "Challenge Tracks",
                value: events.reduce((sum, e) => sum + (e.problemStatements?.length || 0), 0),
                hint: "Problem statements",
                bg: "linear-gradient(145deg, rgba(125, 211, 252, 0.1), rgba(22, 27, 24, 0.94))",
                border: "rgba(125, 211, 252, 0.24)",
                accent: "#7dd3fc",
              },
              {
                label: "Builders Registered",
                value: events.reduce((sum, e) => sum + (e.registrationCount || 0), 0),
                hint: "Across all events",
                bg: "linear-gradient(145deg, rgba(255, 255, 255, 0.045), rgba(22, 27, 24, 0.96))",
                border: "rgba(255, 255, 255, 0.1)",
                accent: "#f3f5f4",
              },
            ].map((kpi) => (
              <div
                key={kpi.label}
                style={{
                  background: kpi.bg,
                  border: `1px solid ${kpi.border}`,
                  borderRadius: "16px",
                  padding: "1.1rem 1.25rem",
                  display: "flex",
                  flexDirection: "column",
                  gap: "4px",
                }}
              >
                <span style={{ fontSize: "0.75rem", fontWeight: 600, color: "#95a39b", letterSpacing: "0.02em" }}>
                  {kpi.label}
 </span>
                <span style={{ fontSize: "1.75rem", fontWeight: 800, color: kpi.accent, lineHeight: 1.15, fontVariantNumeric: "tabular-nums" }}>
                  {kpi.value}
 </span>
                <span style={{ fontSize: "0.72rem", color: "#7d8c84" }}>
                  {kpi.hint}
 </span>
              </div>
            ))}
          </div>
        )}

        {/* ================================================================= */}
        {/* DISCOVERY TOOLBAR & FILTERS                                       */}
        {/* ================================================================= */}
        <div
          className="gfz-discovery-bar"
          style={{
            marginBottom: hasActiveCriteria ? "1rem" : "2.25rem",
          }}
        >
          <div className="gfz-discovery-top">
            {/* All Challenges Custom Dropdown */}
            <div ref={hostingDropdownRef} className="gfz-hosting-dd">
              <button
                type="button"
                aria-haspopup="listbox"
                aria-expanded={hostingMenuOpen}
                onClick={() => setHostingMenuOpen((prev) => !prev)}
                className="gfz-hosting-trigger"
              >
                <span className="gfz-hosting-trigger-left">
                  <svg
                    width="15"
                    height="15"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="#b4f046"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                    style={{ flexShrink: 0 }}
                  >
                    <polygon points="12 2 2 7 12 12 22 7 12 2" />
                    <polyline points="2 17 12 22 22 17" />
                    <polyline points="2 12 12 17 22 12" />
                  </svg>
                  <span className="gfz-hosting-kicker">Show:</span>
                  <span className="gfz-hosting-value">{selectedHostingLabel}</span>
 </span>
                <svg
                  width="15"
                  height="15"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="#94a3b8"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                  className={`gfz-hosting-chevron${hostingMenuOpen ? " is-open" : ""}`}
                >
                  <polyline points="6 9 12 15 18 9" />
                </svg>
              </button>

              {hostingMenuOpen && (
                <div
                  role="listbox"
                  aria-label="Challenge hosting scope"
                  className="gfz-hosting-menu"
                >
                  {HOSTING_FILTER_OPTIONS.map((opt) => {
                    const isActive = hostingFilter === opt.id;
                    const optionLabel =
                      opt.id === "all" ? `${opt.label} (${events.length})` : opt.label;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        role="option"
                        aria-selected={isActive}
                        onClick={() => {
                          setHostingFilter(opt.id);
                          setHostingMenuOpen(false);
                        }}
                        className={`gfz-hosting-option${isActive ? " is-active" : ""}`}
                      >
                        <span>{optionLabel}</span>
                        {isActive && (
                          <svg
                            width="14"
                            height="14"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="#b4f046"
                            strokeWidth="2.5"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            aria-hidden="true"
                          >
                            <polyline points="20 6 9 17 4 12" />
                          </svg>
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Search Input & Filters Toggle (One row on all viewports) */}
            <div className="gfz-search-filter-row">
              <div className="gfz-search-wrap">
                <svg
                  width="15"
                  height="15"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="#94a3b8"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                  className="gfz-search-icon"
                >
                  <circle cx="11" cy="11" r="8" />
                  <line x1="21" y1="21" x2="16.65" y2="16.65" />
                </svg>
                <input
                  type="text"
                  aria-label="Search challenges"
                  placeholder="Search track, venue..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="gfz-search-input"
                  style={{
                    paddingRight: searchQuery ? "34px" : "12px",
                  }}
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery("")}
                    aria-label="Clear search query"
                    className="gfz-search-clear"
                  >
                    ×
                  </button>
                )}
              </div>

              <button
                type="button"
                aria-expanded={filtersOpen}
                onClick={() => setFiltersOpen((prev) => !prev)}
                className={`gfz-filters-btn${filtersOpen || activeFilterCount > 0 ? " is-active" : ""}`}
              >
                <svg
                  width="14"
                  height="14"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3" />
                </svg>
                <span>Filters</span>
                {activeFilterCount > 0 && (
                  <span className="gfz-filters-count">{activeFilterCount}</span>
                )}
              </button>
            </div>
          </div>

          {/* Collapsible Filter Controls */}
          {filtersOpen && (
            <div className="gfz-filter-drawer">
              <div className="gfz-filter-grid">
                {(
                  [
                    {
                      id: "events-filter-type",
                      label: "Challenge Type",
                      value: typeFilter,
                      onChange: setTypeFilter,
                      options: TYPE_FILTER_OPTIONS,
                    },
                    {
                      id: "events-filter-status",
                      label: "Status",
                      value: statusFilter,
                      onChange: setStatusFilter,
                      options: STATUS_FILTER_OPTIONS,
                    },
                    {
                      id: "events-filter-mode",
                      label: "Format / Mode",
                      value: modeFilter,
                      onChange: setModeFilter,
                      options: MODE_FILTER_OPTIONS,
                    },
                    {
                      id: "events-filter-sort",
                      label: "Sort By",
                      value: sortBy,
                      onChange: (value: string) =>
                        setSortBy(value as "featured" | "soonest" | "latest"),
                      options: SORT_OPTIONS,
                    },
                  ] satisfies Array<{
                    id: string;
                    label: string;
                    value: string;
                    onChange: (value: string) => void;
                    options: readonly { readonly id: string; readonly label: string }[];
                  }>
                ).map((field) => (
                  <div key={field.id} className="gfz-filter-field">
                    <label htmlFor={field.id} className="gfz-filter-label">
                      {field.label}
                    </label>
                    <select
                      id={field.id}
                      value={field.value}
                      onChange={(e) => field.onChange(e.target.value)}
                      className="gfz-filter-select"
                    >
                      {field.options.map((opt) => (
                        <option key={opt.id} value={opt.id}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>
                ))}
              </div>

              <div
                style={{
                  display: "flex",
                  flexWrap: "wrap",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: "10px",
                  fontSize: "0.8rem",
                  color: "#94a3b8",
                }}
              >
                <span>
                  Showing <strong style={{ color: "#f8fafc" }}>{filteredEvents.length}</strong> of{" "}
                  <strong style={{ color: "#f8fafc" }}>{events.length}</strong> challenges
 </span>
                {hasActiveCriteria && (
                  <button
                    type="button"
                    onClick={resetAllFilters}
                    style={{
                      padding: "5px 12px",
                      borderRadius: "9999px",
                      border: "1px solid rgba(180, 240, 70, 0.32)",
                      background: "rgba(180, 240, 70, 0.12)",
                      color: "#b4f046",
                      fontSize: "0.76rem",
                      fontWeight: 600,
                      cursor: "pointer",
                    }}
                  >
 Reset All
                  </button>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Active Filter Chips Strip */}
        {hasActiveCriteria && (
          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              alignItems: "center",
              gap: "8px",
              marginBottom: "2rem",
            }}
          >
            {hostingFilter !== "all" && (
              <button
                type="button"
                onClick={() => setHostingFilter("all")}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "6px",
                  padding: "5px 12px",
                  borderRadius: "9999px",
                  border: "1px solid rgba(180, 240, 70, 0.34)",
                  background: "rgba(180, 240, 70, 0.12)",
                  color: "#cbd5e1",
                  fontSize: "0.76rem",
                  cursor: "pointer",
                }}
              >
                <span>
                  Host:{" "}
                  {HOSTING_FILTER_OPTIONS.find((o) => o.id === hostingFilter)?.label ??
                    hostingFilter}
 </span>
                <span aria-hidden="true">×</span>
              </button>
            )}
            {typeFilter !== "all" && (
              <button
                type="button"
                onClick={() => setTypeFilter("all")}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "6px",
                  padding: "5px 12px",
                  borderRadius: "9999px",
                  border: "1px solid rgba(180, 240, 70, 0.34)",
                  background: "rgba(180, 240, 70, 0.12)",
                  color: "#cbd5e1",
                  fontSize: "0.76rem",
                  cursor: "pointer",
                }}
              >
                <span>
                  Type: {TYPE_FILTER_OPTIONS.find((o) => o.id === typeFilter)?.label ?? typeFilter}
 </span>
                <span aria-hidden="true">×</span>
              </button>
            )}
            {statusFilter !== "all" && (
              <button
                type="button"
                onClick={() => setStatusFilter("all")}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "6px",
                  padding: "5px 12px",
                  borderRadius: "9999px",
                  border: "1px solid rgba(180, 240, 70, 0.34)",
                  background: "rgba(180, 240, 70, 0.12)",
                  color: "#cbd5e1",
                  fontSize: "0.76rem",
                  cursor: "pointer",
                }}
              >
                <span>
                  Status:{" "}
                  {STATUS_FILTER_OPTIONS.find((o) => o.id === statusFilter)?.label ?? statusFilter}
 </span>
                <span aria-hidden="true">×</span>
              </button>
            )}
            {modeFilter !== "all" && (
              <button
                type="button"
                onClick={() => setModeFilter("all")}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "6px",
                  padding: "5px 12px",
                  borderRadius: "9999px",
                  border: "1px solid rgba(180, 240, 70, 0.34)",
                  background: "rgba(180, 240, 70, 0.12)",
                  color: "#cbd5e1",
                  fontSize: "0.76rem",
                  cursor: "pointer",
                }}
              >
                <span>
                  Mode: {MODE_FILTER_OPTIONS.find((o) => o.id === modeFilter)?.label ?? modeFilter}
 </span>
                <span aria-hidden="true">×</span>
              </button>
            )}
            {sortBy !== "featured" && (
              <button
                type="button"
                onClick={() => setSortBy("featured")}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "6px",
                  padding: "5px 12px",
                  borderRadius: "9999px",
                  border: "1px solid rgba(180, 240, 70, 0.34)",
                  background: "rgba(180, 240, 70, 0.12)",
                  color: "#cbd5e1",
                  fontSize: "0.76rem",
                  cursor: "pointer",
                }}
              >
                <span>Sort: {SORT_OPTIONS.find((o) => o.id === sortBy)?.label ?? sortBy}</span>
                <span aria-hidden="true">×</span>
              </button>
            )}
            {searchQuery.trim() && (
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "6px",
                  padding: "5px 12px",
                  borderRadius: "9999px",
                  border: "1px solid rgba(180, 240, 70, 0.34)",
                  background: "rgba(180, 240, 70, 0.12)",
                  color: "#cbd5e1",
                  fontSize: "0.76rem",
                  cursor: "pointer",
                }}
              >
                <span>Search: &quot;{searchQuery.trim()}&quot;</span>
                <span aria-hidden="true">×</span>
              </button>
            )}
            <button
              type="button"
              onClick={resetAllFilters}
              style={{
                padding: "5px 10px",
                background: "transparent",
                border: "none",
                color: "#b4f046",
                fontSize: "0.78rem",
                fontWeight: 600,
                cursor: "pointer",
                textDecoration: "underline",
                textUnderlineOffset: "3px",
              }}
            >
              Clear all
            </button>
          </div>
        )}

        {/* Clean Empty State when 0 events exist in database */}
        {events.length === 0 ? (
          <div
            style={{
              background: "linear-gradient(135deg, rgba(22, 27, 24, 0.88), rgba(16, 20, 18, 0.96))",
              backdropFilter: "blur(18px)",
              border: "1px solid rgba(180, 240, 70, 0.24)",
              borderRadius: "24px",
              padding: "4rem 2rem",
              textAlign: "center",
              maxWidth: "760px",
              margin: "0 auto 3rem",
              boxShadow: "0 25px 70px rgba(0, 0, 0, 0.5), 0 0 30px rgba(180, 240, 70, 0.08)",
            }}
          >
            
            <div
              style={{
                display: "inline-block",
                padding: "4px 12px",
                borderRadius: "9999px",
                background: "rgba(180, 240, 70, 0.12)",
                border: "1px solid rgba(180, 240, 70, 0.28)",
                color: "#b4f046",
                fontSize: "0.74rem",
                fontWeight: 700,
                letterSpacing: "0.06em",
                textTransform: "uppercase",
                marginBottom: "1rem",
              }}
            >
              {siteConfig.brandName} Flagship Series
            </div>
            <h2 style={{ fontSize: "1.85rem", fontWeight: 800, color: "#f3f5f4", marginBottom: "0.85rem", lineHeight: 1.25 }}>
              Upcoming Events &amp; Challenges
            </h2>
            <p style={{ color: "#95a39b", fontSize: "1rem", lineHeight: 1.6, maxWidth: "560px", margin: "0 auto 2rem" }}>
              Schedules and registration forms will appear here as soon as the next event is published.
            </p>
            <div style={{ display: "flex", justifyContent: "center", gap: "12px", flexWrap: "wrap" }}>
              <Link
                href="/co-host"
                className="btn btn-primary"
                style={{ padding: "12px 24px", fontSize: "0.92rem", fontWeight: 700 }}
              >
                Co-Host or Sponsor an Event →
              </Link>
              <a
                href={siteConfig.instagramHref}
                target="_blank"
                rel="noreferrer"
                aria-label={`Follow ${siteConfig.brandName} on Instagram for announcements`}
                className="btn btn-ghost"
                style={{ padding: "12px 20px", fontSize: "0.92rem", display: "inline-flex", alignItems: "center", gap: "8px" }}
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <rect width="20" height="20" x="2" y="2" rx="5" ry="5" />
                  <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
                  <line x1="17.5" x2="17.51" y1="6.5" y2="6.5" />
                </svg>
                <span>Follow on Instagram ↗</span>
              </a>
            </div>
          </div>
        ) : (
          <>
            {/* ================================================================= */}
            {/* FLAGSHIP SPOTLIGHT BANNER                                         */}
            {/* ================================================================= */}
            {spotlightEvent && !hasActiveCriteria && (
              <section
                style={{
                  marginBottom: "3.5rem",
                  background: "#161b18",
                  border: "1px solid rgba(180, 240, 70, 0.28)",
                  borderRadius: "20px",
                  padding: "clamp(1.5rem, 4vw, 2.5rem)",
                  position: "relative",
                  overflow: "hidden",
                }}
              >

                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))", gap: "2rem", alignItems: "center" }}>
                  <div>
                    <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "10px", marginBottom: "1rem" }}>
                      <HostingBadge type={spotlightEvent.hostingType} partnerName={spotlightEvent.partnerName} />
                      <span style={{ fontSize: "0.72rem", color: "#b4f046", fontWeight: 700, padding: "3px 9px", borderRadius: "9999px", background: "rgba(180, 240, 70, 0.14)", border: "1px solid rgba(180, 240, 70, 0.3)" }}>
                        ● REGISTRATION OPEN
 </span>
                    </div>

                    <h2 style={{ fontSize: "clamp(1.6rem, 3vw, 2.4rem)", fontWeight: 800, color: "#f8fafc", lineHeight: 1.2, marginBottom: "0.75rem" }}>
                      {spotlightEvent.title}
                    </h2>

                    <p style={{ color: "#cbd5e1", fontSize: "0.95rem", lineHeight: 1.5, marginBottom: "1.25rem" }}>
                      {spotlightEvent.tagline || spotlightEvent.description.slice(0, 160) + "..."}
                    </p>

                    <div style={{ display: "flex", flexWrap: "wrap", gap: "1.25rem", fontSize: "0.85rem", color: "#94a3b8", marginBottom: "1.5rem" }}>
                      <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                        
                        <span>{new Date(spotlightEvent.startDate).toLocaleDateString("en-IN", { month: "short", day: "numeric", year: "numeric" })}</span>
                      </div>
                      <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                        
                        <span>{spotlightEvent.venue}</span>
                      </div>
                      {spotlightEvent.prizePool && (
                        <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                          
                          <strong style={{ color: "#e7d8a8" }}>{spotlightEvent.prizePool}</strong>
                        </div>
                      )}
                    </div>

                    {/* Problem Statements Badge if enabled */}
                    {(() => {
                      const spotlightRawPs = Array.isArray(spotlightEvent.problemStatements) && spotlightEvent.problemStatements.length > 0
                        ? spotlightEvent.problemStatements
                        : (Array.isArray(spotlightEvent.formConfig?.problemStatement?.options) ? spotlightEvent.formConfig.problemStatement.options : []);
                      const spotlightPsList = spotlightRawPs.filter((s: unknown): s is string => typeof s === "string" && s.trim().length > 0);
                      const showSpotlightPs = spotlightEvent.showProblemStatements !== false && spotlightPsList.length > 0;
                      if (!showSpotlightPs) return null;

                      return (
                        <div style={{ marginBottom: "1.25rem" }}>
                          <Link
                            href={`/events/${spotlightEvent.slug}?tab=problem-statements`}
                            style={{
                              display: "inline-flex",
                              alignItems: "center",
                              gap: "8px",
                              padding: "6px 14px",
                              borderRadius: "9999px",
                              background: "linear-gradient(135deg, rgba(180, 240, 70, 0.14), rgba(125, 211, 252, 0.08))",
                              border: "1px solid rgba(180, 240, 70, 0.42)",
                              color: "#f8fafc",
                              fontSize: "0.82rem",
                              fontWeight: 600,
                              textDecoration: "none",
                              boxShadow: "0 4px 15px rgba(180, 240, 70, 0.08)",
                              transition: "all 0.2s ease",
                            }}
                          >
                            
                            <span style={{ color: "#b4f046", fontWeight: 700 }}>
                              {spotlightPsList.length} Official Problem Statements Released
 </span>
                            <span style={{ color: "#94a3b8", fontSize: "0.78rem" }}>· Explore Challenges</span>
                            <span style={{ color: "#b4f046", marginLeft: "2px" }}>&rarr;</span>
                          </Link>
                        </div>
                      );
                    })()}

                    {/* Action Buttons */}
                    <div style={{ display: "flex", flexWrap: "wrap", gap: "12px", alignItems: "center" }}>
                      <button
                        type="button"
                        onClick={() => setRegisteringEvent(spotlightEvent)}
                        className="btn btn-primary gfz-cta-btn"
                        style={{ padding: "12px 28px", fontSize: "0.95rem", fontWeight: 700, letterSpacing: "0.02em" }}
                      >
                        <span>Register Now</span>
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                          <line x1="5" y1="12" x2="19" y2="12" />
                          <polyline points="12 5 19 12 12 19" />
                        </svg>
                      </button>

                      <Link
                        href={`/events/${spotlightEvent.slug}`}
                        className="btn btn-ghost gfz-secondary-btn"
                        style={{ padding: "12px 22px", fontSize: "0.95rem" }}
                      >
                        <span>View Schedule &amp; Rules</span>
                        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ opacity: 0.85 }}>
                          <polyline points="9 18 15 12 9 6" />
                        </svg>
                      </Link>
                    </div>
                  </div>

                  {/* Right Column: Countdown Clock & Capacity Gauge */}
                  <div
                    style={{
                      background: "rgba(18, 23, 20, 0.75)",
                      border: "1px solid rgba(255, 255, 255, 0.1)",
                      borderRadius: "18px",
                      padding: "1.75rem",
                      display: "flex",
                      flexDirection: "column",
                      alignItems: "center",
                      textAlign: "center",
                    }}
                  >
                    <span style={{ fontSize: "0.72rem", color: "#64748b", fontWeight: 700, letterSpacing: "0.08em", textTransform: "uppercase", marginBottom: "12px" }}>
                      HACKATHON COMMENCES IN
 </span>

                    <CountdownTimer targetDate={spotlightEvent.startDate} />
                  </div>
                </div>
              </section>
            )}

            {/* ================================================================= */}
            {/* EVENTS CARDS GRID                                                 */}
            {/* ================================================================= */}
            {filteredEvents.length === 0 ? (
              <div style={{ textAlign: "center", padding: "4rem 2rem", background: "rgba(22, 27, 24, 0.48)", borderRadius: "18px", border: "1px dashed rgba(255, 255, 255, 0.12)" }}>
                
                <h3 style={{ color: "#f8fafc", fontSize: "1.3rem", fontWeight: 700, marginBottom: "8px" }}>No Challenges Match Your Filter</h3>
                <p style={{ color: "#94a3b8", fontSize: "0.9rem", maxWidth: "420px", margin: "0 auto 18px" }}>
                  Try choosing &quot;All Challenges&quot; or clearing active filters to see upcoming hackathons, workshops, and coding contests.
                </p>
                <button
                  type="button"
                  onClick={resetAllFilters}
                  className="btn btn-ghost btn-sm"
                >
 Reset All Filters
                </button>
              </div>
            ) : (
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(min(340px, 100%), 1fr))", gap: "1.5rem" }}>
                {filteredEvents.map((event) => {
                  const formCfg = event.formConfig || {};
                  const teamEnabled = Boolean(formCfg.teamRegistration?.enabled);

              return (
                <article
                  key={event._id}
                  style={{
                    background: "rgba(22, 27, 24, 0.92)",
                    border: event.isFeatured ? "1px solid rgba(180, 240, 70, 0.32)" : "1px solid rgba(255, 255, 255, 0.08)",
                    borderRadius: "18px",
                    padding: "1.5rem",
                    display: "flex",
                    flexDirection: "column",
                    position: "relative",
                    transition: "transform 0.2s, box-shadow 0.2s",
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.transform = "translateY(-4px)";
                    e.currentTarget.style.boxShadow = "0 16px 40px rgba(0, 0, 0, 0.5), 0 0 20px rgba(180, 240, 70, 0.08)";
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.transform = "translateY(0)";
                    e.currentTarget.style.boxShadow = "none";
                  }}
                >
                  {/* Top Bar: Hosting Badge & Type */}
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "12px", gap: "8px" }}>
                    <HostingBadge type={event.hostingType} partnerName={event.partnerName} />
                    <span style={{ fontSize: "0.72rem", color: "#94a3b8", textTransform: "uppercase", fontWeight: 700, letterSpacing: "0.05em" }}>
                      {event.eventType.replace(/_/g, " ")}
 </span>
                  </div>

                  {/* Title & Tagline */}
                  <h3 style={{ fontSize: "1.25rem", fontWeight: 800, color: "#f8fafc", lineHeight: 1.3, marginBottom: "8px" }}>
                    <Link href={`/events/${event.slug}`} style={{ color: "inherit", textDecoration: "none" }}>
                      {event.title}
                    </Link>
                  </h3>

                  <p style={{ color: "#94a3b8", fontSize: "0.85rem", lineHeight: 1.5, marginBottom: "1rem", flex: "1 0 auto" }}>
                    {event.tagline || (event.description.length > 130 ? event.description.slice(0, 130) + "..." : event.description)}
                  </p>

                  {/* Logistics Strip */}
                  <div style={{ background: "#111613", border: "1px solid rgba(255, 255, 255, 0.06)", borderRadius: "12px", padding: "11px 13px", marginBottom: "14px", display: "flex", flexDirection: "column", gap: "7px", fontSize: "0.8rem", color: "#cbd5e1" }}>
                    <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#95a39b" strokeWidth="2" style={{ flexShrink: 0 }} aria-hidden="true">
                        <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
                        <line x1="16" y1="2" x2="16" y2="6" />
                        <line x1="8" y1="2" x2="8" y2="6" />
                        <line x1="3" y1="10" x2="21" y2="10" />
                      </svg>
                      <span>{new Date(event.startDate).toLocaleDateString("en-IN", { month: "short", day: "numeric", year: "numeric" })}</span>
                    </div>
                    <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#95a39b" strokeWidth="2" style={{ flexShrink: 0 }} aria-hidden="true">
                        <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" />
                        <circle cx="12" cy="10" r="3" />
                      </svg>
                      <span style={{ whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{event.venue}</span>
                    </div>
                    {event.prizePool && (
                      <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#e7d8a8" strokeWidth="2" style={{ flexShrink: 0 }} aria-hidden="true">
                          <path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6" />
                          <path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18" />
                          <path d="M4 22h16" />
                          <path d="M18 2H6v7a6 6 0 0 0 12 0V2Z" />
                        </svg>
                        <strong style={{ color: "#e7d8a8" }}>{event.prizePool}</strong>
                      </div>
                    )}
                  </div>

                  {/* Format Indicator Badges (Restrained Matte Pills) */}
                  <div style={{ display: "flex", flexWrap: "wrap", gap: "6px", marginBottom: "1.25rem" }}>
                    <span style={{ fontSize: "0.72rem", padding: "3px 9px", borderRadius: "6px", background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.08)", color: "#cbd5e1" }}>
                      {formatMode(event.mode)}
 </span>
                    {teamEnabled ? (
                      <span style={{ fontSize: "0.72rem", padding: "3px 9px", borderRadius: "6px", background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.08)", color: "#cbd5e1" }}>
                        Teams of {formCfg.teamRegistration?.minTeamSize}-{formCfg.teamRegistration?.maxTeamSize}
 </span>
                    ) : (
                      <span style={{ fontSize: "0.72rem", padding: "3px 9px", borderRadius: "6px", background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.08)", color: "#95a39b" }}>
                        Solo Pass
 </span>
                    )}
                    {formCfg.usn?.enabled && (
                      <span style={{ fontSize: "0.72rem", padding: "3px 9px", borderRadius: "6px", background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.08)", color: "#cbd5e1" }}>
                        USN Required
 </span>
                    )}
                    {formCfg.githubUrl?.enabled && (
                      <span style={{ fontSize: "0.72rem", padding: "3px 9px", borderRadius: "6px", background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.08)", color: "#cbd5e1" }}>
                        GitHub Profile
 </span>
                    )}
                    {formCfg.projectTitle?.enabled && (
                      <span style={{ fontSize: "0.72rem", padding: "3px 9px", borderRadius: "6px", background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.08)", color: "#cbd5e1" }}>
                        Project Title
 </span>
                    )}
                    {formCfg.mentor?.enabled && (
                      <span style={{ fontSize: "0.72rem", padding: "3px 9px", borderRadius: "6px", background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.08)", color: "#cbd5e1" }}>
                        Mentor Guide
 </span>
                    )}
                    {event.winners && event.winners.length > 0 && (
                      <span style={{ fontSize: "0.72rem", padding: "3px 9px", borderRadius: "6px", background: "rgba(231, 216, 168, 0.14)", color: "#e7d8a8", border: "1px solid rgba(231, 216, 168, 0.3)", fontWeight: 700 }}>
                        Winners ({event.winners.length})
 </span>
                    )}
                    {(() => {
                      const cardRawPs = Array.isArray(event.problemStatements) && event.problemStatements.length > 0
                        ? event.problemStatements
                        : (Array.isArray(event.formConfig?.problemStatement?.options) ? event.formConfig.problemStatement.options : []);
                      const cardPsList = cardRawPs.filter((s: unknown): s is string => typeof s === "string" && s.trim().length > 0);
                      const showCardPs = event.showProblemStatements !== false && cardPsList.length > 0;
                      if (!showCardPs) return null;
                      return (
                        <Link
                          href={`/events/${event.slug}?tab=problem-statements`}
                          style={{
                            textDecoration: "none",
                            fontSize: "0.72rem",
                            padding: "3px 9px",
                            borderRadius: "6px",
                            background: "rgba(180, 240, 70, 0.12)",
                            color: "#b4f046",
                            border: "1px solid rgba(180, 240, 70, 0.28)",
                            fontWeight: 700,
                            display: "inline-flex",
                            alignItems: "center",
                            gap: "4px",
                          }}
                        >
                          <span>{cardPsList.length} Challenges</span>
                        </Link>
                      );
                    })()}
                  </div>


                  {/* Action Buttons */}
                  <div style={{ display: "flex", gap: "10px", marginTop: "auto", alignItems: "stretch" }}>
                    <button
                      type="button"
                      onClick={() => setRegisteringEvent(event)}
                      className="btn btn-primary gfz-cta-btn"
                      style={{ flex: 1, padding: "11px 16px", fontSize: "0.88rem", fontWeight: 700 }}
                    >
                      <span>Register Now</span>
                      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                        <line x1="5" y1="12" x2="19" y2="12" />
                        <polyline points="12 5 19 12 12 19" />
                      </svg>
                    </button>
                    <Link
                      href={`/events/${event.slug}`}
                      className="btn btn-ghost gfz-secondary-btn"
                      style={{ padding: "11px 16px", fontSize: "0.85rem", whiteSpace: "nowrap" }}
                      title="View complete event breakdown"
                    >
                      <span>Details</span>
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ opacity: 0.85 }}>
                        <polyline points="9 18 15 12 9 6" />
                      </svg>
                    </Link>
                  </div>
                </article>
              );
            })}
              </div>
            )}
          </>
        )}

        {bottomSlot}
      </div>

      {/* =================================================================== */}
      {/* QUICK DYNAMIC REGISTRATION MODAL (HIGH Z-INDEX & PINNED HEADER)     */}
      {/* =================================================================== */}
      {isMounted && registeringEvent && createPortal(
        <div
          className="gfz-events-modal-overlay"
          onClick={() => setRegisteringEvent(null)}
          role="dialog"
          aria-modal="true"
          aria-labelledby="gfz-modal-title"
        >
          <div
            className="gfz-events-modal-card"
            onClick={(e) => e.stopPropagation()}
          >
            {/* FIXED/PINNED MODAL HEADER (Never scrolls away) */}
            <div className="gfz-events-modal-header">
              <div style={{ flex: 1, minWidth: 0 }}>
                <HostingBadge type={registeringEvent.hostingType} partnerName={registeringEvent.partnerName} />
                <h2 id="gfz-modal-title" className="gfz-events-modal-title">
                  Register for {registeringEvent.title}
                </h2>
                <p className="gfz-events-modal-subtitle">
                  Fill in your details below to secure your free event pass.
                </p>
              </div>
              <button
                type="button"
                className="gfz-events-modal-close-btn"
                onClick={() => setRegisteringEvent(null)}
                aria-label="Close modal"
              >
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                  <line x1="18" y1="6" x2="6" y2="18" />
                  <line x1="6" y1="6" x2="18" y2="18" />
                </svg>
              </button>
            </div>

            {/* SCROLLABLE FORM BODY (Isolated scroll, sleek scrollbar) */}
            <div className="gfz-events-modal-body">
              <DynamicRegistrationForm
                event={registeringEvent}
                onCancel={() => setRegisteringEvent(null)}
              />
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* Modal Overlay & Smooth Scroll Isolation CSS */}
      <style jsx global>{`
        .gfz-events-modal-overlay {
          position: fixed;
          inset: 0;
          z-index: 99999;
          background: rgba(8, 11, 9, 0.88);
          -webkit-backdrop-filter: blur(16px);
          backdrop-filter: blur(16px);
          display: flex;
          align-items: center;
          justify-content: center;
          padding: 16px;
          overscroll-behavior: contain;
          animation: gfzModalFadeIn 0.2s cubic-bezier(0.16, 1, 0.3, 1);
        }

        .gfz-events-modal-card {
          position: relative;
          width: 100%;
          max-width: 760px;
          max-height: min(92vh, 880px);
          display: flex;
          flex-direction: column;
          background: linear-gradient(160deg, rgba(22, 27, 24, 0.98), rgba(13, 17, 15, 0.99));
          border: 1px solid rgba(255, 255, 255, 0.1);
          border-radius: 22px;
          box-shadow: 0 25px 80px rgba(0, 0, 0, 0.85), 0 0 50px rgba(180, 240, 70, 0.08);
          overflow: hidden;
          animation: gfzModalSlideUp 0.25s cubic-bezier(0.16, 1, 0.3, 1);
        }

        .gfz-events-modal-header {
          flex-shrink: 0;
          display: flex;
          justify-content: space-between;
          align-items: flex-start;
          gap: 14px;
          padding: 18px 24px 14px;
          border-bottom: 1px solid rgba(255, 255, 255, 0.08);
          background: rgba(18, 23, 20, 0.9);
          -webkit-backdrop-filter: blur(12px);
          backdrop-filter: blur(12px);
          z-index: 2;
        }

        .gfz-events-modal-title {
          font-size: clamp(1.2rem, 2.5vw, 1.45rem);
          font-weight: 800;
          color: #f3f5f4;
          margin-top: 6px;
          line-height: 1.25;
        }

        .gfz-events-modal-subtitle {
          font-size: 0.82rem;
          color: #95a39b;
          margin-top: 4px;
          line-height: 1.4;
        }

        .gfz-events-modal-close-btn {
          flex-shrink: 0;
          width: 36px;
          height: 36px;
          border-radius: 50%;
          border: 1px solid rgba(255, 255, 255, 0.12);
          background: rgba(255, 255, 255, 0.04);
          color: #94a3b8;
          cursor: pointer;
          display: flex;
          align-items: center;
          justify-content: center;
          transition: all 0.2s cubic-bezier(0.16, 1, 0.3, 1);
        }

        .gfz-events-modal-close-btn:hover {
          background: rgba(239, 68, 68, 0.2);
          border-color: rgba(239, 68, 68, 0.4);
          color: #fca5a5;
          transform: scale(1.08);
        }

        .gfz-events-modal-body {
          flex: 1 1 auto;
          overflow-y: auto;
          -webkit-overflow-scrolling: touch;
          overscroll-behavior: contain;
          padding: 20px 24px 28px;
        }

        /* Modern Custom Scrollbar for Modal Body */
        .gfz-events-modal-body::-webkit-scrollbar {
          width: 6px;
        }
        .gfz-events-modal-body::-webkit-scrollbar-track {
          background: rgba(13, 17, 15, 0.5);
        }
        .gfz-events-modal-body::-webkit-scrollbar-thumb {
          background: rgba(180, 240, 70, 0.25);
          border-radius: 9999px;
        }
        .gfz-events-modal-body::-webkit-scrollbar-thumb:hover {
          background: rgba(180, 240, 70, 0.5);
        }

        @keyframes gfzModalFadeIn {
          from {
            opacity: 0;
          }
          to {
            opacity: 1;
          }
        }

        @keyframes gfzModalSlideUp {
          from {
            opacity: 0;
            transform: translateY(20px) scale(0.98);
          }
          to {
            opacity: 1;
            transform: translateY(0) scale(1);
          }
        }

        /* High-Affordance Button System */
        .btn {
          display: inline-flex !important;
          align-items: center !important;
          justify-content: center !important;
          gap: 8px !important;
          font-family: inherit !important;
          font-weight: 700 !important;
          cursor: pointer !important;
          border-radius: 10px !important;
          border: 1px solid transparent !important;
          transition: all 0.2s cubic-bezier(0.16, 1, 0.3, 1) !important;
          user-select: none !important;
          text-decoration: none !important;
          line-height: 1.4 !important;
          white-space: nowrap !important;
          box-sizing: border-box !important;
        }

        .btn:active {
          transform: translateY(1px) !important;
        }

        .btn-primary,
        .gfz-cta-btn {
          background: linear-gradient(135deg, #b4f046 0%, #b4f046 100%) !important;
          color: #0d110f !important;
          border: 1px solid rgba(180, 240, 70, 0.55) !important;
          box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.35), 0 8px 22px -6px rgba(180, 240, 70, 0.35) !important;
        }

        .btn-primary:hover,
        .gfz-cta-btn:hover {
          background: linear-gradient(135deg, #b4f046 0%, #b4f046 100%) !important;
          border-color: rgba(217, 249, 157, 0.72) !important;
          box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.45), 0 12px 28px -6px rgba(180, 240, 70, 0.48) !important;
          transform: translateY(-1px) !important;
          color: #0d110f !important;
        }

        .btn-ghost,
        .gfz-secondary-btn {
          background: rgba(27, 33, 29, 0.88) !important;
          color: #f3f5f4 !important;
          border: 1px solid rgba(255, 255, 255, 0.14) !important;
          box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.06), 0 2px 10px rgba(0, 0, 0, 0.32) !important;
        }

        .btn-ghost:hover,
        .gfz-secondary-btn:hover {
          background: rgba(255, 255, 255, 0.1) !important;
          border-color: rgba(180, 240, 70, 0.45) !important;
          color: #ffffff !important;
          box-shadow: 0 8px 22px -6px rgba(0, 0, 0, 0.48) !important;
          transform: translateY(-1px) !important;
        }

        .btn-sm {
          padding: 6px 12px !important;
          font-size: 0.8rem !important;
          border-radius: 8px !important;
        }

        .gfz-discovery-bar {
          position: relative;
          z-index: 20;
          background: rgba(22, 27, 24, 0.85);
          backdrop-filter: blur(14px);
          border: 1px solid rgba(255, 255, 255, 0.08);
          border-radius: 18px;
          padding: 0.9rem;
          display: flex;
          flex-direction: column;
          gap: 12px;
        }

        .gfz-discovery-top {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 10px;
        }

        .gfz-hosting-dd {
          position: relative;
          width: 100%;
        }

        .gfz-hosting-trigger {
          width: 100%;
          height: 44px;
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 10px;
          padding: 0 14px;
          border-radius: 12px;
          border: 1px solid rgba(255, 255, 255, 0.12);
          background: #121714;
          color: #f3f5f4;
          font-size: 0.85rem;
          cursor: pointer;
          transition: border-color 0.2s ease, background 0.2s ease, box-shadow 0.2s ease;
          box-sizing: border-box;
        }

        .gfz-hosting-trigger:hover,
        .gfz-hosting-trigger[aria-expanded="true"] {
          border-color: rgba(180, 240, 70, 0.55);
          background: #1b211d;
          box-shadow: 0 0 0 1px rgba(180, 240, 70, 0.2);
        }

        .gfz-hosting-trigger-left {
          display: flex;
          align-items: center;
          gap: 8px;
          min-width: 0;
          flex: 1;
        }

        .gfz-hosting-kicker {
          font-size: 0.7rem;
          font-weight: 700;
          letter-spacing: 0.08em;
          text-transform: uppercase;
          color: #94a3b8;
          flex-shrink: 0;
        }

        .gfz-hosting-value {
          font-weight: 700;
          color: #f8fafc;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }

        .gfz-hosting-chevron {
          flex-shrink: 0;
          transition: transform 0.2s ease;
        }

        .gfz-hosting-chevron.is-open {
          transform: rotate(180deg);
        }

        .gfz-hosting-menu {
          position: absolute;
          top: calc(100% + 6px);
          left: 0;
          right: 0;
          z-index: 40;
          padding: 6px;
          border-radius: 14px;
          background: rgba(22, 27, 24, 0.98);
          backdrop-filter: blur(16px);
          border: 1px solid rgba(255, 255, 255, 0.12);
          box-shadow: 0 20px 44px -10px rgba(0, 0, 0, 0.72);
          display: flex;
          flex-direction: column;
          gap: 4px;
        }

        .gfz-hosting-option {
          width: 100%;
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 8px;
          padding: 10px 12px;
          border-radius: 10px;
          border: 1px solid transparent;
          background: transparent;
          color: #95a39b;
          font-size: 0.84rem;
          font-weight: 500;
          text-align: left;
          cursor: pointer;
          transition: background 0.16s ease, color 0.16s ease, border-color 0.16s ease;
        }

        .gfz-hosting-option:hover {
          background: rgba(255, 255, 255, 0.06);
          color: #f3f5f4;
        }

        .gfz-hosting-option.is-active {
          background: rgba(180, 240, 70, 0.14);
          border-color: rgba(180, 240, 70, 0.4);
          color: #b4f046;
          font-weight: 700;
        }

        .gfz-search-filter-row {
          display: flex;
          flex-wrap: nowrap;
          align-items: center;
          gap: 10px;
          flex: 1;
          min-width: 0;
          width: 100%;
        }

        .gfz-search-wrap {
          position: relative;
          flex: 1;
          min-width: 0;
        }

        .gfz-search-icon {
          position: absolute;
          left: 12px;
          top: 50%;
          transform: translateY(-50%);
          pointer-events: none;
        }

        .gfz-search-input {
          width: 100%;
          height: 44px;
          background: #121714;
          color: #f3f5f4;
          border: 1px solid rgba(255, 255, 255, 0.12);
          border-radius: 12px;
          padding-left: 36px;
          font-size: 0.85rem;
          outline: none;
          box-sizing: border-box;
          transition: border-color 0.2s ease, box-shadow 0.2s ease;
        }

        .gfz-search-input::placeholder {
          color: #7d8c84;
        }

        .gfz-search-input:focus {
          border-color: rgba(180, 240, 70, 0.65);
          box-shadow: 0 0 0 1px rgba(180, 240, 70, 0.22);
        }

        .gfz-search-clear {
          position: absolute;
          right: 8px;
          top: 50%;
          transform: translateY(-50%);
          width: 24px;
          height: 24px;
          border-radius: 9999px;
          border: none;
          background: rgba(255, 255, 255, 0.12);
          color: #f3f5f4;
          font-size: 0.9rem;
          line-height: 1;
          cursor: pointer;
          display: inline-flex;
          align-items: center;
          justify-content: center;
        }

        .gfz-filters-btn {
          height: 44px;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 7px;
          padding: 0 14px;
          border-radius: 12px;
          border: 1px solid rgba(255, 255, 255, 0.12);
          background: #121714;
          color: #f3f5f4;
          font-size: 0.84rem;
          font-weight: 600;
          cursor: pointer;
          transition: all 0.2s ease;
          white-space: nowrap;
          flex-shrink: 0;
          box-sizing: border-box;
        }

        .gfz-filters-btn:hover {
          border-color: rgba(180, 240, 70, 0.55);
          background: #1b211d;
        }

        .gfz-filters-btn.is-active {
          border-color: rgba(180, 240, 70, 0.65);
          background: rgba(180, 240, 70, 0.14);
        }

        .gfz-filters-count {
          min-width: 19px;
          height: 19px;
          padding: 0 5px;
          border-radius: 9999px;
          background: #b4f046;
          color: #0d110f;
          font-size: 0.7rem;
          font-weight: 800;
          display: inline-flex;
          align-items: center;
          justify-content: center;
        }

        .gfz-filter-drawer {
          border-top: 1px solid rgba(255, 255, 255, 0.08);
          padding-top: 12px;
          display: flex;
          flex-direction: column;
          gap: 12px;
        }

        .gfz-filter-grid {
          display: grid;
          gap: 10px;
        }

        .gfz-filter-field {
          min-width: 0;
        }

        .gfz-filter-label {
          display: block;
          font-size: 0.68rem;
          font-weight: 600;
          text-transform: uppercase;
          letter-spacing: 0.07em;
          color: #94a3b8;
          margin-bottom: 5px;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }

        .gfz-filter-select {
          width: 100%;
          height: 40px;
          background: #121714;
          color: #f3f5f4;
          color-scheme: dark;
          border: 1px solid rgba(255, 255, 255, 0.12);
          border-radius: 10px;
          padding: 0 10px;
          font-size: 0.82rem;
          box-sizing: border-box;
          transition: border-color 0.2s ease;
        }

        .gfz-filter-select:focus {
          outline: none;
          border-color: rgba(180, 240, 70, 0.65);
        }

        @media (max-width: 767px) {
          .gfz-discovery-top {
            flex-direction: column;
            align-items: stretch;
          }
          .gfz-filter-grid {
            grid-template-columns: repeat(2, minmax(0, 1fr));
            gap: 10px;
          }
        }

        @media (min-width: 768px) {
          .gfz-discovery-bar {
            padding: 1rem 1.25rem;
            gap: 14px;
          }
          .gfz-discovery-top {
            flex-direction: row;
            align-items: center;
            gap: 12px;
          }
          .gfz-hosting-dd {
            width: 280px;
            flex-shrink: 0;
          }
          .gfz-search-filter-row {
            justify-content: flex-end;
          }
          .gfz-search-wrap {
            max-width: 340px;
          }
          .gfz-filter-grid {
            grid-template-columns: repeat(4, minmax(0, 1fr));
            gap: 12px;
          }
        }

        @media (max-width: 640px) {
          .gfz-events-modal-overlay {
            padding: 8px;
          }
          .gfz-events-modal-card {
            max-height: 96vh;
            border-radius: 18px;
          }
          .gfz-events-modal-header {
            padding: 14px 16px 12px;
          }
          .gfz-events-modal-body {
            padding: 14px 16px 20px;
          }
        }
      `}</style>
    </main>
  );
}
