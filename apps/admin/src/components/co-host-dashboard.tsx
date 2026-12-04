"use client";

import { useCallback, useEffect, useState } from "react";
import { signOut, useSession } from "next-auth/react";

type CoHostStatus = "new" | "reviewing" | "contacted" | "approved" | "archived";
type PartnershipType =
  | "co_host"
  | "sponsor"
  | "campus_partner"
  | "community_partner";

interface CoHostInquiryItem {
  _id: string;
  referenceId: string;
  name: string;
  email: string;
  phone?: string;
  organization: string;
  roleTitle?: string;
  partnershipType: PartnershipType;
  eventTitle?: string;
  eventMode?: string;
  expectedParticipants?: string;
  preferredTimeline?: string;
  city?: string;
  websiteUrl?: string;
  message: string;
  status: CoHostStatus;
  adminNotes?: string;
  assignedTo?: string;
  reviewedBy?: string;
  reviewedAt?: string;
  createdAt: string;
}

const STATUS_META: Record<
  CoHostStatus,
  { label: string; bg: string; color: string; border: string }
> = {
  new: {
    label: "New",
    bg: "rgba(180, 240, 70, 0.14)",
    color: "#b4f046",
    border: "rgba(180, 240, 70, 0.35)",
  },
  reviewing: {
    label: "Reviewing",
    bg: "rgba(125, 211, 252, 0.14)",
    color: "#7dd3fc",
    border: "rgba(125, 211, 252, 0.35)",
  },
  contacted: {
    label: "Contacted",
    bg: "rgba(231, 216, 168, 0.14)",
    color: "#e7d8a8",
    border: "rgba(231, 216, 168, 0.35)",
  },
  approved: {
    label: "Approved",
    bg: "rgba(52, 211, 153, 0.14)",
    color: "#34d399",
    border: "rgba(52, 211, 153, 0.35)",
  },
  archived: {
    label: "Archived",
    bg: "rgba(148, 163, 184, 0.12)",
    color: "#94a3b8",
    border: "rgba(148, 163, 184, 0.25)",
  },
};

const PARTNERSHIP_LABELS: Record<PartnershipType, string> = {
  co_host: "Co-Host Event",
  sponsor: "Sponsor",
  campus_partner: "Campus Partner",
  community_partner: "Community Partner",
};

function formatDate(iso?: string) {
  if (!iso) return "—";
  try {
    return new Date(iso).toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    });
  } catch {
    return iso;
  }
}

export function CoHostDashboard() {
  const { data: session } = useSession();
  const userRole = (session?.user as { role?: string } | undefined)?.role;
  const userPerm = (session?.user as { permission?: string } | undefined)?.permission;
  const isSuper = userRole === "superadmin";
  const isReadOnly = !isSuper && userPerm === "read";

  const [inquiries, setInquiries] = useState<CoHostInquiryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [typeFilter, setTypeFilter] = useState<string>("all");
  const [search, setSearch] = useState<string>("");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [statusCounts, setStatusCounts] = useState<Record<string, number>>({
    all: 0,
    new: 0,
    reviewing: 0,
    contacted: 0,
    approved: 0,
    archived: 0,
  });

  const [selected, setSelected] = useState<CoHostInquiryItem | null>(null);
  const [editStatus, setEditStatus] = useState<CoHostStatus>("new");
  const [editNotes, setEditNotes] = useState("");
  const [editAssignedTo, setEditAssignedTo] = useState("");
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3200);
  };

  const fetchInquiries = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      if (statusFilter !== "all") params.set("status", statusFilter);
      if (typeFilter !== "all") params.set("partnershipType", typeFilter);
      if (search.trim()) params.set("search", search.trim());
      params.set("page", String(page));
      params.set("limit", "25");

      const res = await fetch(`/api/co-host?${params.toString()}`, {
        cache: "no-store",
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to fetch co-host inquiries");
      }

      setInquiries(data.inquiries || []);
      setTotalPages(data.totalPages || 1);
      if (data.statusCounts) {
        setStatusCounts(data.statusCounts);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load inquiries");
    } finally {
      setLoading(false);
    }
  }, [statusFilter, typeFilter, search, page]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void fetchInquiries();
    }, 150);
    return () => clearTimeout(timer);
  }, [fetchInquiries]);

  const openManageModal = (item: CoHostInquiryItem) => {
    setSelected(item);
    setEditStatus(item.status);
    setEditNotes(item.adminNotes || "");
    setEditAssignedTo(item.assignedTo || "");
  };

  const handleSave = async () => {
    if (!selected || isReadOnly) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/co-host/${selected._id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status: editStatus,
          adminNotes: editNotes,
          assignedTo: editAssignedTo,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to update inquiry");
      }
      setSelected(null);
      showToast(`Updated ${selected.referenceId} to "${editStatus}"`);
      await fetchInquiries();
    } catch (err) {
      alert(err instanceof Error ? err.message : "Update failed");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (item: CoHostInquiryItem) => {
    if (isReadOnly) return;
    if (
      !window.confirm(
        `Delete inquiry ${item.referenceId} from ${item.name} (${item.organization})? This cannot be undone.`,
      )
    ) {
      return;
    }

    setDeletingId(item._id);
    try {
      const res = await fetch(`/api/co-host/${item._id}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to delete inquiry");
      }
      if (selected?._id === item._id) {
        setSelected(null);
      }
      showToast(`Deleted inquiry ${item.referenceId}`);
      await fetchInquiries();
    } catch (err) {
      alert(err instanceof Error ? err.message : "Delete failed");
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div>
      <div className="admin-bg" aria-hidden="true" />

      {/* Top Navbar */}
      <header className="topbar">
        <div className="brand">
          <div className="brand-mark">
            <img
              src="/icons/icon-192.png"
              alt={process.env.NEXT_PUBLIC_BRAND_NAME || "GearSprint"}
              className="brand-mark-img"
            />
          </div>
          <div className="brand-text">
            <span className="brand-name">
              {process.env.NEXT_PUBLIC_BRAND_NAME || "GearSprint"}
            </span>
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
          <a href="/co-host" className="admin-nav-tab active">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
              <circle cx="9" cy="7" r="4" />
              <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
              <path d="M16 3.13a4 4 0 0 1 0 7.75" />
            </svg>
            <span className="nav-label-full">Co-Host Inquiries</span>
            <span className="nav-label-short">Co-Host</span>
          </a>
          <a href="/activity" className="admin-nav-tab">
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
          <div className="user-indicator">
            <span>{session?.user?.name || session?.user?.email || "Admin"}</span>
          </div>
          <button
            type="button"
            onClick={() => signOut({ callbackUrl: "/login" })}
            className="btn btn-ghost btn-sm"
          >
            <span>Sign out</span>
          </button>
        </div>
      </header>

      <div className="admin-shell">
        {toast && (
          <div
            style={{
              position: "fixed",
              bottom: "24px",
              right: "24px",
              zIndex: 9999,
              padding: "12px 18px",
              borderRadius: "10px",
              background: "#161b18",
              border: "1px solid rgba(180, 240, 70, 0.45)",
              color: "#b4f046",
              fontSize: "0.86rem",
              fontWeight: 600,
              boxShadow: "0 12px 32px rgba(0,0,0,0.45)",
            }}
          >
            {toast}
          </div>
        )}

        {isReadOnly && (
          <div
            style={{
              padding: "10px 16px",
              borderRadius: "10px",
              background: "rgba(231, 216, 168, 0.08)",
              border: "1px solid rgba(231, 216, 168, 0.28)",
              color: "#e7d8a8",
              fontSize: "0.82rem",
              marginBottom: "1.25rem",
            }}
          >
            <strong>Read-Only Mode:</strong> Updating or deleting co-host inquiries requires Write permission.
          </div>
        )}

        {/* Page Header */}
        <div className="page-header" style={{ marginBottom: "1.5rem" }}>
          <div className="page-header-info">
            <h1 className="page-title">Co-Host &amp; Partnership Inquiries</h1>
            <p className="page-subtitle">
              Review incoming hackathon co-hosting requests, campus partnerships, and sponsorship leads.
            </p>
          </div>
          <div style={{ display: "flex", gap: "10px" }}>
            <button
              type="button"
              onClick={() => void fetchInquiries()}
              className="btn btn-ghost btn-sm"
            >
              Refresh
            </button>
          </div>
        </div>

        {/* Summary Stat Cards */}
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(min(150px, 100%), 1fr))",
            gap: "12px",
            marginBottom: "1.5rem",
          }}
        >
          <div className="stat-card">
            <div style={{ fontSize: "0.76rem", color: "#95a39b", fontWeight: 600 }}>
              Total Inquiries
            </div>
            <div style={{ fontSize: "1.65rem", fontWeight: 800, color: "#f3f5f4", marginTop: "4px" }}>
              {statusCounts.all ?? 0}
            </div>
          </div>
          <div className="stat-card">
            <div style={{ fontSize: "0.76rem", color: "#95a39b", fontWeight: 600 }}>
              New / Unread
            </div>
            <div style={{ fontSize: "1.65rem", fontWeight: 800, color: "#b4f046", marginTop: "4px" }}>
              {statusCounts.new ?? 0}
            </div>
          </div>
          <div className="stat-card">
            <div style={{ fontSize: "0.76rem", color: "#95a39b", fontWeight: 600 }}>
              In Progress
            </div>
            <div style={{ fontSize: "1.65rem", fontWeight: 800, color: "#7dd3fc", marginTop: "4px" }}>
              {(statusCounts.reviewing ?? 0) + (statusCounts.contacted ?? 0)}
            </div>
          </div>
          <div className="stat-card">
            <div style={{ fontSize: "0.76rem", color: "#95a39b", fontWeight: 600 }}>
              Approved
            </div>
            <div style={{ fontSize: "1.65rem", fontWeight: 800, color: "#34d399", marginTop: "4px" }}>
              {statusCounts.approved ?? 0}
            </div>
          </div>
        </div>

        {/* Filters */}
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            gap: "12px",
            alignItems: "center",
            justifyContent: "space-between",
            marginBottom: "1.25rem",
            padding: "12px 14px",
            borderRadius: "14px",
            background: "rgba(22, 27, 24, 0.78)",
            border: "1px solid rgba(255, 255, 255, 0.08)",
          }}
        >
          <div style={{ display: "flex", gap: "6px", flexWrap: "wrap" }}>
            {(["all", "new", "reviewing", "contacted", "approved", "archived"] as const).map(
              (st) => {
                const active = statusFilter === st;
                return (
                  <button
                    key={st}
                    type="button"
                    onClick={() => {
                      setStatusFilter(st);
                      setPage(1);
                    }}
                    className={`btn btn-sm ${active ? "btn-primary" : "btn-ghost"}`}
                    style={{ textTransform: "capitalize" }}
                  >
                    {st} ({statusCounts[st] ?? 0})
                  </button>
                );
              },
            )}
          </div>

          <div style={{ display: "flex", gap: "10px", flexWrap: "wrap", flex: "1 1 240px", justifyContent: "flex-end", minWidth: 0 }}>
            <select
              value={typeFilter}
              onChange={(e) => {
                setTypeFilter(e.target.value);
                setPage(1);
              }}
              aria-label="Filter by partnership type"
              style={{
                padding: "8px 12px",
                borderRadius: "8px",
                border: "1px solid rgba(255, 255, 255, 0.12)",
                background: "#0d110f",
                color: "#f3f5f4",
                fontSize: "0.84rem",
                maxWidth: "100%",
              }}
            >
              <option value="all">All Partnership Types</option>
              <option value="co_host">Co-Host Event</option>
              <option value="sponsor">Sponsor</option>
              <option value="campus_partner">Campus Partner</option>
              <option value="community_partner">Community Partner</option>
            </select>

            <input
              type="search"
              placeholder="Search name, org, email, or reference ID"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              style={{
                flex: "1 1 180px",
                minWidth: 0,
                maxWidth: "100%",
                padding: "8px 12px",
                borderRadius: "8px",
                border: "1px solid rgba(255, 255, 255, 0.12)",
                background: "#0d110f",
                color: "#f3f5f4",
                fontSize: "0.84rem",
              }}
            />
          </div>
        </div>

        {/* Table */}
        <div className="table-card">
          {error && (
            <div style={{ padding: "1.25rem", color: "#fca5a5", fontSize: "0.9rem" }}>
              {error}
            </div>
          )}

          {loading ? (
            <div style={{ padding: "2.5rem", textAlign: "center", color: "#95a39b" }}>
              Loading co-host inquiries...
            </div>
          ) : inquiries.length === 0 ? (
            <div style={{ padding: "3rem 1.5rem", textAlign: "center", color: "#95a39b" }}>
              No co-host inquiries found matching your filters.
            </div>
          ) : (
            <div className="table-scroll">
              <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "0.86rem" }}>
                <thead>
                  <tr
                    style={{
                      textAlign: "left",
                      borderBottom: "1px solid rgba(255, 255, 255, 0.08)",
                      color: "#95a39b",
                      fontSize: "0.75rem",
                      textTransform: "uppercase",
                      letterSpacing: "0.05em",
                    }}
                  >
                    <th style={{ padding: "12px 14px" }}>Reference</th>
                    <th style={{ padding: "12px 14px" }}>Contact</th>
                    <th style={{ padding: "12px 14px" }}>Organization</th>
                    <th style={{ padding: "12px 14px" }}>Type &amp; Event</th>
                    <th style={{ padding: "12px 14px" }}>Status</th>
                    <th style={{ padding: "12px 14px" }}>Submitted</th>
                    <th style={{ padding: "12px 14px", textAlign: "right" }}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {inquiries.map((item) => {
                    const meta = STATUS_META[item.status] || STATUS_META.new;
                    return (
                      <tr
                        key={item._id}
                        style={{
                          borderBottom: "1px solid rgba(255, 255, 255, 0.06)",
                        }}
                      >
                        <td style={{ padding: "12px 14px", fontFamily: "monospace", color: "#b4f046", fontWeight: 700 }}>
                          {item.referenceId}
                        </td>
                        <td style={{ padding: "12px 14px" }}>
                          <div style={{ fontWeight: 700, color: "#f3f5f4" }}>{item.name}</div>
                          <div style={{ fontSize: "0.78rem", color: "#95a39b" }}>{item.email}</div>
                          {item.phone && (
                            <div style={{ fontSize: "0.76rem", color: "#7d8b83" }}>{item.phone}</div>
                          )}
                        </td>
                        <td style={{ padding: "12px 14px" }}>
                          <div style={{ fontWeight: 600, color: "#e2e8e4" }}>{item.organization}</div>
                          {item.roleTitle && (
                            <div style={{ fontSize: "0.78rem", color: "#95a39b" }}>{item.roleTitle}</div>
                          )}
                          {item.city && (
                            <div style={{ fontSize: "0.75rem", color: "#7d8b83" }}>{item.city}</div>
                          )}
                        </td>
                        <td style={{ padding: "12px 14px" }}>
                          <span
                            style={{
                              display: "inline-block",
                              padding: "2px 8px",
                              borderRadius: "6px",
                              fontSize: "0.74rem",
                              fontWeight: 600,
                              background: "rgba(255, 255, 255, 0.06)",
                              color: "#e2e8e4",
                              marginBottom: "4px",
                            }}
                          >
                            {PARTNERSHIP_LABELS[item.partnershipType] || item.partnershipType}
                          </span>
                          {item.eventTitle && (
                            <div style={{ fontSize: "0.8rem", color: "#cdd6d0", fontWeight: 600 }}>
                              {item.eventTitle}
                            </div>
                          )}
                          {(item.preferredTimeline || item.expectedParticipants) && (
                            <div style={{ fontSize: "0.75rem", color: "#95a39b" }}>
                              {[item.preferredTimeline, item.expectedParticipants]
                                .filter(Boolean)
                                .join(" · ")}
                            </div>
                          )}
                        </td>
                        <td style={{ padding: "12px 14px" }}>
                          <span
                            style={{
                              display: "inline-block",
                              padding: "3px 9px",
                              borderRadius: "999px",
                              fontSize: "0.74rem",
                              fontWeight: 700,
                              background: meta.bg,
                              color: meta.color,
                              border: `1px solid ${meta.border}`,
                            }}
                          >
                            {meta.label}
                          </span>
                        </td>
                        <td style={{ padding: "12px 14px", color: "#95a39b", whiteSpace: "nowrap" }}>
                          {formatDate(item.createdAt)}
                        </td>
                        <td style={{ padding: "12px 14px", textAlign: "right", whiteSpace: "nowrap" }}>
                          <div style={{ display: "inline-flex", gap: "6px" }}>
                            <button
                              type="button"
                              onClick={() => openManageModal(item)}
                              className="btn btn-ghost btn-sm"
                            >
                              View / Manage
                            </button>
                            {!isReadOnly && (
                              <button
                                type="button"
                                disabled={deletingId === item._id}
                                onClick={() => void handleDelete(item)}
                                className="btn btn-danger-ghost btn-sm"
                              >
                                {deletingId === item._id ? "..." : "Delete"}
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          {totalPages > 1 && (
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                padding: "12px 16px",
                borderTop: "1px solid rgba(255, 255, 255, 0.07)",
                fontSize: "0.82rem",
                color: "#95a39b",
              }}
            >
              <span>
                Page {page} of {totalPages}
              </span>
              <div style={{ display: "flex", gap: "8px" }}>
                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="btn btn-ghost btn-sm"
                >
                  Previous
                </button>
                <button
                  type="button"
                  disabled={page >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  className="btn btn-ghost btn-sm"
                >
                  Next
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Detail & Management Modal */}
      {selected && (
        <div
          className="modal-overlay"
          role="dialog"
          aria-modal="true"
          aria-labelledby="cohost-modal-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) setSelected(null);
          }}
        >
          <div className="modal-panel" style={{ maxWidth: "680px", width: "95%" }}>
            <div className="modal-header">
              <div>
                <h2 id="cohost-modal-title" className="modal-title">
                  {selected.organization} — {selected.referenceId}
                </h2>
                <p className="modal-subtitle">
                  Submitted on {formatDate(selected.createdAt)} by {selected.name}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelected(null)}
                className="btn btn-ghost btn-sm"
                aria-label="Close modal"
              >
                ✕
              </button>
            </div>

            <div style={{ padding: "1.25rem 1.5rem", display: "flex", flexDirection: "column", gap: "1rem" }}>
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fit, minmax(min(180px, 100%), 1fr))",
                  gap: "10px",
                  padding: "12px",
                  borderRadius: "10px",
                  background: "rgba(10, 14, 12, 0.7)",
                  border: "1px solid rgba(255, 255, 255, 0.08)",
                  fontSize: "0.84rem",
                }}
              >
                <div>
                  <div style={{ color: "#95a39b", fontSize: "0.74rem" }}>Contact</div>
                  <div style={{ color: "#f3f5f4", fontWeight: 600 }}>{selected.name}</div>
                  <a href={`mailto:${selected.email}`} style={{ color: "#b4f046", fontSize: "0.8rem" }}>
                    {selected.email}
                  </a>
                  {selected.phone && (
                    <div style={{ color: "#cdd6d0", fontSize: "0.78rem" }}>{selected.phone}</div>
                  )}
                </div>

                <div>
                  <div style={{ color: "#95a39b", fontSize: "0.74rem" }}>Partnership &amp; Format</div>
                  <div style={{ color: "#f3f5f4", fontWeight: 600 }}>
                    {PARTNERSHIP_LABELS[selected.partnershipType]}
                  </div>
                  <div style={{ color: "#cdd6d0", fontSize: "0.8rem" }}>
                    Mode: {selected.eventMode || "hybrid"}
                  </div>
                  {selected.city && (
                    <div style={{ color: "#95a39b", fontSize: "0.78rem" }}>{selected.city}</div>
                  )}
                </div>

                <div>
                  <div style={{ color: "#95a39b", fontSize: "0.74rem" }}>Event Proposal</div>
                  <div style={{ color: "#f3f5f4", fontWeight: 600 }}>
                    {selected.eventTitle || "Untitled / Exploratory"}
                  </div>
                  {selected.expectedParticipants && (
                    <div style={{ color: "#cdd6d0", fontSize: "0.8rem" }}>
                      Scale: {selected.expectedParticipants}
                    </div>
                  )}
                  {selected.preferredTimeline && (
                    <div style={{ color: "#95a39b", fontSize: "0.78rem" }}>
                      Timeline: {selected.preferredTimeline}
                    </div>
                  )}
                </div>
              </div>

              {selected.websiteUrl && (
                <div style={{ fontSize: "0.84rem" }}>
                  <span style={{ color: "#95a39b" }}>Website: </span>
                  <a
                    href={selected.websiteUrl}
                    target="_blank"
                    rel="noreferrer"
                    style={{ color: "#b4f046" }}
                  >
                    {selected.websiteUrl} ↗
                  </a>
                </div>
              )}

              <div>
                <div style={{ fontSize: "0.78rem", color: "#95a39b", fontWeight: 600, marginBottom: "6px" }}>
                  Inquiry Message
                </div>
                <div
                  style={{
                    padding: "12px",
                    borderRadius: "10px",
                    background: "rgba(10, 14, 12, 0.7)",
                    border: "1px solid rgba(255, 255, 255, 0.08)",
                    color: "#e2e8e4",
                    fontSize: "0.86rem",
                    lineHeight: 1.6,
                    whiteSpace: "pre-wrap",
                  }}
                >
                  {selected.message}
                </div>
              </div>

              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fit, minmax(min(200px, 100%), 1fr))",
                  gap: "12px",
                }}
              >
                <div>
                  <label
                    htmlFor="cohost-edit-status"
                    style={{ display: "block", fontSize: "0.78rem", color: "#cdd6d0", fontWeight: 600, marginBottom: "6px" }}
                  >
                    Status
                  </label>
                  <select
                    id="cohost-edit-status"
                    disabled={isReadOnly}
                    value={editStatus}
                    onChange={(e) => setEditStatus(e.target.value as CoHostStatus)}
                    style={{
                      width: "100%",
                      padding: "9px 12px",
                      borderRadius: "8px",
                      border: "1px solid rgba(255, 255, 255, 0.14)",
                      background: "#0d110f",
                      color: "#f3f5f4",
                      fontSize: "0.86rem",
                    }}
                  >
                    <option value="new">New</option>
                    <option value="reviewing">Reviewing</option>
                    <option value="contacted">Contacted</option>
                    <option value="approved">Approved</option>
                    <option value="archived">Archived</option>
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="cohost-edit-assigned"
                    style={{ display: "block", fontSize: "0.78rem", color: "#cdd6d0", fontWeight: 600, marginBottom: "6px" }}
                  >
                    Assigned Owner
                  </label>
                  <input
                    id="cohost-edit-assigned"
                    type="text"
                    disabled={isReadOnly}
                    placeholder="Enter team member name"
                    value={editAssignedTo}
                    onChange={(e) => setEditAssignedTo(e.target.value)}
                    style={{
                      width: "100%",
                      padding: "9px 12px",
                      borderRadius: "8px",
                      border: "1px solid rgba(255, 255, 255, 0.14)",
                      background: "#0d110f",
                      color: "#f3f5f4",
                      fontSize: "0.86rem",
                    }}
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="cohost-edit-notes"
                  style={{ display: "block", fontSize: "0.78rem", color: "#cdd6d0", fontWeight: 600, marginBottom: "6px" }}
                >
                  Internal Admin Notes
                </label>
                <textarea
                  id="cohost-edit-notes"
                  rows={3}
                  disabled={isReadOnly}
                  placeholder="Add follow-up notes, call summary, or next steps"
                  value={editNotes}
                  onChange={(e) => setEditNotes(e.target.value)}
                  style={{
                    width: "100%",
                    padding: "10px 12px",
                    borderRadius: "8px",
                    border: "1px solid rgba(255, 255, 255, 0.14)",
                    background: "#0d110f",
                    color: "#f3f5f4",
                    fontSize: "0.86rem",
                    resize: "vertical",
                  }}
                />
              </div>

              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "10px", paddingTop: "6px", flexWrap: "wrap" }}>
                <a
                  href={`mailto:${selected.email}?subject=${encodeURIComponent(`Re: Co-Host Inquiry (${selected.referenceId})`)}`}
                  className="btn btn-ghost btn-sm"
                >
                  ✉ Reply via Email
                </a>

                <div style={{ display: "flex", gap: "8px" }}>
                  <button
                    type="button"
                    onClick={() => setSelected(null)}
                    className="btn btn-ghost btn-sm"
                  >
                    Close
                  </button>
                  {!isReadOnly && (
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => void handleSave()}
                      className="btn btn-primary btn-sm"
                    >
                      {saving ? "Saving..." : "Save Changes"}
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
