"use client";

import { useState, useEffect, useCallback } from "react";
import { signOut, useSession } from "next-auth/react";

type ActivityItem = {
  _id: string;
  action: string;
  actor: string;
  entityType?: "event" | "admin" | "auth" | "system";
  entityId?: string;
  description: string;
  details?: Record<string, any>;
  createdAt: string;
};

type ActivityCounts = {
  all: number;
  event: number;
  admin: number;
  auth: number;
};

const ENTITY_TABS = [
  { id: "all", label: "All Activity", shortLabel: "All Activity" },
  { id: "event", label: "Events & Judging", shortLabel: "Events" },
  { id: "admin", label: "Admin Team", shortLabel: "Admin Team" },
  { id: "auth", label: "Security & Auth", shortLabel: "Security" },
];

function resolveEntityType(item: ActivityItem): "event" | "admin" | "auth" | "system" {
  if (item.entityType && ["event", "admin", "auth", "system"].includes(item.entityType)) {
    return item.entityType;
  }
  const act = (item.action || "").toLowerCase();
  if (act.includes("event") || act.includes("registration") || act.includes("evaluat")) return "event";
  if (act.includes("admin_account") || act.includes("admin_team")) return "admin";
  if (
    act.includes("auth") ||
    act.includes("login") ||
    act.includes("otp") ||
    act.includes("lock") ||
    act.includes("unlock")
  ) {
    return "auth";
  }
  return "system";
}

function formatActionTitle(action: string): string {
  const map: Record<string, string> = {
    system_audit_initialized: "SYSTEM ONLINE",
    lead_created: "NEW INQUIRY",
    lead_status_updated: "STATUS UPDATE",
    lead_deleted: "INQUIRY REMOVED",
    review_submitted: "NEW ENDORSEMENT",
    review_status_updated: "REVIEW STATUS",
    review_deleted: "REVIEW REMOVED",
    admin_account_created: "ADMIN ADDED",
    admin_account_updated: "ADMIN UPDATED",
    admin_account_deleted: "ADMIN REMOVED",
    admin_login_success: "LOGIN SUCCESS",
    admin_login_failed: "LOGIN FAILED",
    admin_account_locked: "ACCOUNT LOCKED",
    admin_account_unlocked: "ACCOUNT UNLOCKED",
    otp_generated: "OTP ISSUED",
    otp_verified: "OTP VERIFIED",
    event_visibility_updated: "EVENT VISIBILITY",
  };
  return map[action] || action.replace(/_/g, " ").toUpperCase();
}

function getActionMeta(action: string) {
  const act = action.toLowerCase();
  const label = formatActionTitle(action);

  if (act.includes("delete") || act.includes("lock") || act.includes("purged") || act.includes("failed") || act.includes("removed")) {
    return {
      label,
      color: "#f87171",
      bg: "rgba(239, 68, 68, 0.12)",
      border: "rgba(239, 68, 68, 0.3)",
    };
  }
  if (act.includes("create") || act.includes("submitted") || act.includes("added")) {
    return {
      label,
      color: "#b4f046",
      bg: "rgba(180, 240, 70, 0.12)",
      border: "rgba(180, 240, 70, 0.3)",
    };
  }
  if (act.includes("login") || act.includes("otp") || act.includes("unlock") || act.includes("auth")) {
    return {
      label,
      color: "#e7d8a8",
      bg: "rgba(231, 216, 168, 0.12)",
      border: "rgba(231, 216, 168, 0.3)",
    };
  }
  return {
    label,
    color: "#b4f046",
    bg: "rgba(180, 240, 70, 0.1)",
    border: "rgba(125, 211, 252, 0.3)",
  };
}

function formatActor(actor: string): string {
  if (!actor || actor.toLowerCase() === "system") return "System Engine";
  if (actor.toLowerCase() === "mahanteshgouda") return "Mahanteshgouda (CRM)";
  if (actor.toLowerCase() === "website_visitor") return "Prospective Partner";
  if (actor.toLowerCase() === "rohit") return "Rohit (Partner)";
  return actor;
}

function formatActorInitial(actor: string): string {
  const clean = formatActor(actor);
  return clean.charAt(0).toUpperCase();
}

function sanitizeNarrative(text: string): string {
  if (!text) return "";
  return text
    .replace(/\bclient endorsement\b/gi, "partner endorsement")
    .replace(/\bclient review\b/gi, "partner endorsement")
    .replace(/\bnew client\b/gi, "new partner")
    .replace(/\bclient\b/gi, "partner")
    .replace(/\bclients\b/gi, "partners");
}

function formatDescription(item: ActivityItem): string {
  const rawDesc = item.description || "";
  const act = item.action.toLowerCase();

  if (!rawDesc || rawDesc === item.action || rawDesc === "lead_created" || rawDesc === "review_submitted") {
    if (act.includes("lead_created")) {
      return `New consultation intake submitted by ${formatActor(item.actor)}${
        item.details?.service ? ` for ${item.details.service}` : ""
      }`;
    }
    if (act.includes("review_submitted")) {
      return `Endorsement submitted by ${formatActor(item.actor)}${
        item.details?.rating ? ` (${item.details.rating})` : ""
      }`;
    }
    if (act.includes("audit_initialized")) {
      return "System audit logging engine active across all services";
    }
    return item.action.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
  }

  return sanitizeNarrative(rawDesc);
}

function formatTimestampParts(iso: string) {
  try {
    const d = new Date(iso);
    const date = d.toLocaleDateString("en-IN", {
      day: "numeric",
      month: "short",
      year: "numeric",
    });
    const time = d.toLocaleTimeString("en-IN", {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hour12: true,
    });
    return { date, time };
  } catch {
    return { date: iso, time: "" };
  }
}

function formatRelativeTime(iso: string): string {
  try {
    const d = new Date(iso);
    const diffSec = Math.floor((Date.now() - d.getTime()) / 1000);
    if (diffSec < 45) return "just now";
    if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`;
    if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`;
    if (diffSec < 604800) return `${Math.floor(diffSec / 86400)}d ago`;
    return d.toLocaleDateString("en-IN", { month: "short", day: "numeric" });
  } catch {
    return "";
  }
}

function getEntityConfig(entityType: string) {
  switch (entityType) {
    case "event":
      return { className: "audit-entity-tag audit-entity-event", label: "Event" };
    case "admin":
      return { className: "audit-entity-tag audit-entity-admin", label: "Admin" };
    case "auth":
      return { className: "audit-entity-tag audit-entity-auth", label: "Security" };
    default:
      return { className: "audit-entity-tag audit-entity-system", label: "System" };
  }
}

export function ActivityDashboard() {
  const { data: session } = useSession();
  const [activities, setActivities] = useState<ActivityItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [selectedEntity, setSelectedEntity] = useState("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [activeItem, setActiveItem] = useState<ActivityItem | null>(null);
  const [inspectorView, setInspectorView] = useState<"formatted" | "raw">("formatted");
  const [copiedPayload, setCopiedPayload] = useState(false);
  const [copiedId, setCopiedId] = useState(false);
  const [profileModalOpen, setProfileModalOpen] = useState(false);
  const [counts, setCounts] = useState<ActivityCounts>({
    all: 0,
    event: 0,
    admin: 0,
    auth: 0,
  });

  const isSuper = (session?.user as any)?.role === "superadmin";
  const isReadOnly = !isSuper && (session?.user as any)?.permission === "read";

  const fetchActivities = useCallback(async () => {
    try {
      setLoading(true);
      setLoadError(null);
      const params = new URLSearchParams();
      if (selectedEntity !== "all") params.set("entityType", selectedEntity);
      if (searchQuery.trim()) params.set("search", searchQuery.trim());
      params.set("limit", "100");

      const res = await fetch(`/api/activity?${params.toString()}`);
      if (res.ok) {
        const data = await res.json();
        setActivities(data.activities || []);
        if (data.counts) {
          setCounts(data.counts);
        }
      } else {
        setLoadError("Failed to load audit telemetry.");
      }
    } catch {
      setLoadError("Network error loading audit telemetry.");
    } finally {
      setLoading(false);
    }
  }, [selectedEntity, searchQuery]);

  useEffect(() => {
    fetchActivities();
  }, [fetchActivities]);

  // Keyboard accessibility: Escape closes active modal
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setActiveItem(null);
        setProfileModalOpen(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  const handleCopy = (text: string, type: "payload" | "id") => {
    try {
      navigator.clipboard.writeText(text);
      if (type === "payload") {
        setCopiedPayload(true);
        setTimeout(() => setCopiedPayload(false), 2000);
      } else {
        setCopiedId(true);
        setTimeout(() => setCopiedId(false), 2000);
      }
    } catch {
      // ignore
    }
  };

  // Aggregated KPI counts
  const totalDisplay = counts.all || activities.length;
  const eventDisplay = counts.event || activities.filter((a) => resolveEntityType(a) === "event").length;
  const adminDisplay = counts.admin || activities.filter((a) => resolveEntityType(a) === "admin").length;
  const authDisplay = counts.auth || activities.filter((a) => resolveEntityType(a) === "auth").length;

  return (
    <div>
      <div className="admin-bg" aria-hidden="true" />

      {/* Top Navbar */}
      <header className="topbar">
        <div className="brand">
          <div className="brand-mark">
            <img src="/icons/icon-192.png" alt={process.env.NEXT_PUBLIC_BRAND_NAME || "GearSprint"} className="brand-mark-img" />
          </div>
          <div className="brand-text">
            <span className="brand-name">{process.env.NEXT_PUBLIC_BRAND_NAME || "GearSprint"}</span>
          </div>
        </div>

        {/* Navigation Tabs */}
        <nav className="admin-nav-tabs" aria-label="Main management sections">
          <a href="/events" className="admin-nav-tab">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
              <line x1="16" y1="2" x2="16" y2="6" />
              <line x1="8" y1="2" x2="8" y2="6" />
              <line x1="3" y1="10" x2="21" y2="10" />
            </svg>
            <span className="nav-label-full">Events &amp; Hackathons</span>
            <span className="nav-label-short">Events</span>
          </a>
          <a href="/co-host" className="admin-nav-tab">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
              <circle cx="9" cy="7" r="4" />
              <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
              <path d="M16 3.13a4 4 0 0 1 0 7.75" />
            </svg>
            <span className="nav-label-full">Co-Host Inquiries</span>
            <span className="nav-label-short">Co-Host</span>
          </a>
          <a href="/activity" className="admin-nav-tab active">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <polyline points="22 12 18 12 15 21 9 3 6 12 2 12" />
            </svg>
            <span className="nav-label-full">Activity Audit</span>
            <span className="nav-label-short">Activity</span>
          </a>
          {isSuper && (
            <a href="/admins" className="admin-nav-tab">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
                <circle cx="9" cy="7" r="4" />
                <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
                <path d="M16 3.13a4 4 0 0 1 0 7.75" />
              </svg>
              <span className="nav-label-full">Admin Team</span>
              <span className="nav-label-short">Admins</span>
            </a>
          )}
        </nav>

        <div className="topbar-actions">
          <button
            type="button"
            onClick={() => setProfileModalOpen(true)}
            className="user-indicator"
            style={{ cursor: "pointer", border: "none" }}
            title="Click to view your administrator profile"
          >
            <span>{session?.user?.name || session?.user?.email || "Admin"}</span>
          </button>
          <button
            type="button"
            onClick={() => signOut({ callbackUrl: "/login" })}
            className="btn btn-ghost btn-sm"
            title="Sign out of CRM portal"
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
              <polyline points="16 17 21 12 16 7" />
              <line x1="21" y1="12" x2="9" y2="12" />
            </svg>
            <span>Sign out</span>
          </button>
        </div>
      </header>

      <div className="admin-shell">
        {isReadOnly && (
          <div style={{ padding: "10px 16px", borderRadius: "10px", background: "rgba(231, 216, 168, 0.08)", border: "1px solid rgba(231, 216, 168, 0.28)", color: "#e7d8a8", fontSize: "0.82rem", marginBottom: "1.25rem", display: "flex", alignItems: "center", gap: "10px" }}>
            <span style={{ fontSize: "1.1rem" }}>ℹ</span>
            <span><strong>Read-Only Mode:</strong> You have view privileges. Modifying records or managing security settings requires Write permission from a Super Administrator.</span>
          </div>
        )}

        {/* Page Hero Header */}
        <div className="page-header">
          <div className="page-header-info">
            <div className="page-badge">AUDIT TELEMETRY</div>
            <h1 className="page-title">Activity Audit &amp; Event Stream</h1>
          </div>
          <div className="page-header-actions">
            <button
              type="button"
              onClick={() => fetchActivities()}
              className="btn btn-ghost"
              title="Refresh activity logs"
            >
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M21.5 2v6h-6M21.34 15.57a10 10 0 1 1-.57-8.38l5.67-5.67" />
              </svg>
              <span>Refresh Feed</span>
            </button>
          </div>
        </div>

        {/* Stats Grid (KPI Cards) */}
        <section
          className="stat-grid"
          style={{ gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))", gap: "1rem" }}
          aria-label="Activity overview metrics"
        >
          <div className="stat-card">
            <div className="stat-head">
              <span className="stat-label">Total Events</span>
              <div className="stat-icon-wrap" style={{ "--stat-bg": "rgba(125, 211, 252, 0.12)", "--stat-color": "#b4f046" } as React.CSSProperties}>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <polyline points="22 12 18 12 15 21 9 3 6 12 2 12" />
                </svg>
              </div>
            </div>
            <div className="stat-value">{totalDisplay}</div>
            <div className="stat-footnote">Recorded telemetry items</div>
          </div>

          <div className="stat-card">
            <div className="stat-head">
              <span className="stat-label">Events &amp; Judging</span>
              <div className="stat-icon-wrap" style={{ "--stat-bg": "rgba(180, 240, 70, 0.1)", "--stat-color": "#b4f046" } as React.CSSProperties}>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
                  <line x1="16" y1="2" x2="16" y2="6" />
                  <line x1="8" y1="2" x2="8" y2="6" />
                  <line x1="3" y1="10" x2="21" y2="10" />
                </svg>
              </div>
            </div>
            <div className="stat-value" style={{ color: "#b4f046" }}>{eventDisplay}</div>
            <div className="stat-footnote">Registrations &amp; evaluations</div>
          </div>

          <div className="stat-card">
            <div className="stat-head">
              <span className="stat-label">Admin Actions</span>
              <div className="stat-icon-wrap" style={{ "--stat-bg": "rgba(192, 132, 252, 0.12)", "--stat-color": "#e7d8a8" } as React.CSSProperties}>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
                  <circle cx="9" cy="7" r="4" />
                </svg>
              </div>
            </div>
            <div className="stat-value" style={{ color: "#e7d8a8" }}>{adminDisplay}</div>
            <div className="stat-footnote">Team management logs</div>
          </div>

          <div className="stat-card">
            <div className="stat-head">
              <span className="stat-label">Security &amp; Auth</span>
              <div className="stat-icon-wrap" style={{ "--stat-bg": "rgba(180, 240, 70, 0.12)", "--stat-color": "#b4f046" } as React.CSSProperties}>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
                  <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                </svg>
              </div>
            </div>
            <div className="stat-value" style={{ color: "#b4f046" }}>{authDisplay}</div>
            <div className="stat-footnote">Logins &amp; OTP tokens</div>
          </div>
        </section>

        {/* Filters and Search Toolbar */}
        <div className="toolbar" style={{ marginTop: "1.5rem" }}>
          <div className="pill-row activity-category-grid" role="tablist" aria-label="Filter activity records">
            {ENTITY_TABS.map((tab) => {
              let count = totalDisplay;
              if (tab.id === "event") count = eventDisplay;
              else if (tab.id === "admin") count = adminDisplay;
              else if (tab.id === "auth") count = authDisplay;

              return (
                <button
                  key={tab.id}
                  type="button"
                  className="pill"
                  role="tab"
                  aria-selected={selectedEntity === tab.id}
                  data-active={selectedEntity === tab.id ? "true" : "false"}
                  onClick={() => setSelectedEntity(tab.id)}
                >
                  <span className="pill-label-full">{tab.label}</span>
                  <span className="pill-label-short">{tab.shortLabel}</span>
                  <span className="pill-badge">{count}</span>
                </button>
              );
            })}
          </div>

          <div className="search-box">
            <svg
              className="search-icon"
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
              <circle cx="11" cy="11" r="8" />
              <line x1="21" y1="21" x2="16.65" y2="16.65" />
            </svg>
            <input
              type="search"
              placeholder="Search by actor, action, or narrative…"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="search-input"
              aria-label="Search activity records"
            />
          </div>
        </div>

        {/* Main Table Card */}
        <div className="table-card">
          {loading ? (
            <div style={{ padding: "0.75rem 0" }} aria-label="Loading activity telemetry">
              {[0, 1, 2, 3, 4].map((i) => (
                <div key={i} className="skeleton-row" />
              ))}
            </div>
          ) : loadError ? (
            <div className="state-box">
              <div className="state-title">Unable to load audit telemetry</div>
              <p>{loadError}</p>
              <button
                type="button"
                onClick={fetchActivities}
                className="btn btn-ghost btn-sm"
                style={{ marginTop: "1rem" }}
              >
                Retry
              </button>
            </div>
          ) : activities.length === 0 ? (
            <div className="state-box">
              <div className="state-title">No telemetry events found</div>
              <p>
                {searchQuery
                  ? "No activity matched your search criteria. Try a different search query or select another filter tab."
                  : "All creation, status modification, deletion, and authentication security telemetry across Events will appear here in real-time."}
              </p>
            </div>
          ) : (
            <div className="table-scroll">
              <table className="leads-table">
                <thead>
                  <tr>
                    <th style={{ minWidth: "135px" }}>Timestamp</th>
                    <th style={{ minWidth: "140px", width: "140px" }}>Action</th>
                    <th style={{ minWidth: "150px" }}>Actor / Origin</th>
                    <th style={{ minWidth: "85px" }}>Entity</th>
                    <th style={{ minWidth: "200px" }}>Event Summary</th>
                    <th style={{ textAlign: "right", minWidth: "95px" }}>Telemetry</th>
                  </tr>
                </thead>
                <tbody>
                  {activities.map((item) => {
                    const resolvedType = resolveEntityType(item);
                    const meta = getActionMeta(item.action);
                    const entity = getEntityConfig(resolvedType);
                    const { date, time } = formatTimestampParts(item.createdAt);
                    const relative = formatRelativeTime(item.createdAt);
                    const formattedDesc = formatDescription(item);
                    const hasPayload = item.details && Object.keys(item.details).length > 0;

                    return (
                      <tr key={item._id}>
                        <td className="cell-nowrap">
                          <div style={{ fontWeight: 600, color: "#f8fafc", fontSize: "0.82rem" }}>
                            {date}
                          </div>
                          <div style={{ color: "var(--muted)", fontSize: "0.72rem", marginTop: "2px", display: "flex", alignItems: "center", gap: "6px" }}>
                            <span style={{ fontVariantNumeric: "tabular-nums" }}>{time}</span>
                            {relative && (
                              <span style={{ color: "#b4f046", opacity: 0.85, fontSize: "0.68rem" }}>
                                • {relative}
 </span>
                            )}
                          </div>
                        </td>

                        <td className="cell-nowrap">
                          <span
                            className="audit-action-badge"
                            style={{
                              color: meta.color,
                              background: meta.bg,
                              border: `1px solid ${meta.border}`,
                            }}
                          >
                            <span className="audit-action-dot" />
                            {meta.label}
 </span>
                        </td>

                        <td className="cell-nowrap">
                          <div className="audit-actor">
                            <span className="audit-actor-avatar">
                              {formatActorInitial(item.actor)}
 </span>
                            <span>{formatActor(item.actor)}</span>
                          </div>
                        </td>

                        <td className="cell-nowrap">
                          <span className={entity.className}>
                            {entity.label}
 </span>
                        </td>

                        <td className="cell-desc">
                          {formattedDesc}
                        </td>

                        <td style={{ textAlign: "right" }} className="cell-nowrap">
                          {hasPayload ? (
                            <button
                              type="button"
                              onClick={() => {
                                setActiveItem(item);
                                setInspectorView("formatted");
                              }}
                              className="btn btn-ghost btn-sm"
                              style={{ whiteSpace: "nowrap", display: "inline-flex", alignItems: "center", gap: "6px", fontSize: "0.76rem" }}
                              title="Inspect captured telemetry payload"
                            >
                              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                                <circle cx="11" cy="11" r="8" />
                                <line x1="21" y1="21" x2="16.65" y2="16.65" />
                              </svg>
                              <span>Inspect</span>
                            </button>
                          ) : (
                            <span style={{ fontSize: "0.75rem", color: "var(--muted)" }}>—</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* Details Inspector Modal */}
      {activeItem && (() => {
        const resolvedType = resolveEntityType(activeItem);
        const meta = getActionMeta(activeItem.action);
        const entity = getEntityConfig(resolvedType);
        const { date, time } = formatTimestampParts(activeItem.createdAt);
        const relative = formatRelativeTime(activeItem.createdAt);
        const details = activeItem.details || {};

        // Extract high-value business fields
        const rating = typeof details.rating === "number" ? details.rating : null;
        const partnerName = details.partnerName || details.clientName || details.name || null;
        const serviceCategory = details.serviceCategory || details.service || null;
        const phone = details.phone || null;
        const email = details.email || null;
        const referenceId = details.referenceId || null;
        const status = details.status || null;

        return (
          <div className="modal-overlay" onClick={() => setActiveItem(null)} role="dialog" aria-modal="true" aria-labelledby="modal-audit-title">
            <div
              className="modal-panel"
              onClick={(e) => e.stopPropagation()}
              style={{ maxWidth: "660px", background: "#111613", border: "1px solid rgba(125, 211, 252, 0.35)", borderRadius: "1.25rem", padding: "1.75rem 2rem" }}
            >
              {/* Modal Top Header */}
              <div className="modal-header" style={{ alignItems: "flex-start", marginBottom: "1.25rem" }}>
                <div>
                  <div style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "8px" }}>
                    <span
                      className="audit-action-badge"
                      style={{
                        color: meta.color,
                        background: meta.bg,
                        border: `1px solid ${meta.border}`,
                      }}
                    >
                      <span className="audit-action-dot" />
                      {meta.label}
 </span>
                    <span className={entity.className}>{entity.label}</span>
                  </div>
                  <h3 id="modal-audit-title" className="modal-title" style={{ fontSize: "1.35rem" }}>
                    Audit Telemetry Inspector
                  </h3>
                  <p className="modal-subtitle" style={{ display: "flex", alignItems: "center", gap: "6px", marginTop: "4px" }}>
                    <span>Recorded on {date} at {time} IST</span>
                    {relative && <span style={{ color: "#b4f046" }}>({relative})</span>}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => setActiveItem(null)}
                  className="btn btn-ghost btn-sm"
                  aria-label="Close inspector modal"
                  style={{ padding: "6px 10px", fontSize: "1rem", borderRadius: "8px" }}
                >
                  </button>
              </div>

              {/* Context Summary Cards Grid */}
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))",
                  gap: "10px",
                  marginBottom: "1.25rem",
                }}
              >
                {/* Initiator */}
                <div style={{ background: "rgba(255, 255, 255, 0.03)", padding: "12px 14px", borderRadius: "10px", border: "1px solid rgba(255, 255, 255, 0.07)", minWidth: 0, overflow: "hidden" }}>
                  <span className="inspector-card-label">Actor / Initiator</span>
                  <div className="audit-actor" style={{ marginTop: "6px", width: "100%", minWidth: 0 }}>
                    <span className="audit-actor-avatar">{formatActorInitial(activeItem.actor)}</span>
                    <span
                      style={{
                        fontWeight: 700,
                        overflow: "hidden",
                        textOverflow: "ellipsis",
                        whiteSpace: "nowrap",
                        minWidth: 0,
                        flex: 1,
                      }}
                      title={formatActor(activeItem.actor)}
                    >
                      {formatActor(activeItem.actor)}
 </span>
                  </div>
                </div>

                {/* Entity Category */}
                <div style={{ background: "rgba(255, 255, 255, 0.03)", padding: "12px 14px", borderRadius: "10px", border: "1px solid rgba(255, 255, 255, 0.07)", minWidth: 0, overflow: "hidden" }}>
                  <span className="inspector-card-label">Entity Category</span>
                  <div style={{ marginTop: "6px", display: "flex", alignItems: "center", gap: "8px" }}>
                    <span className={entity.className}>{entity.label}</span>
                  </div>
                </div>

                {/* Database Reference */}
                {activeItem.entityId && (
                  <div style={{ background: "rgba(255, 255, 255, 0.03)", padding: "12px 14px", borderRadius: "10px", border: "1px solid rgba(255, 255, 255, 0.07)", minWidth: 0, overflow: "hidden" }}>
                    <span className="inspector-card-label">Database Reference</span>
                    <div style={{ marginTop: "6px", display: "flex", alignItems: "center", gap: "8px", minWidth: 0 }}>
                      <span className="ref-pill" title={activeItem.entityId} style={{ overflow: "hidden", textOverflow: "ellipsis", minWidth: 0 }}>
                        {activeItem.entityId.length > 16 ? `${activeItem.entityId.slice(0, 8)}...${activeItem.entityId.slice(-6)}` : activeItem.entityId}
 </span>
                      <button
                        type="button"
                        onClick={() => handleCopy(activeItem.entityId!, "id")}
                        className={`copy-button-mini ${copiedId ? "is-copied" : ""}`}
                        title="Copy Database ID to clipboard"
                        style={{ flexShrink: 0 }}
                      >
                        {copiedId ? "Copied!" : "Copy"}
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* Event Description Narrative */}
              <div style={{ marginBottom: "1.25rem" }}>
                <span className="inspector-card-label" style={{ marginBottom: "0.5rem" }}>
                  Event Narrative
 </span>
                <div className="audit-callout">
                  {formatDescription(activeItem)}
                </div>
              </div>

              {/* Payload View Switcher */}
              {details && Object.keys(details).length > 0 && (
                <div style={{ marginTop: "1rem" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "0.75rem", flexWrap: "wrap", gap: "8px" }}>
                    <div className="inspector-view-switch">
                      <button
                        type="button"
                        className="inspector-view-btn"
                        data-active={inspectorView === "formatted" ? "true" : "false"}
                        onClick={() => setInspectorView("formatted")}
                      >
                        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                          <rect x="3" y="3" width="7" height="7" />
                          <rect x="14" y="3" width="7" height="7" />
                          <rect x="14" y="14" width="7" height="7" />
                          <rect x="3" y="14" width="7" height="7" />
                        </svg>
                        <span>Formatted View</span>
                      </button>
                      <button
                        type="button"
                        className="inspector-view-btn"
                        data-active={inspectorView === "raw" ? "true" : "false"}
                        onClick={() => setInspectorView("raw")}
                      >
                        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                          <polyline points="16 18 22 12 16 6" />
                          <polyline points="8 6 2 12 8 18" />
                        </svg>
                        <span>Raw JSON Telemetry</span>
                      </button>
                    </div>

                    {inspectorView === "raw" && (
                      <button
                        type="button"
                        onClick={() => handleCopy(JSON.stringify(details, null, 2), "payload")}
                        className={`copy-button-mini ${copiedPayload ? "is-copied" : ""}`}
                        style={{ padding: "4px 10px", fontSize: "0.74rem" }}
                      >
                        {copiedPayload ? "Copied to Clipboard!" : "Copy Raw JSON"}
                      </button>
                    )}
                  </div>

                  {/* Mode 1: Formatted Attributes View */}
                  {inspectorView === "formatted" ? (
                    <div className="inspector-cards-grid">
                      {/* Rating Card */}
                      {rating !== null && (
                        <div className="inspector-card">
                          <span className="inspector-card-label">Endorsement Score</span>
                          <div style={{ marginTop: "4px", display: "flex", alignItems: "center", gap: "8px" }}>
                            <span className="rating-stars">{"★".repeat(rating)}{"☆".repeat(Math.max(0, 5 - rating))}</span>
                            <span className="rating-badge">{rating} / 5.0</span>
                          </div>
                        </div>
                      )}

                      {/* Partner Name Card */}
                      {partnerName && (
                        <div className="inspector-card">
                          <span className="inspector-card-label">Partner / Stakeholder</span>
                          <div className="inspector-card-value" style={{ marginTop: "4px" }}>
                            {sanitizeNarrative(String(partnerName))}
                          </div>
                        </div>
                      )}

                      {/* Service Category */}
                      {serviceCategory && (
                        <div className="inspector-card">
                          <span className="inspector-card-label">Practice Focus Area</span>
                          <div className="inspector-card-value" style={{ marginTop: "4px", color: "#b4f046" }}>
                            {sanitizeNarrative(String(serviceCategory))}
                          </div>
                        </div>
                      )}

                      {/* Reference Code */}
                      {referenceId && (
                        <div className="inspector-card">
                          <span className="inspector-card-label">Reference Tracking ID</span>
                          <div style={{ marginTop: "4px" }}>
                            <span className="ref-pill">{referenceId}</span>
                          </div>
                        </div>
                      )}

                      {/* Status */}
                      {status && (
                        <div className="inspector-card">
                          <span className="inspector-card-label">Workflow Status</span>
                          <div style={{ marginTop: "4px" }}>
                            <span className="status-badge" style={{ textTransform: "capitalize" }}>
                              {status}
 </span>
                          </div>
                        </div>
                      )}

                      {/* Contact Info (Phone / Email) */}
                      {phone && (
                        <div className="inspector-card">
                          <span className="inspector-card-label">Phone Reference</span>
                          <div className="inspector-card-value" style={{ marginTop: "4px" }}>
                            <a href={`tel:${phone}`} style={{ color: "#b4f046", textDecoration: "none" }}>
                              {phone}
                            </a>
                          </div>
                        </div>
                      )}

                      {email && (
                        <div className="inspector-card">
                          <span className="inspector-card-label">Email Reference</span>
                          <div className="inspector-card-value" style={{ marginTop: "4px" }}>
                            <a href={`mailto:${email}`} style={{ color: "#b4f046", textDecoration: "none" }}>
                              {email}
                            </a>
                          </div>
                        </div>
                      )}

                      {/* Render any additional details fields */}
                      {Object.entries(details).map(([key, val]) => {
                        // Skip fields already formatted above
                        if (["rating", "partnerName", "clientName", "name", "serviceCategory", "service", "phone", "email", "referenceId", "status"].includes(key)) {
                          return null;
                        }
                        const label = key.replace(/([A-Z])/g, " $1").replace(/_/g, " ");
                        const displayVal = typeof val === "object" ? JSON.stringify(val) : String(val);

                        return (
                          <div key={key} className="inspector-card">
                            <span className="inspector-card-label">{label}</span>
                            <div className="inspector-card-value" style={{ marginTop: "4px", fontSize: "0.82rem" }}>
                              {sanitizeNarrative(displayVal)}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    /* Mode 2: Raw Monospace JSON View */
                    <pre className="audit-payload-box" style={{ margin: 0 }}>
                      {JSON.stringify(details, null, 2)}
                    </pre>
                  )}
                </div>
              )}

              {/* Modal Footer with Direct Jump Link and Close Button */}
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  marginTop: "1.75rem",
                  paddingTop: "1rem",
                  borderTop: "1px solid rgba(255, 255, 255, 0.08)",
                  flexWrap: "wrap",
                  gap: "10px",
                }}
              >
                <div>
                  {resolvedType === "event" && (
                    <a href="/events" className="btn btn-ghost btn-sm" style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}>
                      <span>View in Events &amp; Hackathons</span>
                      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                        <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" />
                        <polyline points="15 3 21 3 21 9" />
                        <line x1="10" y1="14" x2="21" y2="3" />
                      </svg>
                    </a>
                  )}
                  {resolvedType === "admin" && (
                    <a href="/admins" className="btn btn-ghost btn-sm" style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}>
                      <span>View in Admin Team</span>
                      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                        <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" />
                        <polyline points="15 3 21 3 21 9" />
                        <line x1="10" y1="14" x2="21" y2="3" />
                      </svg>
                    </a>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => setActiveItem(null)}
                  className="btn btn-primary btn-sm"
                  style={{ minWidth: "100px" }}
                >
                  Done
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Admin Profile Modal */}
      {profileModalOpen && (
        <div className="modal-overlay" onClick={() => setProfileModalOpen(false)}>
          <div className="modal-panel" onClick={(e) => e.stopPropagation()} style={{ maxWidth: "440px" }}>
            <div className="modal-header">
              <h3 className="modal-title">Admin Profile</h3>
              <button
                type="button"
                onClick={() => setProfileModalOpen(false)}
                className="btn btn-ghost btn-sm"
                aria-label="Close modal"
              >
                </button>
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: "12px", margin: "16px 0" }}>
              <div style={{ display: "flex", justifyContent: "space-between", padding: "8px 0", borderBottom: "1px solid rgba(255, 255, 255, 0.06)" }}>
                <span style={{ color: "var(--muted)", fontSize: "0.85rem" }}>Name:</span>
                <span style={{ fontWeight: 600, fontSize: "0.85rem", color: "#fff" }}>{session?.user?.name || "Admin"}</span>
              </div>
              <div style={{ display: "flex", justifyContent: "space-between", padding: "8px 0", borderBottom: "1px solid rgba(255, 255, 255, 0.06)" }}>
                <span style={{ color: "var(--muted)", fontSize: "0.85rem" }}>Email:</span>
                <span style={{ fontWeight: 600, fontSize: "0.85rem", color: "#fff" }}>{session?.user?.email}</span>
              </div>
              <div style={{ display: "flex", justifyContent: "space-between", padding: "8px 0", borderBottom: "1px solid rgba(255, 255, 255, 0.06)" }}>
                <span style={{ color: "var(--muted)", fontSize: "0.85rem" }}>Role:</span>
                <span style={{ fontWeight: 600, fontSize: "0.85rem", textTransform: "capitalize", color: isSuper ? "#e7d8a8" : "#b4f046" }}>
                  {(session?.user as any)?.role || "admin"}
 </span>
              </div>
            </div>

            <div style={{ display: "flex", justifyContent: "flex-end", marginTop: "1.5rem" }}>
              <button
                type="button"
                onClick={() => setProfileModalOpen(false)}
                className="btn btn-ghost"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
