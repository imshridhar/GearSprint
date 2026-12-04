"use client";

import { useState, useEffect, useCallback, useMemo } from "react";
import { signOut } from "next-auth/react";
import type { Session } from "next-auth";

interface AdminUser {
  _id: string;
  name: string;
  email: string;
  role: "superadmin" | "admin" | "manager";
  permission: "read" | "write";
  status: "active" | "inactive";
  createdAt: string;
  lastLoginAt?: string;
  failedPasswordAttempts?: number;
  lockoutUntil?: string;
}

export function AdminsDashboard({ session }: { session: Session }) {
  const [admins, setAdmins] = useState<AdminUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Search & Filter
  const [searchQuery, setSearchQuery] = useState("");
  const [filterRole, setFilterRole] = useState<"all" | "superadmin" | "write" | "read">("all");

  // Create Modal
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [newName, setNewName] = useState("");
  const [newEmail, setNewEmail] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [newPermission, setNewPermission] = useState<"write" | "read">("write");
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [createSubmitting, setCreateSubmitting] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);

  // Password Reset Modal
  const [resetModalOpen, setResetModalOpen] = useState(false);
  const [resetTargetAdmin, setResetTargetAdmin] = useState<AdminUser | null>(null);
  const [resetPassword, setResetPassword] = useState("");
  const [showResetPassword, setShowResetPassword] = useState(false);
  const [resetSubmitting, setResetSubmitting] = useState(false);
  const [resetError, setResetError] = useState<string | null>(null);

  // Profile Modal
  const [profileModalOpen, setProfileModalOpen] = useState(false);

  const fetchAdmins = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const res = await fetch("/api/admins");
      if (!res.ok) {
        throw new Error(`Failed to load admins: HTTP ${res.status}`);
      }
      const data = await res.json();
      setAdmins(data.admins || []);
    } catch (e: any) {
      setLoadError(e.message || "Failed to load admin accounts");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchAdmins();
  }, [fetchAdmins]);

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreateSubmitting(true);
    setCreateError(null);

    try {
      const res = await fetch("/api/admins", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: newName,
          email: newEmail,
          password: newPassword,
          role: "admin",
          permission: newPermission,
          status: "active",
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to create admin");
      }

      setAdmins((prev) => [data.admin, ...prev]);
      setCreateModalOpen(false);
      setNewName("");
      setNewEmail("");
      setNewPassword("");
      setNewPermission("write");
    } catch (err: any) {
      setCreateError(err.message || "An unexpected error occurred.");
    } finally {
      setCreateSubmitting(false);
    }
  };

  const handleTogglePermission = async (admin: AdminUser) => {
    const nextPerm = admin.permission === "write" ? "read" : "write";
    try {
      const res = await fetch(`/api/admins/${admin._id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ permission: nextPerm }),
      });

      if (res.ok) {
        const data = await res.json();
        setAdmins((prev) =>
          prev.map((a) => (a._id === admin._id ? { ...a, permission: data.admin.permission } : a)),
        );
      }
    } catch (e) {
      console.error("Toggle permission error:", e);
    }
  };

  const handleToggleStatus = async (admin: AdminUser) => {
    const nextStatus = admin.status === "active" ? "inactive" : "active";
    try {
      const res = await fetch(`/api/admins/${admin._id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus }),
      });

      if (res.ok) {
        const data = await res.json();
        setAdmins((prev) =>
          prev.map((a) => (a._id === admin._id ? { ...a, status: data.admin.status } : a)),
        );
      }
    } catch (e) {
      console.error("Toggle status error:", e);
    }
  };

  const handleResetPasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetTargetAdmin) return;
    setResetSubmitting(true);
    setResetError(null);

    try {
      const res = await fetch(`/api/admins/${resetTargetAdmin._id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password: resetPassword }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to reset password.");
      }

      setResetModalOpen(false);
      setResetTargetAdmin(null);
      setResetPassword("");
    } catch (err: any) {
      setResetError(err.message || "Failed to reset password.");
    } finally {
      setResetSubmitting(false);
    }
  };

  const handleDeleteAdmin = async (id: string, name: string) => {
    if (!confirm(`Are you sure you want to remove administrator "${name}"? This action cannot be undone.`)) {
      return;
    }

    try {
      const res = await fetch(`/api/admins/${id}`, { method: "DELETE" });
      if (res.ok) {
        setAdmins((prev) => prev.filter((a) => a._id !== id));
      } else {
        const data = await res.json();
        alert(data.error || "Failed to delete administrator.");
      }
    } catch (e) {
      console.error("Delete error:", e);
    }
  };

  const handleUnlockAdmin = async (admin: AdminUser) => {
    try {
      const res = await fetch(`/api/admins/${admin._id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ unlock: true }),
      });
      if (res.ok) {
        setAdmins((prev) =>
          prev.map((a) =>
            a._id === admin._id
              ? { ...a, lockoutUntil: undefined, failedPasswordAttempts: 0 }
              : a,
          ),
        );
      }
    } catch (e) {
      console.error("Unlock error:", e);
    }
  };

  const filteredAdmins = useMemo(() => {
    return admins.filter((a) => {
      if (filterRole === "superadmin" && a.role !== "superadmin") return false;
      if (filterRole === "write" && (a.role === "superadmin" || a.permission !== "write")) return false;
      if (filterRole === "read" && (a.role === "superadmin" || a.permission !== "read")) return false;

      if (!searchQuery) return true;
      const q = searchQuery.toLowerCase();
      return a.name.toLowerCase().includes(q) || a.email.toLowerCase().includes(q);
    });
  }, [admins, filterRole, searchQuery]);

  const currentUserId = (session?.user as any)?.id;
  const superadminCount = admins.filter((a) => a.role === "superadmin").length;
  const writeCount = admins.filter((a) => a.role !== "superadmin" && a.permission === "write").length;
  const readCount = admins.filter((a) => a.role !== "superadmin" && a.permission === "read").length;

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
          <a href="/activity" className="admin-nav-tab">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <polyline points="22 12 18 12 15 21 9 3 6 12 2 12" />
            </svg>
            <span className="nav-label-full">Activity Audit</span>
            <span className="nav-label-short">Activity</span>
          </a>
          <a href="/admins" className="admin-nav-tab active">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
              <circle cx="9" cy="7" r="4" />
              <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
              <path d="M16 3.13a4 4 0 0 1 0 7.75" />
            </svg>
            <span className="nav-label-full">Admin Team</span>
            <span className="nav-label-short">Admins</span>
          </a>
        </nav>

        <div className="topbar-actions">
          <button
            type="button"
            onClick={() => setProfileModalOpen(true)}
            className="user-indicator"
            style={{ cursor: "pointer", border: "none" }}
            title="Click to view your administrator profile"
          >
            <span>{session?.user?.name || session?.user?.email || "Superadmin"}</span>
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
        {/* Page Hero Header */}
        <div className="page-header">
          <div className="page-header-info">
            <div className="page-badge">ACCESS CONTROL &amp; SECURITY</div>
            <h1 className="page-title">Admin Team &amp; Roles</h1>
          </div>
          <div className="page-header-actions">
            <button
              type="button"
              onClick={() => setCreateModalOpen(true)}
              className="btn btn-primary"
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <line x1="12" y1="5" x2="12" y2="19" />
                <line x1="5" y1="12" x2="19" y2="12" />
              </svg>
              <span>New Admin</span>
            </button>
          </div>
        </div>

        {/* Stats Grid */}
        <section className="stat-grid" aria-label="Administrator metrics">
          <div className="stat-card">
            <div className="stat-head">
              <span className="stat-label">Total Admins</span>
              <div className="stat-icon-wrap" style={{ "--stat-bg": "rgba(180, 240, 70, 0.1)", "--stat-color": "#b4f046" } as React.CSSProperties}>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
                  <circle cx="9" cy="7" r="4" />
                </svg>
              </div>
            </div>
            <div className="stat-value">{admins.length}</div>
            <div className="stat-footnote">Active accounts in system</div>
          </div>

          <div className="stat-card">
            <div className="stat-head">
              <span className="stat-label">Super Administrators</span>
              <div className="stat-icon-wrap" style={{ "--stat-bg": "rgba(231, 216, 168, 0.12)", "--stat-color": "#e7d8a8" } as React.CSSProperties}>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
                </svg>
              </div>
            </div>
            <div className="stat-value">{superadminCount}</div>
            <div className="stat-footnote">Full governance &amp; team control</div>
          </div>

          <div className="stat-card">
            <div className="stat-head">
              <span className="stat-label">Full Write Access</span>
              <div className="stat-icon-wrap" style={{ "--stat-bg": "rgba(180, 240, 70, 0.12)", "--stat-color": "#b4f046" } as React.CSSProperties}>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M12 20h9" />
                  <path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z" />
                </svg>
              </div>
            </div>
            <div className="stat-value">{writeCount}</div>
            <div className="stat-footnote">Can edit reviews &amp; inquiries</div>
          </div>

          <div className="stat-card">
            <div className="stat-head">
              <span className="stat-label">Read Only Access</span>
              <div className="stat-icon-wrap" style={{ "--stat-bg": "rgba(231, 216, 168, 0.12)", "--stat-color": "#e7d8a8" } as React.CSSProperties}>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <circle cx="12" cy="12" r="10" />
                  <path d="M12 16v-4" />
                  <path d="M12 8h.01" />
                </svg>
              </div>
            </div>
            <div className="stat-value">{readCount}</div>
            <div className="stat-footnote">Audit &amp; view analytics only</div>
          </div>
        </section>

        {/* Toolbar & Filters */}
        <div className="toolbar">
          <div className="pill-row" role="tablist" aria-label="Filter admin users">
            <button
              type="button"
              onClick={() => setFilterRole("all")}
              className="pill"
              data-active={filterRole === "all"}
            >
              <span>All Admins</span>
              <span className="pill-badge">{admins.length}</span>
            </button>
            <button
              type="button"
              onClick={() => setFilterRole("superadmin")}
              className="pill"
              data-active={filterRole === "superadmin"}
            >
              <span>Superadmins</span>
              <span className="pill-badge">{superadminCount}</span>
            </button>
            <button
              type="button"
              onClick={() => setFilterRole("write")}
              className="pill"
              data-active={filterRole === "write"}
            >
              <span>Write Access</span>
              <span className="pill-badge">{writeCount}</span>
            </button>
            <button
              type="button"
              onClick={() => setFilterRole("read")}
              className="pill"
              data-active={filterRole === "read"}
            >
              <span>Read Only</span>
              <span className="pill-badge">{readCount}</span>
            </button>
          </div>

          <div className="search-box">
            <svg className="search-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <circle cx="11" cy="11" r="8" />
              <line x1="21" y1="21" x2="16.65" y2="16.65" />
            </svg>
            <input
              type="search"
              placeholder="Search by name or email..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="search-input"
              aria-label="Search administrators"
            />
          </div>
        </div>

        {/* Admin List */}
        {loading ? (
          <div style={{ padding: "4rem 0", textAlign: "center", color: "var(--muted)" }}>
            Loading administrators...
          </div>
        ) : loadError ? (
          <div style={{ padding: "3rem 0", textAlign: "center", color: "var(--danger)" }}>
            {loadError}
          </div>
        ) : filteredAdmins.length === 0 ? (
          <div style={{ padding: "4rem 0", textAlign: "center", color: "var(--muted)" }}>
            No administrators match the search filter.
          </div>
        ) : (
          <div className="review-admin-list">
            {filteredAdmins.map((admin) => {
              const initials = admin.name
                .split(" ")
                .map((n) => n[0])
                .slice(0, 2)
                .join("")
                .toUpperCase() || "AD";
              const isMe = admin._id === currentUserId;
              const isSuper = admin.role === "superadmin";
              const isAccountLocked = Boolean(admin.lockoutUntil && new Date(admin.lockoutUntil) > new Date());

              return (
                <article key={admin._id} className={`review-admin-card ${isSuper ? "is-featured" : ""}`} style={isAccountLocked ? { borderColor: "rgba(239, 68, 68, 0.4)" } : undefined}>
                  <div className="review-card-header">
                    <div className="review-stakeholder-profile">
                      <div className="stakeholder-avatar" style={isSuper ? { background: "linear-gradient(135deg, #e7d8a8, #e7d8a8)", color: "#e7d8a8", borderColor: "rgba(231, 216, 168, 0.4)" } : isAccountLocked ? { borderColor: "#ef4444", color: "#f87171" } : {}}>
                        {initials}
                      </div>
                      <div>
                        <div className="stakeholder-name-row">
                          <h3 className="review-stakeholder-name">{admin.name}</h3>
                          {isMe && (
                            <span style={{ fontSize: "0.68rem", fontWeight: 700, background: "rgba(125, 211, 252, 0.2)", color: "#b4f046", border: "1px solid rgba(125, 211, 252, 0.4)", borderRadius: "4px", padding: "1px 6px" }}>
                              You
 </span>
                          )}
                          {isSuper ? (
                            <span style={{ fontSize: "0.68rem", fontWeight: 700, background: "rgba(231, 216, 168, 0.15)", color: "#e7d8a8", border: "1px solid rgba(231, 216, 168, 0.35)", borderRadius: "4px", padding: "1px 6px" }}>
                              Superadmin
 </span>
                          ) : (
                            <span
                              style={{
                                fontSize: "0.68rem",
                                fontWeight: 600,
                                color: admin.status === "active" ? "#b4f046" : "#fca5a5",
                                background: admin.status === "active" ? "rgba(180, 240, 70, 0.1)" : "rgba(239, 68, 68, 0.1)",
                                padding: "1px 6px",
                                borderRadius: "4px",
                                border: `1px solid ${admin.status === "active" ? "rgba(180, 240, 70, 0.25)" : "rgba(239, 68, 68, 0.25)"}`,
                              }}
                            >
                              {admin.status === "active" ? "● Active" : "○ Suspended"}
 </span>
                          )}
                          {isAccountLocked && (
                            <span
                              style={{
                                fontSize: "0.68rem",
                                fontWeight: 700,
                                background: "rgba(239, 68, 68, 0.18)",
                                color: "#f87171",
                                border: "1px solid rgba(239, 68, 68, 0.4)",
                                borderRadius: "4px",
                                padding: "1px 6px",
                              }}
                            >
                              Locked (3 Attempts)
 </span>
                          )}
                        </div>
                        <div style={{ display: "flex", gap: "8px", alignItems: "center", marginTop: "2px", flexWrap: "wrap" }}>
                          <span className="review-stakeholder-org">{admin.email}</span>
                          <span
                            style={{
                              fontSize: "0.72rem",
                              fontWeight: 600,
                              color: admin.permission === "write" ? "var(--emerald)" : "#e7d8a8",
                              background: admin.permission === "write" ? "rgba(180, 240, 70, 0.12)" : "rgba(231, 216, 168, 0.12)",
                              padding: "2px 8px",
                              borderRadius: "6px",
                              border: `1px solid ${admin.permission === "write" ? "rgba(180, 240, 70, 0.25)" : "rgba(231, 216, 168, 0.25)"}`,
                            }}
                          >
                            {isSuper ? "Full Governance" : admin.permission === "write" ? "Write & Edit" : "Read Only"}
 </span>
                        </div>
                      </div>
                    </div>

                    <div className="review-card-actions">
                      {isAccountLocked && (
                        <button
                          type="button"
                          onClick={() => handleUnlockAdmin(admin)}
                          className="btn btn-ghost btn-sm"
                          style={{ color: "#f87171", borderColor: "rgba(239, 68, 68, 0.4)", background: "rgba(239, 68, 68, 0.1)" }}
                          title="Clear failed login attempts and unlock account"
                        >
                          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                            <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
                            <path d="M7 11V7a5 5 0 0 1 9.9-1" />
                          </svg>
                          <span>Unlock</span>
                        </button>
                      )}

                      {!isSuper && (
                        <>
                          <button
                            type="button"
                            onClick={() => handleTogglePermission(admin)}
                            className="btn btn-ghost btn-sm"
                            title={`Change permission to ${admin.permission === "write" ? "Read Only" : "Write"}`}
                          >
                            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                              <path d="M12 20h9" />
                              <path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z" />
                            </svg>
                            <span>{admin.permission === "write" ? "Set Read Only" : "Set Write"}</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => handleToggleStatus(admin)}
                            className="btn btn-ghost btn-sm"
                            style={{ color: admin.status === "active" ? "#b4f046" : "#fca5a5" }}
                            title={admin.status === "active" ? "Suspend admin account" : "Activate admin account"}
                          >
                            <span>{admin.status === "active" ? "Active" : "Suspended"}</span>
                          </button>
                        </>
                      )}

                      <button
                        type="button"
                        onClick={() => {
                          setResetTargetAdmin(admin);
                          setResetPassword("");
                          setResetError(null);
                          setResetModalOpen(true);
                        }}
                        className="btn btn-ghost btn-sm"
                        title="Reset administrator password"
                      >
                        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                          <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
                          <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                        </svg>
                        <span>Reset Pwd</span>
                      </button>

                      {!isMe && !isSuper && (
                        <button
                          type="button"
                          onClick={() => handleDeleteAdmin(admin._id, admin.name)}
                          className="btn btn-danger-ghost btn-sm"
                          title="Delete admin account"
                        >
                          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                            <polyline points="3 6 5 6 21 6" />
                            <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
                          </svg>
                          <span>Remove</span>
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="review-card-footer">
                    <span>
                      Created: {new Date(admin.createdAt).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}
 </span>
                    <span>
                      Last Login:{" "}
                      <strong style={{ color: admin.lastLoginAt ? "var(--primary-light)" : "var(--muted)" }}>
                        {admin.lastLoginAt
                          ? new Date(admin.lastLoginAt).toLocaleString("en-US", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" })
                          : "Never"}
 </strong>
 </span>
                  </div>
                </article>
              );
            })}
          </div>
        )}

        {/* Create New Admin Modal */}
        {createModalOpen && (
          <div
            className="modal-overlay"
            role="dialog"
            aria-modal="true"
            aria-labelledby="new-admin-modal-title"
            onClick={() => setCreateModalOpen(false)}
          >
            <div className="modal-panel" onClick={(e) => e.stopPropagation()}>
              <div className="modal-header">
                <div>
                  <h2 id="new-admin-modal-title" className="modal-title">
                    Create New Administrator
                  </h2>
                  <p className="modal-subtitle">
                    Authorize a new team member with specific CRM read or write capabilities.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setCreateModalOpen(false)}
                  className="icon-btn"
                  aria-label="Close modal dialog"
                  style={{ fontSize: "1.1rem", color: "#f3f5f4" }}
                >
                  ✕
                </button>
              </div>

              {createError && (
                <div style={{ padding: "10px 14px", borderRadius: "8px", background: "rgba(239, 68, 68, 0.15)", border: "1px solid rgba(239, 68, 68, 0.3)", color: "#fca5a5", marginBottom: "16px", fontSize: "0.85rem" }}>
                  {createError}
                </div>
              )}

              <form onSubmit={handleCreateSubmit} style={{ display: "grid", gap: "16px" }}>
                <div>
                  <label className="field-label" htmlFor="new-admin-name">
                    Full Name *
                  </label>
                  <input
                    id="new-admin-name"
                    type="text"
                    required
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    placeholder="e.g. Rahul Sharma"
                    className="text-input"
                  />
                </div>

                <div>
                  <label className="field-label" htmlFor="new-admin-email">
                    Email Address *
                  </label>
                  <input
                    id="new-admin-email"
                    type="email"
                    required
                    value={newEmail}
                    onChange={(e) => setNewEmail(e.target.value)}
                    placeholder="Enter email address"
                    className="text-input"
                  />
                  <p style={{ margin: "4px 0 0", fontSize: "0.72rem", color: "var(--muted)" }}>
                    Security codes will be sent to this email address on every login attempt.
                  </p>
                </div>

                <div>
                  <label className="field-label" htmlFor="new-admin-pwd">
                    Initial Password *
                  </label>
                  <div className="password-wrap">
                    <input
                      id="new-admin-pwd"
                      type={showNewPassword ? "text" : "password"}
                      required
                      minLength={8}
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder="Minimum 8 characters"
                      className="text-input"
                      style={{ paddingRight: "4.2rem" }}
                    />
                    <button
                      type="button"
                      className="password-toggle"
                      onClick={() => setShowNewPassword((v) => !v)}
                      aria-label={showNewPassword ? "Hide password" : "Show password"}
                    >
                      {showNewPassword ? "Hide" : "Show"}
                    </button>
                  </div>
                </div>

                <div>
                  <label className="field-label">Permission Level *</label>
                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px", marginTop: "6px" }}>
                    <div
                      onClick={() => setNewPermission("write")}
                      style={{
                        padding: "12px 14px",
                        borderRadius: "10px",
                        border: `1px solid ${newPermission === "write" ? "rgba(125, 211, 252, 0.6)" : "rgba(255, 255, 255, 0.1)"}`,
                        background: newPermission === "write" ? "rgba(125, 211, 252, 0.15)" : "rgba(255, 255, 255, 0.02)",
                        cursor: "pointer",
                        transition: "all 0.2s",
                      }}
                    >
                      <div style={{ display: "flex", alignItems: "center", gap: "6px", fontWeight: 700, color: "#fff", fontSize: "0.85rem" }}>
                        <span style={{ color: "var(--emerald)" }}>●</span> Read &amp; Write
                      </div>
                      <p style={{ margin: "4px 0 0", fontSize: "0.74rem", color: "var(--muted)", lineHeight: 1.4 }}>
                        Can create, edit, update statuses, publish reviews, and manage leads.
                      </p>
                    </div>

                    <div
                      onClick={() => setNewPermission("read")}
                      style={{
                        padding: "12px 14px",
                        borderRadius: "10px",
                        border: `1px solid ${newPermission === "read" ? "rgba(231, 216, 168, 0.6)" : "rgba(255, 255, 255, 0.1)"}`,
                        background: newPermission === "read" ? "rgba(231, 216, 168, 0.15)" : "rgba(255, 255, 255, 0.02)",
                        cursor: "pointer",
                        transition: "all 0.2s",
                      }}
                    >
                      <div style={{ display: "flex", alignItems: "center", gap: "6px", fontWeight: 700, color: "#fff", fontSize: "0.85rem" }}>
                        <span style={{ color: "#e7d8a8" }}>●</span> Read Only
                      </div>
                      <p style={{ margin: "4px 0 0", fontSize: "0.74rem", color: "var(--muted)", lineHeight: 1.4 }}>
                        Can only view leads, reviews, and analytics. Cannot edit or delete.
                      </p>
                    </div>
                  </div>
                </div>

                <div style={{ display: "flex", justifyContent: "flex-end", gap: "10px", marginTop: "12px" }}>
                  <button
                    type="button"
                    onClick={() => setCreateModalOpen(false)}
                    className="btn btn-ghost"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={createSubmitting}
                    className="btn btn-primary"
                  >
                    {createSubmitting ? "Creating..." : "Create Administrator"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Reset Password Modal */}
        {resetModalOpen && resetTargetAdmin && (
          <div
            className="modal-overlay"
            role="dialog"
            aria-modal="true"
            aria-labelledby="reset-admin-pwd-title"
            onClick={() => setResetModalOpen(false)}
          >
            <div className="modal-panel" onClick={(e) => e.stopPropagation()}>
              <div className="modal-header">
                <div>
                  <h2 id="reset-admin-pwd-title" className="modal-title">
 Reset Password
                  </h2>
                  <p className="modal-subtitle">
                    Change password for <strong>{resetTargetAdmin.name}</strong> ({resetTargetAdmin.email}).
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setResetModalOpen(false)}
                  className="icon-btn"
                  aria-label="Close dialog"
                >
                  </button>
              </div>

              {resetError && (
                <div style={{ padding: "10px 14px", borderRadius: "8px", background: "rgba(239, 68, 68, 0.15)", border: "1px solid rgba(239, 68, 68, 0.3)", color: "#fca5a5", marginBottom: "16px", fontSize: "0.85rem" }}>
                  {resetError}
                </div>
              )}

              <form onSubmit={handleResetPasswordSubmit} style={{ display: "grid", gap: "16px" }}>
                <div>
                  <label className="field-label" htmlFor="reset-new-pwd">
                    New Password *
                  </label>
                  <div className="password-wrap">
                    <input
                      id="reset-new-pwd"
                      type={showResetPassword ? "text" : "password"}
                      required
                      minLength={8}
                      value={resetPassword}
                      onChange={(e) => setResetPassword(e.target.value)}
                      placeholder="Minimum 8 characters"
                      className="text-input"
                      style={{ paddingRight: "4.2rem" }}
                    />
                    <button
                      type="button"
                      className="password-toggle"
                      onClick={() => setShowResetPassword((v) => !v)}
                      aria-label={showResetPassword ? "Hide password" : "Show password"}
                    >
                      {showResetPassword ? "Hide" : "Show"}
                    </button>
                  </div>
                </div>

                <div style={{ display: "flex", justifyContent: "flex-end", gap: "10px", marginTop: "12px" }}>
                  <button
                    type="button"
                    onClick={() => setResetModalOpen(false)}
                    className="btn btn-ghost"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={resetSubmitting}
                    className="btn btn-primary"
                  >
                    {resetSubmitting ? "Updating..." : "Update Password"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Profile Overview Modal */}
        {profileModalOpen && (
          <div
            className="modal-overlay"
            role="dialog"
            aria-modal="true"
            aria-labelledby="profile-overview-title"
            onClick={() => setProfileModalOpen(false)}
          >
            <div className="modal-panel" onClick={(e) => e.stopPropagation()}>
              <div className="modal-header">
                <div>
                  <h2 id="profile-overview-title" className="modal-title">
                    Administrator Profile
                  </h2>
                  <p className="modal-subtitle">
                    Active identity and security permissions for your current session.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setProfileModalOpen(false)}
                  className="icon-btn"
                  aria-label="Close dialog"
                >
                  </button>
              </div>

              <div style={{ display: "grid", gap: "14px", marginTop: "10px" }}>
                <div style={{ padding: "12px 14px", borderRadius: "10px", background: "rgba(255, 255, 255, 0.03)", border: "1px solid rgba(255, 255, 255, 0.08)" }}>
                  <span style={{ fontSize: "0.72rem", textTransform: "uppercase", color: "var(--muted)", fontWeight: 700, letterSpacing: "0.05em" }}>Full Name</span>
                  <div style={{ fontSize: "0.95rem", color: "#fff", fontWeight: 700, marginTop: "2px" }}>
                    {session?.user?.name || `${process.env.NEXT_PUBLIC_BRAND_NAME || "GearSprint"} Admin`}
                  </div>
                </div>

                <div style={{ padding: "12px 14px", borderRadius: "10px", background: "rgba(255, 255, 255, 0.03)", border: "1px solid rgba(255, 255, 255, 0.08)" }}>
                  <span style={{ fontSize: "0.72rem", textTransform: "uppercase", color: "var(--muted)", fontWeight: 700, letterSpacing: "0.05em" }}>Email Address</span>
                  <div style={{ fontSize: "0.95rem", color: "#fff", fontWeight: 600, marginTop: "2px" }}>
                    {session?.user?.email}
                  </div>
                </div>

                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px" }}>
                  <div style={{ padding: "12px 14px", borderRadius: "10px", background: "rgba(255, 255, 255, 0.03)", border: "1px solid rgba(255, 255, 255, 0.08)" }}>
                    <span style={{ fontSize: "0.72rem", textTransform: "uppercase", color: "var(--muted)", fontWeight: 700, letterSpacing: "0.05em" }}>Role</span>
                    <div style={{ fontSize: "0.95rem", color: "#e7d8a8", fontWeight: 700, marginTop: "2px" }}>
                      {((session?.user as any)?.role || "superadmin").toUpperCase()}
                    </div>
                  </div>

                  <div style={{ padding: "12px 14px", borderRadius: "10px", background: "rgba(255, 255, 255, 0.03)", border: "1px solid rgba(255, 255, 255, 0.08)" }}>
                    <span style={{ fontSize: "0.72rem", textTransform: "uppercase", color: "var(--muted)", fontWeight: 700, letterSpacing: "0.05em" }}>Permission</span>
                    <div style={{ fontSize: "0.95rem", color: "var(--emerald)", fontWeight: 700, marginTop: "2px" }}>
                      ● FULL WRITE
                    </div>
                  </div>
                </div>

                <div style={{ padding: "12px 14px", borderRadius: "10px", background: "rgba(180, 240, 70, 0.08)", border: "1px solid rgba(125, 211, 252, 0.25)", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                  <div>
                    <div style={{ fontWeight: 700, color: "#fff", fontSize: "0.85rem" }}>Two-Factor Mail OTP</div>
                    <div style={{ fontSize: "0.74rem", color: "var(--muted)" }}>6-digit verification code enforced on login</div>
                  </div>
                  <span style={{ fontSize: "0.7rem", fontWeight: 800, color: "#b4f046", background: "rgba(125, 211, 252, 0.2)", padding: "2px 8px", borderRadius: "999px" }}>
                    ENABLED
 </span>
                </div>
              </div>

              <div style={{ display: "flex", justifyContent: "flex-end", marginTop: "16px" }}>
                <button
                  type="button"
                  onClick={() => setProfileModalOpen(false)}
                  className="btn btn-primary"
                >
                  Done
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
