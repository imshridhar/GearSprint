"use client";

import { useState, type CSSProperties, type FormEvent } from "react";
import Link from "next/link";

type PartnershipType =
  | "co_host"
  | "sponsor"
  | "campus_partner"
  | "community_partner";

type EventMode = "hybrid" | "in_person" | "online" | "undecided";

interface FormState {
  name: string;
  email: string;
  phone: string;
  organization: string;
  roleTitle: string;
  partnershipType: PartnershipType;
  eventTitle: string;
  eventMode: EventMode;
  expectedParticipants: string;
  preferredTimeline: string;
  city: string;
  websiteUrl: string;
  message: string;
}

const INITIAL_STATE: FormState = {
  name: "",
  email: "",
  phone: "",
  organization: "",
  roleTitle: "",
  partnershipType: "co_host",
  eventTitle: "",
  eventMode: "hybrid",
  expectedParticipants: "",
  preferredTimeline: "",
  city: "",
  websiteUrl: "",
  message: "",
};

const PARTNERSHIP_OPTIONS: { value: PartnershipType; label: string; hint: string }[] = [
  { value: "co_host", label: "Co-Host an Event", hint: "Hackathon, sprint, or challenge" },
  { value: "sponsor", label: "Sponsor / Track Partner", hint: "Prizes, bounties, or APIs" },
  { value: "campus_partner", label: "Campus / University", hint: "College fest or tech club" },
  { value: "community_partner", label: "Developer Community", hint: "Meetup or builder network" },
];

const inputStyle: CSSProperties = {
  width: "100%",
  maxWidth: "100%",
  minWidth: 0,
  boxSizing: "border-box",
  padding: "11px 14px",
  borderRadius: "10px",
  border: "1px solid rgba(255, 255, 255, 0.12)",
  background: "rgba(10, 14, 12, 0.85)",
  color: "#f3f5f4",
  fontSize: "0.92rem",
  outline: "none",
  transition: "border-color 0.2s ease, box-shadow 0.2s ease",
};

const labelStyle: CSSProperties = {
  display: "block",
  fontSize: "0.8rem",
  fontWeight: 600,
  color: "#cdd6d0",
  marginBottom: "6px",
  letterSpacing: "0.01em",
};

export function CoHostForm({ brandName }: { brandName: string }) {
  const [form, setForm] = useState<FormState>(INITIAL_STATE);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submittedRef, setSubmittedRef] = useState<string | null>(null);

  const updateField = <K extends keyof FormState>(key: K, value: FormState[K]) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    if (error) setError(null);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    if (form.name.trim().length < 2) {
      setError("Please enter your full name.");
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) {
      setError("Please enter a valid email address.");
      return;
    }
    if (form.organization.trim().length < 2) {
      setError("Please enter your college, company, or community name.");
      return;
    }
    if (form.message.trim().length < 10) {
      setError("Please share at least 10 characters about your event or goals.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/co-host", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        setError(data.error || "Failed to submit inquiry. Please try again.");
        return;
      }

      setSubmittedRef(data.referenceId || "COH-SUBMITTED");
      setForm(INITIAL_STATE);
    } catch {
      setError("Network error while submitting your inquiry. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  if (submittedRef) {
    return (
      <div
        style={{
          background: "linear-gradient(155deg, rgba(180, 240, 70, 0.08), rgba(22, 27, 24, 0.96))",
          border: "1px solid rgba(180, 240, 70, 0.3)",
          borderRadius: "20px",
          padding: "clamp(1.75rem, 4vw, 2.5rem)",
          textAlign: "center",
        }}
      >
        <div
          style={{
            width: "56px",
            height: "56px",
            borderRadius: "16px",
            background: "rgba(180, 240, 70, 0.16)",
            border: "1px solid rgba(180, 240, 70, 0.4)",
            color: "#b4f046",
            display: "inline-flex",
            alignItems: "center",
            justifyContent: "center",
            marginBottom: "1rem",
          }}
        >
          <svg
            width="28"
            height="28"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.4"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <polyline points="20 6 9 17 4 12" />
          </svg>
        </div>

        <h2
          style={{
            fontSize: "1.5rem",
            fontWeight: 800,
            color: "#f3f5f4",
            margin: "0 0 0.65rem",
          }}
        >
          Co-Host Inquiry Received
        </h2>
        <p
          style={{
            color: "#95a39b",
            fontSize: "0.96rem",
            lineHeight: 1.6,
            maxWidth: "460px",
            margin: "0 auto 1.35rem",
          }}
        >
          Thank you for reaching out to {brandName}. Our partnerships &amp; events team will
          review your proposal and get back to you within 24–48 hours.
        </p>

        <div
          style={{
            display: "inline-flex",
            flexDirection: "column",
            gap: "4px",
            padding: "12px 20px",
            borderRadius: "12px",
            background: "rgba(10, 14, 12, 0.8)",
            border: "1px solid rgba(255, 255, 255, 0.1)",
            marginBottom: "1.5rem",
          }}
        >
          <span
            style={{
              fontSize: "0.7rem",
              textTransform: "uppercase",
              letterSpacing: "0.08em",
              color: "#95a39b",
              fontWeight: 700,
            }}
          >
            Inquiry Reference ID
          </span>
          <span
            style={{
              fontFamily: "var(--font-jetbrains-mono), monospace",
              fontSize: "1.05rem",
              fontWeight: 700,
              color: "#b4f046",
              letterSpacing: "0.04em",
            }}
          >
            {submittedRef}
          </span>
        </div>

        <div
          style={{
            display: "flex",
            justifyContent: "center",
            gap: "12px",
            flexWrap: "wrap",
          }}
        >
          <button
            type="button"
            onClick={() => setSubmittedRef(null)}
            className="btn btn-primary"
            style={{ padding: "10px 20px", fontSize: "0.88rem", fontWeight: 700 }}
          >
            Submit Another Inquiry
          </button>
          <Link
            href="/events"
            className="btn btn-ghost"
            style={{ padding: "10px 20px", fontSize: "0.88rem" }}
          >
            Browse Events
          </Link>
        </div>
      </div>
    );
  }

  return (
    <form
      onSubmit={handleSubmit}
      noValidate
      style={{
        width: "100%",
        maxWidth: "100%",
        minWidth: 0,
        boxSizing: "border-box",
        background: "rgba(22, 27, 24, 0.92)",
        border: "1px solid rgba(255, 255, 255, 0.09)",
        borderRadius: "20px",
        padding: "clamp(1.15rem, 3.5vw, 2.25rem)",
        boxShadow: "0 20px 50px rgba(0, 0, 0, 0.35)",
      }}
    >
      <div style={{ marginBottom: "1.5rem" }}>
        <h2
          style={{
            fontSize: "1.35rem",
            fontWeight: 800,
            color: "#f3f5f4",
            margin: "0 0 0.35rem",
          }}
        >
          Partner &amp; Co-Host Inquiry
        </h2>
        <p style={{ margin: 0, fontSize: "0.88rem", color: "#95a39b" }}>
          Tell us about your event, campus, or sponsorship goals. Fields marked with{" "}
          <span style={{ color: "#b4f046" }}>*</span> are required.
        </p>
      </div>

      {error && (
        <div
          role="alert"
          style={{
            padding: "12px 14px",
            borderRadius: "10px",
            background: "rgba(239, 68, 68, 0.12)",
            border: "1px solid rgba(239, 68, 68, 0.35)",
            color: "#fca5a5",
            fontSize: "0.86rem",
            marginBottom: "1.25rem",
          }}
        >
          {error}
        </div>
      )}

      {/* Partnership Type */}
      <div style={{ marginBottom: "1.25rem" }}>
        <span style={labelStyle}>
          Partnership Type <span style={{ color: "#b4f046" }}>*</span>
        </span>
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(min(160px, 100%), 1fr))",
            gap: "8px",
          }}
        >
          {PARTNERSHIP_OPTIONS.map((opt) => {
            const active = form.partnershipType === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                onClick={() => updateField("partnershipType", opt.value)}
                style={{
                  textAlign: "left",
                  padding: "10px 12px",
                  borderRadius: "10px",
                  border: active
                    ? "1px solid rgba(180, 240, 70, 0.65)"
                    : "1px solid rgba(255, 255, 255, 0.1)",
                  background: active
                    ? "rgba(180, 240, 70, 0.1)"
                    : "rgba(10, 14, 12, 0.65)",
                  cursor: "pointer",
                  transition: "all 0.15s ease",
                }}
              >
                <div
                  style={{
                    fontSize: "0.84rem",
                    fontWeight: 700,
                    color: active ? "#b4f046" : "#f3f5f4",
                  }}
                >
                  {opt.label}
                </div>
                <div style={{ fontSize: "0.74rem", color: "#95a39b", marginTop: "2px" }}>
                  {opt.hint}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Contact Info */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(min(220px, 100%), 1fr))",
          gap: "14px",
          marginBottom: "14px",
        }}
      >
        <div style={{ minWidth: 0 }}>
          <label htmlFor="cohost-name" style={labelStyle}>
            Full Name <span style={{ color: "#b4f046" }}>*</span>
          </label>
          <input
            id="cohost-name"
            type="text"
            required
            placeholder="Enter Full Name"
            value={form.name}
            onChange={(e) => updateField("name", e.target.value)}
            style={inputStyle}
          />
        </div>
        <div style={{ minWidth: 0 }}>
          <label htmlFor="cohost-email" style={labelStyle}>
            Email Address <span style={{ color: "#b4f046" }}>*</span>
          </label>
          <input
            id="cohost-email"
            type="email"
            required
            placeholder="Enter Work Email"
            value={form.email}
            onChange={(e) => updateField("email", e.target.value)}
            style={inputStyle}
          />
        </div>
      </div>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(min(220px, 100%), 1fr))",
          gap: "14px",
          marginBottom: "14px",
        }}
      >
        <div style={{ minWidth: 0 }}>
          <label htmlFor="cohost-org" style={labelStyle}>
            College / Organization / Company <span style={{ color: "#b4f046" }}>*</span>
          </label>
          <input
            id="cohost-org"
            type="text"
            required
            placeholder="Enter Organization / College"
            value={form.organization}
            onChange={(e) => updateField("organization", e.target.value)}
            style={inputStyle}
          />
        </div>
        <div style={{ minWidth: 0 }}>
          <label htmlFor="cohost-role" style={labelStyle}>
            Your Role / Designation
          </label>
          <input
            id="cohost-role"
            type="text"
            placeholder="Enter Role / Designation"
            value={form.roleTitle}
            onChange={(e) => updateField("roleTitle", e.target.value)}
            style={inputStyle}
          />
        </div>
      </div>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(min(220px, 100%), 1fr))",
          gap: "14px",
          marginBottom: "14px",
        }}
      >
        <div style={{ minWidth: 0 }}>
          <label htmlFor="cohost-phone" style={labelStyle}>
            Phone / WhatsApp
          </label>
          <input
            id="cohost-phone"
            type="tel"
            placeholder="Enter Phone / WhatsApp"
            value={form.phone}
            onChange={(e) => updateField("phone", e.target.value)}
            style={inputStyle}
          />
        </div>
        <div style={{ minWidth: 0 }}>
          <label htmlFor="cohost-city" style={labelStyle}>
            City &amp; Region
          </label>
          <input
            id="cohost-city"
            type="text"
            placeholder="Enter City & Region"
            value={form.city}
            onChange={(e) => updateField("city", e.target.value)}
            style={inputStyle}
          />
        </div>
      </div>

      {/* Event Details */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(min(220px, 100%), 1fr))",
          gap: "14px",
          marginBottom: "14px",
        }}
      >
        <div style={{ minWidth: 0 }}>
          <label htmlFor="cohost-event-title" style={labelStyle}>
            Proposed Event / Hackathon Name
          </label>
          <input
            id="cohost-event-title"
            type="text"
            placeholder="Enter Proposed Event Title"
            value={form.eventTitle}
            onChange={(e) => updateField("eventTitle", e.target.value)}
            style={inputStyle}
          />
        </div>
        <div style={{ minWidth: 0 }}>
          <label htmlFor="cohost-mode" style={labelStyle}>
            Preferred Event Format
          </label>
          <select
            id="cohost-mode"
            value={form.eventMode}
            onChange={(e) => updateField("eventMode", e.target.value as EventMode)}
            style={inputStyle}
          >
            <option value="hybrid">Hybrid (Online &amp; In-Person)</option>
            <option value="in_person">In-Person</option>
            <option value="online">Online / Virtual</option>
            <option value="undecided">Undecided / Open to Suggestions</option>
          </select>
        </div>
      </div>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(min(180px, 100%), 1fr))",
          gap: "14px",
          marginBottom: "14px",
        }}
      >
        <div style={{ minWidth: 0 }}>
          <label htmlFor="cohost-participants" style={labelStyle}>
            Expected Participants
          </label>
          <input
            id="cohost-participants"
            type="text"
            placeholder="Estimated Count (e.g. 150–300)"
            value={form.expectedParticipants}
            onChange={(e) => updateField("expectedParticipants", e.target.value)}
            style={inputStyle}
          />
        </div>
        <div style={{ minWidth: 0 }}>
          <label htmlFor="cohost-timeline" style={labelStyle}>
            Preferred Timeline
          </label>
          <input
            id="cohost-timeline"
            type="text"
            placeholder="Target Month or Quarter"
            value={form.preferredTimeline}
            onChange={(e) => updateField("preferredTimeline", e.target.value)}
            style={inputStyle}
          />
        </div>
        <div style={{ minWidth: 0 }}>
          <label htmlFor="cohost-website" style={labelStyle}>
            Website / Social Link
          </label>
          <input
            id="cohost-website"
            type="url"
            placeholder="https://organization.org"
            value={form.websiteUrl}
            onChange={(e) => updateField("websiteUrl", e.target.value)}
            style={inputStyle}
          />
        </div>
      </div>

      <div style={{ marginBottom: "1.5rem", minWidth: 0 }}>
        <label htmlFor="cohost-message" style={labelStyle}>
          Event Goals &amp; Support Needed <span style={{ color: "#b4f046" }}>*</span>
        </label>
        <textarea
          id="cohost-message"
          required
          rows={4}
          placeholder="Describe your event format, objectives, target audience, and how our team can support you..."
          value={form.message}
          onChange={(e) => updateField("message", e.target.value)}
          style={{ ...inputStyle, resize: "vertical", minHeight: "110px" }}
        />
      </div>

      <button
        type="submit"
        disabled={submitting}
        className="btn btn-primary"
        style={{
          width: "100%",
          padding: "13px 22px",
          fontSize: "0.95rem",
          fontWeight: 800,
          justifyContent: "center",
        }}
      >
        {submitting ? "Submitting Inquiry..." : "Submit Co-Host Inquiry →"}
      </button>
    </form>
  );
}
