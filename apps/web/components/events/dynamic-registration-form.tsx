"use client";

import React, { useState, useEffect, useMemo } from "react";
import { siteConfig } from "@/components/site/site-data";

type FormFieldConfig = {
  enabled?: boolean;
  required?: boolean;
  label?: string;
  placeholder?: string;
  options?: string[];
};

type FormConfig = {
  fullName?: FormFieldConfig;
  usn?: FormFieldConfig;
  email?: FormFieldConfig;
  phone?: FormFieldConfig;
  organization?: FormFieldConfig;
  branch?: FormFieldConfig;
  semester?: FormFieldConfig;
  participantType?: FormFieldConfig;
  city?: FormFieldConfig;
  teamRegistration?: {
    enabled?: boolean;
    allowSolo?: boolean;
    minTeamSize?: number;
    maxTeamSize?: number;
    requireTeamName?: boolean;
    collectTeammateEmail?: boolean;
    collectTeammateUsn?: boolean;
    collectTeammatePhone?: boolean;
    collectTeammateBranch?: boolean;
    collectTeammateSemester?: boolean;
    collectTeammateCollege?: boolean;
    collectTeammateGithub?: boolean;
  };
  projectTitle?: FormFieldConfig;
  projectIdea?: FormFieldConfig;
  trackPreference?: FormFieldConfig;
  problemStatement?: FormFieldConfig;
  githubUrl?: FormFieldConfig;
  linkedinUrl?: FormFieldConfig;
  portfolioUrl?: FormFieldConfig;
  resumeUrl?: FormFieldConfig;
  experienceLevel?: FormFieldConfig;
  mentor?: FormFieldConfig;
  tshirtSize?: FormFieldConfig;
  whatsappGroup?: {
    enabled?: boolean;
    url?: string;
    title?: string;
    message?: string;
  };
  customFields?: Array<{
    id: string;
    label: string;
    type?: string;
    required?: boolean;
    placeholder?: string;
    options?: string[];
  }>;
  [key: string]: unknown;
};

type ConfirmedRegistrationData = {
  referenceId?: string;
  eventTitle?: string;
  fullName?: string;
  email?: string;
  status?: string;
  isTeam?: boolean;
  teamName?: string;
  trackPreference?: string;
  problemStatement?: string;
  mentor?: string;
  whatsappGroup?: {
    enabled?: boolean;
    url?: string;
    title?: string;
    message?: string;
  } | null;
  [key: string]: unknown;
};

export type EventData = {
  _id: string;
  title: string;
  slug: string;
  tagline?: string;
  description: string;
  eventType: string;
  hostingType: string;
  partnerName?: string;
  mode: string;
  venue: string;
  startDate: string;
  endDate: string;
  prizePool?: string;
  maxParticipants?: number;
  registrationCount?: number;
  status: string;
  isFeatured?: boolean;
  registrationType?: "internal" | "external";
  externalRegistrationUrl?: string;
  formConfig?: FormConfig;
  showProblemStatements?: boolean;
  problemStatements?: string[];
  schedule?: Array<{ time?: string; title?: string; description?: string; speaker?: string }>;
  prizes?: Array<{ rank?: string; title?: string; reward?: string; amount?: string; description?: string }>;
  rules?: string[];
  faqs?: Array<{ question?: string; answer?: string }>;
  winners?: Array<{
    rank: string;
    teamName: string;
    projectTitle?: string;
    projectDescription?: string;
    prizeWon?: string;
    members?: string;
    images: string[];
    demoUrl?: string;
    githubUrl?: string;
    badge?: string;
  }>;
  evaluationConfig?: {
    enabled?: boolean;
    publishResults?: boolean;
    publishedAt?: string;
    showDetailedScores?: boolean;
    publicNotice?: string;
    title?: string;
    instructions?: string;
    criteria?: Array<{ id: string; name: string; maxMarks: number; description?: string }>;
    allowNotes?: boolean;
    allowPrizeNomination?: boolean;
  };
};

type Teammate = {
  name: string;
  email: string;
  usn?: string;
  phone?: string;
  branch?: string;
  semester?: string;
  college?: string;
  role?: string;
  github?: string;
};

function formatDeliveryMode(mode?: string): string {
  if (!mode) return "In-Person Event";
  const m = mode.toLowerCase().trim();
  if (m === "in_person" || m === "in-person" || m === "offline") return "In-Person Event";
  if (m === "online" || m === "virtual") return "Online Virtual";
  if (m === "hybrid") return "Hybrid (Venue + Virtual)";
  return mode.replace(/[_-]/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

function getCleanPlaceholder(custom: string | undefined, fallback: string): string {
  if (!custom) return fallback;
  const trimmed = custom.trim();
  if (/^e\.?g\.?[:\s]*/i.test(trimmed)) {
    return fallback;
  }
  if (
    trimmed.includes("@domain.com") ||
    trimmed.includes("1RV22") ||
    trimmed.includes("Maya Chen") ||
    trimmed.includes("ByteCraft") ||
    trimmed.includes("+91 98765") ||
    trimmed.includes("Prof. Ramesh")
  ) {
    return fallback;
  }
  return trimmed;
}

export function DynamicRegistrationForm({
  event,
  onSuccess,
  onCancel,
}: {
  event: EventData;
  onSuccess?: (registration: unknown) => void;
  onCancel?: () => void;
}) {
  const formConfig = event.formConfig || {};
  const teamCfg = formConfig.teamRegistration || {
    enabled: false,
    allowSolo: true,
    minTeamSize: 2,
    maxTeamSize: 4,
    requireTeamName: true,
    collectTeammateUsn: true,
    collectTeammatePhone: true,
    collectTeammateBranch: true,
  };

  // Computed permission flags: A teammate field is ONLY collected if:
  // 1. The main field itself is enabled in formConfig, AND
  // 2. The team configuration allows collecting that field from teammates.
  const canCollectTeammateEmail = formConfig.email?.enabled !== false && teamCfg.collectTeammateEmail !== false;
  const canCollectTeammateUsn = formConfig.usn?.enabled !== false && Boolean(teamCfg.collectTeammateUsn);
  const canCollectTeammatePhone = formConfig.phone?.enabled !== false && Boolean(teamCfg.collectTeammatePhone);
  const canCollectTeammateBranch = formConfig.branch?.enabled !== false && Boolean(teamCfg.collectTeammateBranch);
  const canCollectTeammateSemester = formConfig.semester?.enabled !== false && Boolean(teamCfg.collectTeammateSemester);
  const canCollectTeammateCollege = formConfig.organization?.enabled !== false && Boolean(teamCfg.collectTeammateCollege);
  const canCollectTeammateRole = formConfig.participantType?.enabled !== false;
  const canCollectTeammateGithub = formConfig.githubUrl?.enabled !== false && Boolean(teamCfg.collectTeammateGithub);

  const [isTeam, setIsTeam] = useState<boolean>(
    Boolean(teamCfg.enabled && !teamCfg.allowSolo),
  );
  const [fullName, setFullName] = useState("");
  const [usn, setUsn] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [organization, setOrganization] = useState("");
  const [branch, setBranch] = useState("");
  const [semester, setSemester] = useState("");
  const [participantType, setParticipantType] = useState(
    formConfig.participantType?.options?.[0] || "Student",
  );
  const [city, setCity] = useState("");

  // Team fields
  const [teamName, setTeamName] = useState("");
  const [teammates, setTeammates] = useState<Teammate[]>([
    { name: "", email: "", usn: "", phone: "", branch: "", role: "", github: "" },
  ]);
  const [projectTitle, setProjectTitle] = useState("");

  // Profiles & Developer Details
  const [githubUrl, setGithubUrl] = useState("");
  const [linkedinUrl, setLinkedinUrl] = useState("");
  const [resumeUrl, setResumeUrl] = useState("");
  const [portfolioUrl, setPortfolioUrl] = useState("");
  const [experienceLevel, setExperienceLevel] = useState(
    formConfig.experienceLevel?.options?.[0] || "Intermediate (1-3 yrs)",
  );
  const configProblemOptions = formConfig.problemStatement?.options;
  const availablePsOptions = useMemo(() => {
    const listFromEvent = Array.isArray(event.problemStatements) && event.problemStatements.length > 0
      ? event.problemStatements
      : [];
    const listFromConfig = Array.isArray(configProblemOptions) && configProblemOptions.length > 0
      ? configProblemOptions
      : [];
    const merged = listFromEvent.length > 0 ? listFromEvent : listFromConfig;
    return merged.filter((s) => typeof s === "string" && s.trim().length > 0);
  }, [event.problemStatements, configProblemOptions]);

  const isProblemStatementFieldActive = Boolean(
    formConfig.problemStatement?.enabled ||
    (event.showProblemStatements !== false && availablePsOptions.length > 0)
  );
  const isProblemStatementRequired = Boolean(formConfig.problemStatement?.required);

  const isTrackPreferenceEnabled = Boolean(formConfig.trackPreference?.enabled);
  const [trackPreference, setTrackPreference] = useState("");
  const [problemStatement, setProblemStatement] = useState("");
  const [customProblemStatement, setCustomProblemStatement] = useState("");

  // Listen for challenge selection events from event details page or buttons
  useEffect(() => {
    const handleSelectPs = (e: Event) => {
      const customEv = e as CustomEvent<string>;
      const selected = customEv.detail;
      if (!selected) return;
      if (availablePsOptions.includes(selected)) {
        setProblemStatement(selected);
        setCustomProblemStatement("");
      } else {
        setProblemStatement("__custom__");
        setCustomProblemStatement(selected);
      }
    };
    if (typeof window !== "undefined") {
      window.addEventListener("gfz:select-ps", handleSelectPs);
      return () => window.removeEventListener("gfz:select-ps", handleSelectPs);
    }
  }, [availablePsOptions]);
  const [projectIdea, setProjectIdea] = useState("");
  const [tshirtSize, setTshirtSize] = useState(
    formConfig.tshirtSize?.options?.[0] || "L",
  );
  const [mentor, setMentor] = useState("");
  const [customAnswers, setCustomAnswers] = useState<Record<string, string>>({});

  // Status
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [confirmedData, setConfirmedData] = useState<ConfirmedRegistrationData | null>(null);
  const [copiedRef, setCopiedRef] = useState(false);

  // Verification & Status Flags
  const isExternal = event.registrationType === "external" && Boolean(event.externalRegistrationUrl);
  const isFull = (event.maxParticipants || 0) > 0 && (event.registrationCount || 0) >= (event.maxParticipants || 0);
  const isClosed = event.status === "completed" || event.status === "cancelled" || isFull;

  const handleAddTeammate = () => {
    const maxTeammates = (teamCfg.maxTeamSize || 4) - 1;
    if (teammates.length < maxTeammates) {
      setTeammates([
        ...teammates,
        { name: "", email: "", usn: "", phone: "", branch: "", semester: "", college: "", role: "", github: "" },
      ]);
    }
  };

  const handleRemoveTeammate = (index: number) => {
    setTeammates(teammates.filter((_, i) => i !== index));
  };

  const handleUpdateTeammate = (index: number, field: keyof Teammate, value: string) => {
    const updated = [...teammates];
    updated[index] = { ...updated[index], [field]: value };
    setTeammates(updated);
  };

  const handleCopyRef = () => {
    if (!confirmedData?.referenceId) return;
    navigator.clipboard.writeText(confirmedData.referenceId);
    setCopiedRef(true);
    setTimeout(() => setCopiedRef(false), 2000);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSubmitting(true);
      setErrorMsg(null);

      // Pre-validation for Email if enabled
      if (formConfig.email?.enabled !== false && formConfig.email?.required !== false) {
        if (!email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
          setErrorMsg("Please enter a valid email address.");
          setSubmitting(false);
          return;
        }
      } else if (email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
        setErrorMsg("Please enter a valid email address or leave it blank.");
        setSubmitting(false);
        return;
      }

      // Pre-validation for Team Registrations
      if (isTeam) {
        if (teamCfg.requireTeamName !== false && (!teamName || teamName.trim().length < 2)) {
          setErrorMsg("Please provide a valid team name (at least 2 characters).");
          setSubmitting(false);
          return;
        }

        const minSize = teamCfg.minTeamSize || 2;
        const maxSize = teamCfg.maxTeamSize || 4;
        const totalSize = 1 + teammates.length;

        if (totalSize < minSize) {
          setErrorMsg(`Minimum team size is ${minSize} members. Please add at least ${minSize - 1} teammate(s).`);
          setSubmitting(false);
          return;
        }

        if (totalSize > maxSize) {
          setErrorMsg(`Maximum allowed team size is ${maxSize} members.`);
          setSubmitting(false);
          return;
        }

        for (let i = 0; i < teammates.length; i++) {
          const tm = teammates[i];
          if (!tm.name.trim()) {
            setErrorMsg(`Please enter the full name for Teammate #${i + 2}.`);
            setSubmitting(false);
            return;
          }
          if (canCollectTeammateEmail) {
            if (!tm.email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(tm.email.trim())) {
              setErrorMsg(`Please enter a valid email address for Teammate #${i + 2} (${tm.name || "Member"}).`);
              setSubmitting(false);
              return;
            }
          }
          if (canCollectTeammateUsn && (!tm.usn || tm.usn.trim().length < 2)) {
            setErrorMsg(`Please provide USN / Roll Number for Teammate #${i + 2} (${tm.name}).`);
            setSubmitting(false);
            return;
          }
        }
      }

      const finalPs = problemStatement === "__custom__"
        ? customProblemStatement.trim()
        : problemStatement.trim();

      if (isProblemStatementFieldActive && isProblemStatementRequired) {
        if (!finalPs || finalPs.length < 2) {
          setErrorMsg(
            problemStatement === "__custom__"
              ? "Please enter your self-proposed problem statement / challenge title."
              : "Please select or declare a Problem Statement / Challenge.",
          );
          setSubmitting(false);
          return;
        }
      }

      const payload = {
        fullName,
        usn,
        email,
        phone,
        organization,
        branch,
        semester,
        participantType,
        city,
        isTeam,
        teamName: isTeam ? teamName : "",
        teamSize: isTeam ? 1 + teammates.length : 1,
        teammates: isTeam
          ? teammates.filter((t) => t.name.trim() && (!canCollectTeammateEmail || t.email.trim()))
          : [],
        projectTitle,
        githubUrl,
        linkedinUrl,
        resumeUrl,
        portfolioUrl,
        experienceLevel,
        trackPreference: isTrackPreferenceEnabled ? trackPreference : "",
        problemStatement: finalPs,
        mentor,
        projectIdea,
        tshirtSize,
        customAnswers,
      };

      const res = await fetch(`/api/events/${event.slug}/register`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "Failed to submit registration. Please verify your details.");
        return;
      }

      setConfirmedData((data.registration || { referenceId: data.referenceId, eventTitle: event.title, fullName }) as ConfirmedRegistrationData);
      if (onSuccess) {
        onSuccess(data.registration);
      }
    } catch (err: unknown) {
      console.error("Registration error:", err instanceof Error ? err.message : err);
      setErrorMsg("An unexpected network error occurred. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="gfz-dynamic-form-wrapper">
      <style>{DYNAMIC_FORM_STYLES}</style>

      {confirmedData ? (
        <div className="gfz-ticket-container">
          {/* Animated Header */}
          <div className="gfz-ticket-header">
            <div className="gfz-ticket-icon-outer">
              <div className="gfz-ticket-pulse-ring" />
              <div className="gfz-ticket-success-icon">
                <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                  <polyline points="20 6 9 17 4 12" />
                </svg>
              </div>
            </div>
            <div className="gfz-ticket-status-pill">
              <span className="gfz-ticket-status-dot" />
              <span>OFFICIAL REGISTRATION CONFIRMED</span>
            </div>
            <h3 className="gfz-ticket-title">Welcome to {event.title}!</h3>
            <p className="gfz-ticket-desc">
              Your official digital pass has been generated and confirmed in the {siteConfig.brandName} event registry.
            </p>
          </div>

          {/* Futuristic VIP Digital Boarding Pass */}
          <div className="gfz-pass-card">
            <div className="gfz-pass-notch gfz-pass-notch-left" />
            <div className="gfz-pass-notch gfz-pass-notch-right" />

            <div className="gfz-pass-header">
              <div className="gfz-pass-header-info">
                <span className="gfz-pass-label">REGISTRATION REFERENCE PASS</span>
                <div className="gfz-pass-code">{confirmedData.referenceId}</div>
              </div>
              <button
                type="button"
                onClick={handleCopyRef}
                className={`gfz-copy-btn ${copiedRef ? "copied" : ""}`}
                title="Copy Reference ID to clipboard"
              >
                {copiedRef ? (
                  <>
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                      <polyline points="20 6 9 17 4 12" />
                    </svg>
                    <span>Copied! </span>
                  </>
                ) : (
                  <>
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <rect x="9" y="9" width="13" height="13" rx="2" ry="2" />
                      <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
                    </svg>
                    <span>Copy ID</span>
                  </>
                )}
              </button>
            </div>

            <div className="gfz-pass-divider" />

            <div className="gfz-pass-grid">
              <div className="gfz-pass-item" style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
                <span className="gfz-pass-item-label">PARTICIPANT / TEAM LEADER</span>
                <span className="gfz-pass-item-val gfz-val-strong">{confirmedData.fullName || fullName}</span>
              </div>
              {isTeam && teamName && (
                <div className="gfz-pass-item" style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
                  <span className="gfz-pass-item-label">TEAM NAME</span>
                  <span className="gfz-pass-item-val highlight-indigo">{teamName}</span>
                </div>
              )}
              {email ? (
                <div className="gfz-pass-item" style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
                  <span className="gfz-pass-item-label">REGISTERED EMAIL</span>
                  <span className="gfz-pass-item-val gfz-val-email">{email}</span>
                </div>
              ) : null}
              <div className="gfz-pass-item" style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
                <span className="gfz-pass-item-label">DELIVERY MODE</span>
                <span className="gfz-pass-item-val highlight-cyan">{formatDeliveryMode(event.mode)}</span>
              </div>
              {isTrackPreferenceEnabled && (confirmedData.trackPreference || trackPreference) && (
                <div className="gfz-pass-item gfz-pass-full" style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
                  <span className="gfz-pass-item-label">CHALLENGE TRACK</span>
                  <span className="gfz-pass-item-val highlight-amber">{confirmedData.trackPreference || trackPreference}</span>
                </div>
              )}
              {(confirmedData.problemStatement || (problemStatement === "__custom__" ? customProblemStatement : problemStatement)) && (
                <div className="gfz-pass-item gfz-pass-full" style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
                  <span className="gfz-pass-item-label">DECLARED PROBLEM STATEMENT</span>
                  <span className="gfz-pass-item-val highlight-amber">{confirmedData.problemStatement || (problemStatement === "__custom__" ? customProblemStatement : problemStatement)}</span>
                </div>
              )}
              {(confirmedData.mentor || mentor) && (
                <div className="gfz-pass-item gfz-pass-full" style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
                  <span className="gfz-pass-item-label">FACULTY MENTOR / GUIDE</span>
                  <span className="gfz-pass-item-val highlight-cyan">‍{confirmedData.mentor || mentor}</span>
                </div>
              )}
              {event.venue && (
                <div className="gfz-pass-item gfz-pass-full" style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
                  <span className="gfz-pass-item-label">EVENT VENUE</span>
                  <span className="gfz-pass-item-val gfz-val-venue">{event.venue}</span>
                </div>
              )}
            </div>

            <div className="gfz-pass-footer">
              <div className="gfz-pass-security-seal">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                </svg>
                <span>Verified in {siteConfig.brandName} Official Event Registry</span>
              </div>
              <span className="gfz-pass-status-active">PASS: CONFIRMED </span>
            </div>
          </div>

          {/* Post-Registration WhatsApp Group Join Card */}
          {(() => {
            const whatsappCfg =
              confirmedData?.whatsappGroup ||
              (formConfig?.whatsappGroup?.enabled && formConfig?.whatsappGroup?.url
                ? formConfig.whatsappGroup
                : null);

            if (!whatsappCfg?.enabled || !whatsappCfg?.url) return null;

            return (
              <div className="gfz-whatsapp-post-box">
                <div className="gfz-whatsapp-badge-icon" aria-hidden="true">
                  <svg width="24" height="24" viewBox="0 0 24 24" fill="#ffffff">
                    <path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91C2.13 13.66 2.59 15.36 3.45 16.86L2.05 22L7.3 20.62C8.75 21.41 10.38 21.83 12.04 21.83C17.5 21.83 21.95 17.38 21.95 11.92C21.95 9.27 20.92 6.78 19.05 4.91C17.18 3.03 14.69 2 12.04 2M12.05 3.67C14.25 3.67 16.31 4.53 17.87 6.09C19.42 7.65 20.28 9.72 20.28 11.92C20.28 16.46 16.58 20.15 12.04 20.15C10.56 20.15 9.11 19.76 7.85 19L7.55 18.83L4.43 19.65L5.26 16.61L5.06 16.29C4.24 15 3.8 13.47 3.8 11.91C3.81 7.37 7.5 3.67 12.05 3.67M9.53 7.33C9.33 7.33 9.03 7.4 8.78 7.68C8.54 7.95 7.87 8.58 7.87 9.87C7.87 11.16 8.81 12.41 8.94 12.58C9.07 12.75 10.74 15.46 13.38 16.49C15.57 17.35 16.02 17.18 16.49 17.14C16.96 17.1 18.01 16.51 18.23 15.9C18.45 15.28 18.45 14.75 18.38 14.64C18.31 14.53 18.14 14.47 17.89 14.34C17.64 14.21 16.41 13.6 16.18 13.52C15.95 13.43 15.79 13.39 15.62 13.64C15.45 13.89 14.98 14.47 14.83 14.64C14.68 14.8 14.54 14.82 14.29 14.7C14.04 14.57 12.98 14.22 11.72 13.1C10.74 12.23 10.08 11.15 9.95 10.93C9.82 10.71 9.94 10.58 10.07 10.45C10.18 10.34 10.32 10.16 10.45 10.01C10.58 9.86 10.62 9.75 10.7 9.58C10.78 9.41 10.74 9.27 10.68 9.15C10.62 9.03 10.12 7.79 9.91 7.29C9.71 6.8 9.51 6.87 9.36 6.86C9.22 6.85 9.05 6.85 8.88 6.85L9.53 7.33Z" />
                  </svg>
                </div>
                <div className="gfz-whatsapp-post-content">
                  <span className="gfz-whatsapp-post-label">OFFICIAL PARTICIPANT COMMUNITY</span>
                  <h4 className="gfz-whatsapp-post-title">
                    {whatsappCfg.title || "Join Official WhatsApp Group"}
                  </h4>
                  <p className="gfz-whatsapp-post-desc">
                    {whatsappCfg.message || "Connect with fellow participants, mentors, organizers, and get live event announcements."}
                  </p>
                </div>
                <a
                  href={whatsappCfg.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="gfz-whatsapp-join-btn"
                >
                  <span>Join WhatsApp Group</span>
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" />
                    <polyline points="15 3 21 3 21 9" />
                    <line x1="10" y1="14" x2="21" y2="3" />
                  </svg>
                </a>
              </div>
            );
          })()}

          <div className="gfz-ticket-actions">
            {onCancel ? (
              <button
                type="button"
                onClick={onCancel}
                className="gfz-btn-primary gfz-pass-done-btn"
              >
                <span>Done &amp; Close</span>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                  <polyline points="20 6 9 17 4 12" />
                </svg>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="gfz-btn-primary gfz-pass-done-btn"
              >
                <span>Return to Event</span>
              </button>
            )}
          </div>
        </div>
      ) : isExternal ? (
        <div className="gfz-external-box">
          
          <h3 className="gfz-external-title">Partner Portal Registration</h3>
          <p className="gfz-external-desc">
            Registrations for <strong>{event.title}</strong> are hosted externally on our partner platform. Click below to continue.
          </p>
          <a
            href={event.externalRegistrationUrl}
            target="_blank"
            rel="noreferrer"
            className="gfz-btn-primary"
            style={{ textDecoration: "none", display: "inline-flex" }}
          >
            <span>Continue to Partner Portal</span>
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" />
              <polyline points="15 3 21 3 21 9" />
              <line x1="10" y1="14" x2="21" y2="3" />
            </svg>
          </a>
        </div>
      ) : isClosed ? (
        <div className="gfz-closed-box">
          
          <h3 className="gfz-closed-title">Registration Closed</h3>
          <p className="gfz-closed-desc">
            {isFull
              ? "This event has reached full registration capacity. Thank you for your interest!"
              : `Registration is currently closed because this event is ${event.status}.`}
          </p>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="gfz-reg-form" noValidate={false}>
      {/* Error Alert Message */}
      {errorMsg && (
        <div className="gfz-alert-error" role="alert">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0 }}>
            <circle cx="12" cy="12" r="10" />
            <line x1="12" y1="8" x2="12" y2="12" />
            <line x1="12" y1="16" x2="12.01" y2="16" />
          </svg>
          <div style={{ flex: 1, minWidth: 0 }}>{errorMsg}</div>
        </div>
      )}

      {/* Participation Model Toggle (Rendered only if Admin enabled Team Registration) */}
      {teamCfg.enabled && (
        <div className="gfz-section-box">
          <div className="gfz-section-title">
            Participation Model
          </div>
          <div className="gfz-toggle-grid">
            {teamCfg.allowSolo && (
              <button
                type="button"
                onClick={() => setIsTeam(false)}
                className={`gfz-toggle-btn ${!isTeam ? "active-solo" : ""}`}
              >
                
                <span className="gfz-toggle-text">Solo Innovator</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setIsTeam(true)}
              className={`gfz-toggle-btn ${isTeam ? "active-team" : ""}`}
            >
              
              <span className="gfz-toggle-text">
                Team Registration ({teamCfg.minTeamSize || 2}–{teamCfg.maxTeamSize || 4} members)
 </span>
            </button>
          </div>
        </div>
      )}

      {/* Team Name Section (If team registration selected) */}
      {isTeam && (
        <div className="gfz-field">
          <label className="gfz-label">
            <span>Team Name</span>
            {teamCfg.requireTeamName !== false && <span className="gfz-req">*</span>}
          </label>
          <input
            type="text"
            required={teamCfg.requireTeamName !== false}
            value={teamName}
            onChange={(e) => setTeamName(e.target.value)}
            placeholder="Enter Team Name"
            className="gfz-input"
          />
        </div>
      )}

      {/* Primary Participant / Team Leader Information (UPPER) */}
      <div className="gfz-leader-section" style={{ display: "flex", flexDirection: "column", gap: "1.15rem" }}>
        {isTeam && (
          <div style={{ display: "flex", alignItems: "center", gap: "8px", paddingTop: "4px" }}>
            <span style={{ fontSize: "0.82rem", fontWeight: 700, color: "#b4f046", letterSpacing: "0.04em", textTransform: "uppercase" }}>
              Team Leader Details (Primary Contact)
 </span>
          </div>
        )}

        {/* Full Name & Email Grid */}
        <div className={formConfig.email?.enabled !== false ? "gfz-grid-2" : "gfz-grid-1"}>
          <div className="gfz-field">
            <label className="gfz-label">
              <span>{isTeam ? "Team Leader Full Name" : "Full Name"}</span>
              <span className="gfz-req">*</span>
            </label>
            <input
              type="text"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder={isTeam ? "Enter Team Leader Full Name" : "Enter Full Name"}
              className="gfz-input"
            />
          </div>

          {formConfig.email?.enabled !== false && (
            <div className="gfz-field">
              <label className="gfz-label">
                <span>{formConfig.email?.label || (isTeam ? "Team Leader Email" : "Email Address")}</span>
                {formConfig.email?.required !== false && <span className="gfz-req">*</span>}
              </label>
              <input
                type="email"
                required={formConfig.email?.required !== false}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder={getCleanPlaceholder(formConfig.email?.placeholder, "Enter Email Address")}
                className="gfz-input"
              />
            </div>
          )}
        </div>

        {/* USN & Phone Number Grid */}
        {(formConfig.usn?.enabled || formConfig.phone?.enabled) && (
          <div className={formConfig.usn?.enabled && formConfig.phone?.enabled ? "gfz-grid-2" : "gfz-grid-1"}>
            {formConfig.usn?.enabled && (
              <div className="gfz-field">
                <label className="gfz-label">
                  <span>{formConfig.usn?.label || "USN / Roll Number / Student ID"}</span>
                  {formConfig.usn?.required && <span className="gfz-req">*</span>}
                </label>
                <input
                  type="text"
                  required={formConfig.usn?.required}
                  value={usn}
                  onChange={(e) => setUsn(e.target.value)}
                  placeholder={getCleanPlaceholder(formConfig.usn?.placeholder, "Enter USN / Roll Number / Student ID")}
                  className="gfz-input"
                />
              </div>
            )}

            {formConfig.phone?.enabled && (
              <div className="gfz-field">
                <label className="gfz-label">
                  <span>{formConfig.phone?.label || "Phone / WhatsApp Number"}</span>
                  {formConfig.phone?.required && <span className="gfz-req">*</span>}
                </label>
                <input
                  type="tel"
                  required={formConfig.phone?.required}
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder={getCleanPlaceholder(formConfig.phone?.placeholder, "Enter Phone / WhatsApp Number")}
                  className="gfz-input"
                />
              </div>
            )}
          </div>
        )}

        {/* Organization / College (if enabled by Admin) */}
        {formConfig.organization?.enabled && (
          <div className="gfz-field">
            <label className="gfz-label">
              <span>{formConfig.organization?.label || "College / University / Company"}</span>
              {formConfig.organization?.required && <span className="gfz-req">*</span>}
            </label>
            <input
              type="text"
              required={formConfig.organization?.required}
              value={organization}
              onChange={(e) => setOrganization(e.target.value)}
              placeholder={getCleanPlaceholder(formConfig.organization?.placeholder, "Enter College / University / Organization Name")}
              className="gfz-input"
            />
          </div>
        )}

        {/* Branch & Semester / Academic Year (if enabled by Admin) */}
        {(formConfig.branch?.enabled || formConfig.semester?.enabled) && (
          <div className={formConfig.branch?.enabled && formConfig.semester?.enabled ? "gfz-grid-2" : "gfz-grid-1"}>
            {formConfig.branch?.enabled && (
              <div className="gfz-field">
                <label className="gfz-label">
                  <span>{formConfig.branch?.label || "Branch / Department"}</span>
                  {formConfig.branch?.required && <span className="gfz-req">*</span>}
                </label>
                <input
                  type="text"
                  required={formConfig.branch?.required}
                  value={branch}
                  onChange={(e) => setBranch(e.target.value)}
                  placeholder={getCleanPlaceholder(formConfig.branch?.placeholder, "Enter Branch / Department")}
                  className="gfz-input"
                />
              </div>
            )}

            {formConfig.semester?.enabled && (
              <div className="gfz-field">
                <label className="gfz-label">
                  <span>{formConfig.semester?.label || "Semester / Academic Year"}</span>
                  {formConfig.semester?.required && <span className="gfz-req">*</span>}
                </label>
                <input
                  type="text"
                  required={formConfig.semester?.required}
                  value={semester}
                  onChange={(e) => setSemester(e.target.value)}
                  placeholder={getCleanPlaceholder(formConfig.semester?.placeholder, "Enter Semester / Academic Year")}
                  className="gfz-input"
                />
              </div>
            )}
          </div>
        )}

        {/* Participant Role & City (if enabled by Admin) */}
        {(formConfig.participantType?.enabled || formConfig.city?.enabled) && (
          <div className={formConfig.participantType?.enabled && formConfig.city?.enabled ? "gfz-grid-2" : "gfz-grid-1"}>
            {formConfig.participantType?.enabled && (
              <div className="gfz-field">
                <label className="gfz-label">
                  <span>{formConfig.participantType?.label || "Participant Role"}</span>
                  {formConfig.participantType?.required && <span className="gfz-req">*</span>}
                </label>
                <select
                  value={participantType}
                  onChange={(e) => setParticipantType(e.target.value)}
                  className="gfz-select"
                >
                  {(formConfig.participantType?.options || ["Student", "Working Professional", "Researcher / Freelancer", "Startup Founder"]).map((opt: string) => (
                    <option key={opt} value={opt}>{opt}</option>
                  ))}
                </select>
              </div>
            )}

            {formConfig.city?.enabled && (
              <div className="gfz-field">
                <label className="gfz-label">
                  <span>{formConfig.city?.label || "City & Region"}</span>
                  {formConfig.city?.required && <span className="gfz-req">*</span>}
                </label>
                <input
                  type="text"
                  required={formConfig.city?.required}
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  placeholder={getCleanPlaceholder(formConfig.city?.placeholder, "Enter City & State")}
                  className="gfz-input"
                />
              </div>
            )}
          </div>
        )}

        {/* Mentor / Faculty Guide / Advisor (if enabled by Admin) */}
        {formConfig.mentor?.enabled && (
          <div className="gfz-field">
            <label className="gfz-label">
              <span>‍{formConfig.mentor?.label || "Mentor / Faculty Guide / Advisor"}</span>
              {formConfig.mentor?.required && <span className="gfz-req">*</span>}
            </label>
            <input
              type="text"
              required={formConfig.mentor?.required}
              value={mentor}
              onChange={(e) => setMentor(e.target.value)}
              placeholder={getCleanPlaceholder(formConfig.mentor?.placeholder, "Enter Mentor / Faculty Guide Name")}
              className="gfz-input"
            />
          </div>
        )}
      </div>

      {/* Teammate Details Section (DOWN SIDE / BELOW LEADER) */}
      {isTeam && (
        <div className="gfz-section-box gfz-team-box">
          <div className="gfz-team-header-row" style={{ marginTop: 0 }}>
            <span className="gfz-team-count-badge">
              TEAM MEMBERS (Leader + {teammates.length} teammate{teammates.length > 1 ? "s" : ""})
 </span>
            {teammates.length < (teamCfg.maxTeamSize || 4) - 1 && (
              <button
                type="button"
                onClick={handleAddTeammate}
                className="gfz-btn-add-tm"
              >
                + Add Teammate
              </button>
            )}
          </div>

          <div className="gfz-teammates-list">
            {teammates.map((tm, idx) => (
              <div key={idx} className="gfz-teammate-card">
                <div className="gfz-tm-card-header">
                  <span className="gfz-tm-index-badge">
                    Teammate #{idx + 2} {tm.name ? `· ${tm.name}` : ""}
 </span>
                  {teammates.length > 1 && (
                    <button
                      type="button"
                      onClick={() => handleRemoveTeammate(idx)}
                      className="gfz-tm-remove-btn"
                      title="Remove teammate"
                    >
                      Remove </button>
                  )}
                </div>

                <div className={canCollectTeammateEmail ? "gfz-grid-2" : "gfz-grid-1"}>
                  <div className="gfz-field">
                    <input
                      type="text"
                      required
                      placeholder="Enter Teammate Full Name *"
                      value={tm.name}
                      onChange={(e) => handleUpdateTeammate(idx, "name", e.target.value)}
                      className="gfz-input"
                    />
                  </div>
                  {canCollectTeammateEmail && (
                    <div className="gfz-field">
                      <input
                        type="email"
                        required
                        placeholder="Enter Teammate Email Address *"
                        value={tm.email}
                        onChange={(e) => handleUpdateTeammate(idx, "email", e.target.value)}
                        className="gfz-input"
                      />
                    </div>
                  )}
                </div>

                {/* Optional/Configured Teammate Details */}
                {(canCollectTeammateUsn || canCollectTeammatePhone || canCollectTeammateBranch || canCollectTeammateSemester || canCollectTeammateCollege || canCollectTeammateRole || canCollectTeammateGithub) && (
                  <div className="gfz-grid-2" style={{ marginTop: "10px" }}>
                    {canCollectTeammateUsn && (
                      <div className="gfz-field">
                        <input
                          type="text"
                          required
                          placeholder="Enter Teammate USN / Roll Number *"
                          value={tm.usn || ""}
                          onChange={(e) => handleUpdateTeammate(idx, "usn", e.target.value)}
                          className="gfz-input"
                        />
                      </div>
                    )}
                    {canCollectTeammatePhone && (
                      <div className="gfz-field">
                        <input
                          type="tel"
                          placeholder="Enter Teammate Phone / WhatsApp Number"
                          value={tm.phone || ""}
                          onChange={(e) => handleUpdateTeammate(idx, "phone", e.target.value)}
                          className="gfz-input"
                        />
                      </div>
                    )}
                    {canCollectTeammateBranch && (
                      <div className="gfz-field">
                        <input
                          type="text"
                          placeholder="Enter Teammate Branch / Department"
                          value={tm.branch || ""}
                          onChange={(e) => handleUpdateTeammate(idx, "branch", e.target.value)}
                          className="gfz-input"
                        />
                      </div>
                    )}
                    {canCollectTeammateSemester && (
                      <div className="gfz-field">
                        <input
                          type="text"
                          placeholder="Enter Teammate Semester / Academic Year"
                          value={tm.semester || ""}
                          onChange={(e) => handleUpdateTeammate(idx, "semester", e.target.value)}
                          className="gfz-input"
                        />
                      </div>
                    )}
                    {canCollectTeammateCollege && (
                      <div className="gfz-field">
                        <input
                          type="text"
                          placeholder="Enter Teammate College / Institution Name"
                          value={tm.college || ""}
                          onChange={(e) => handleUpdateTeammate(idx, "college", e.target.value)}
                          className="gfz-input"
                        />
                      </div>
                    )}
                    {canCollectTeammateRole && (
                      <div className="gfz-field">
                        <input
                          type="text"
                          placeholder="Enter Teammate Role (Frontend, Backend, ML, etc.)"
                          value={tm.role || ""}
                          onChange={(e) => handleUpdateTeammate(idx, "role", e.target.value)}
                          className="gfz-input"
                        />
                      </div>
                    )}
                    {canCollectTeammateGithub && (
                      <div className="gfz-field">
                        <input
                          type="url"
                          placeholder="Enter Teammate GitHub Profile URL (Optional)"
                          value={tm.github || ""}
                          onChange={(e) => handleUpdateTeammate(idx, "github", e.target.value)}
                          className="gfz-input"
                        />
                      </div>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}


      {/* Declared Problem Statement / Challenge Selection */}
      {isProblemStatementFieldActive && (
        <div className="gfz-field gfz-ps-field" id="ps-selection-field">
          <label className="gfz-label highlight-amber">
            <span>{formConfig.problemStatement?.label || "Declared Problem Statement / Challenge"}</span>
            {isProblemStatementRequired && <span className="gfz-req">*</span>}
          </label>

          {availablePsOptions.length > 0 ? (
            <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
              <select
                value={problemStatement}
                onChange={(e) => {
                  setProblemStatement(e.target.value);
                  if (e.target.value !== "__custom__") {
                    setCustomProblemStatement("");
                  }
                }}
                required={isProblemStatementRequired}
                className="gfz-select gfz-ps-select"
              >
                <option value="">
                  {isProblemStatementRequired
                    ? "-- Select a Declared Problem Statement / Challenge * --"
                    : "-- Select a Declared Problem Statement (Optional) --"}
                </option>
                {availablePsOptions.map((ps: string) => (
                  <option key={ps} value={ps}>
                    {ps}
                  </option>
                ))}
                <option value="__custom__">Self-Proposed / Open Innovation Challenge</option>
              </select>

              {problemStatement === "__custom__" && (
                <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
                  <input
                    type="text"
                    required={isProblemStatementRequired}
                    value={customProblemStatement}
                    onChange={(e) => setCustomProblemStatement(e.target.value)}
                    placeholder="Enter your self-proposed problem statement / challenge title..."
                    className="gfz-input"
                    autoFocus
                  />
                  <small style={{ fontSize: "0.72rem", color: "#94a3b8" }}>
                    State the core challenge or problem your team will solve.
                  </small>
                </div>
              )}
            </div>
          ) : (
            <input
              type="text"
              required={isProblemStatementRequired}
              value={problemStatement}
              onChange={(e) => setProblemStatement(e.target.value)}
              placeholder={getCleanPlaceholder(
                formConfig.problemStatement?.placeholder,
                "Enter your declared problem statement or challenge...",
              )}
              className="gfz-input"
            />
          )}
        </div>
      )}

      {/* Track / Theme Preference (if enabled by Admin) */}
      {isTrackPreferenceEnabled && (
        <div className="gfz-field">
          <label className="gfz-label">
            <span>{formConfig.trackPreference?.label || "Track / Theme Preference"}</span>
            {formConfig.trackPreference?.required && <span className="gfz-req">*</span>}
          </label>
          {Array.isArray(formConfig.trackPreference?.options) && formConfig.trackPreference.options.length > 0 ? (
            <select
              required={Boolean(formConfig.trackPreference?.required)}
              value={trackPreference}
              onChange={(e) => setTrackPreference(e.target.value)}
              className="gfz-select"
            >
              <option value="">
                {formConfig.trackPreference?.required
                  ? "-- Select Track / Theme * --"
                  : "-- Select Track / Theme (Optional) --"}
              </option>
              {formConfig.trackPreference.options.map((opt: string) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
            </select>
          ) : (
            <input
              type="text"
              required={Boolean(formConfig.trackPreference?.required)}
              value={trackPreference}
              onChange={(e) => setTrackPreference(e.target.value)}
              placeholder={getCleanPlaceholder(
                formConfig.trackPreference?.placeholder,
                "Enter preferred track / theme...",
              )}
              className="gfz-input"
            />
          )}
        </div>
      )}


      {/* Project / Prototype Title (if enabled by Admin) */}
      {formConfig.projectTitle?.enabled && (
        <div className="gfz-field">
          <label className="gfz-label">
            <span>{formConfig.projectTitle?.label || "Project / Prototype Title"}</span>
            {formConfig.projectTitle?.required && <span className="gfz-req">*</span>}
          </label>
          <input
            type="text"
            required={formConfig.projectTitle?.required}
            value={projectTitle}
            onChange={(e) => setProjectTitle(e.target.value)}
            placeholder={getCleanPlaceholder(formConfig.projectTitle?.placeholder, "Enter Project / Prototype Title")}
            className="gfz-input"
          />
        </div>
      )}

      {/* Developer Links: GitHub & LinkedIn (if enabled by Admin) */}
      {(formConfig.githubUrl?.enabled || formConfig.linkedinUrl?.enabled) && (
        <div className={formConfig.githubUrl?.enabled && formConfig.linkedinUrl?.enabled ? "gfz-grid-2" : "gfz-grid-1"}>
          {formConfig.githubUrl?.enabled && (
            <div className="gfz-field">
              <label className="gfz-label">
                <span>GitHub Profile URL</span>
                {formConfig.githubUrl?.required && <span className="gfz-req">*</span>}
              </label>
              <input
                type="url"
                required={formConfig.githubUrl?.required}
                value={githubUrl}
                onChange={(e) => setGithubUrl(e.target.value)}
                placeholder={getCleanPlaceholder(formConfig.githubUrl?.placeholder, "Enter GitHub Profile URL")}
                className="gfz-input"
              />
            </div>
          )}

          {formConfig.linkedinUrl?.enabled && (
            <div className="gfz-field">
              <label className="gfz-label">
                <span>LinkedIn Profile URL</span>
                {formConfig.linkedinUrl?.required && <span className="gfz-req">*</span>}
              </label>
              <input
                type="url"
                required={formConfig.linkedinUrl?.required}
                value={linkedinUrl}
                onChange={(e) => setLinkedinUrl(e.target.value)}
                placeholder={getCleanPlaceholder(formConfig.linkedinUrl?.placeholder, "Enter LinkedIn Profile URL")}
                className="gfz-input"
              />
            </div>
          )}
        </div>
      )}

      {/* Resume & Portfolio (if enabled by Admin) */}
      {(formConfig.resumeUrl?.enabled || formConfig.portfolioUrl?.enabled) && (
        <div className={formConfig.resumeUrl?.enabled && formConfig.portfolioUrl?.enabled ? "gfz-grid-2" : "gfz-grid-1"}>
          {formConfig.resumeUrl?.enabled && (
            <div className="gfz-field">
              <label className="gfz-label">
                <span>Resume / CV Link</span>
                {formConfig.resumeUrl?.required && <span className="gfz-req">*</span>}
              </label>
              <input
                type="url"
                required={formConfig.resumeUrl?.required}
                value={resumeUrl}
                onChange={(e) => setResumeUrl(e.target.value)}
                placeholder={getCleanPlaceholder(formConfig.resumeUrl?.placeholder, "Enter Resume / CV Link (Google Drive / Cloud)")}
                className="gfz-input"
              />
            </div>
          )}

          {formConfig.portfolioUrl?.enabled && (
            <div className="gfz-field">
              <label className="gfz-label">
                <span>Portfolio / Website</span>
                {formConfig.portfolioUrl?.required && <span className="gfz-req">*</span>}
              </label>
              <input
                type="url"
                required={formConfig.portfolioUrl?.required}
                value={portfolioUrl}
                onChange={(e) => setPortfolioUrl(e.target.value)}
                placeholder={getCleanPlaceholder(formConfig.portfolioUrl?.placeholder, "Enter Portfolio / Website Link")}
                className="gfz-input"
              />
            </div>
          )}
        </div>
      )}

      {/* Experience Level & T-Shirt Size (if enabled by Admin) */}
      {(formConfig.experienceLevel?.enabled || formConfig.tshirtSize?.enabled) && (
        <div className={formConfig.experienceLevel?.enabled && formConfig.tshirtSize?.enabled ? "gfz-grid-2" : "gfz-grid-1"}>
          {formConfig.experienceLevel?.enabled && (
            <div className="gfz-field">
              <label className="gfz-label">
                <span>Experience Level</span>
                {formConfig.experienceLevel?.required && <span className="gfz-req">*</span>}
              </label>
              <select
                value={experienceLevel}
                onChange={(e) => setExperienceLevel(e.target.value)}
                className="gfz-select"
              >
                {(formConfig.experienceLevel?.options || ["Beginner (0-1 yrs)", "Intermediate (1-3 yrs)", "Advanced (3+ yrs)"]).map((opt: string) => (
                  <option key={opt} value={opt}>{opt}</option>
                ))}
              </select>
            </div>
          )}

          {formConfig.tshirtSize?.enabled && (
            <div className="gfz-field">
              <label className="gfz-label">
                <span>T-Shirt Size (Swag)</span>
                {formConfig.tshirtSize?.required && <span className="gfz-req">*</span>}
              </label>
              <div className="gfz-tshirt-pills">
                {(formConfig.tshirtSize?.options || ["S", "M", "L", "XL", "XXL"]).map((sz: string) => (
                  <button
                    key={sz}
                    type="button"
                    onClick={() => setTshirtSize(sz)}
                    className={`gfz-tshirt-btn ${tshirtSize === sz ? "active" : ""}`}
                  >
                    {sz}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Project Concept / Pitch (if enabled by Admin) */}
      {formConfig.projectIdea?.enabled && (
        <div className="gfz-field">
          <label className="gfz-label">
            <span>{formConfig.projectIdea?.label || "Project Concept / Pitch"}</span>
            {formConfig.projectIdea?.required && <span className="gfz-req">*</span>}
          </label>
          <textarea
            rows={3}
            required={formConfig.projectIdea?.required}
            value={projectIdea}
            onChange={(e) => setProjectIdea(e.target.value)}
            placeholder={getCleanPlaceholder(formConfig.projectIdea?.placeholder, "Enter brief project pitch / concept & planned stack...")}
            className="gfz-textarea"
          />
        </div>
      )}

      {/* Custom Questions (if any configured by Admin) */}
      {Array.isArray(formConfig.customFields) && formConfig.customFields.length > 0 && (
        <div className="gfz-custom-fields-wrap">
          <span className="gfz-section-title">
            Additional Questions
 </span>
          {formConfig.customFields.map((q: {
            id: string;
            label: string;
            type?: string;
            required?: boolean;
            placeholder?: string;
            options?: string[];
          }) => (
            <div key={q.id} className="gfz-field">
              <label className="gfz-label">
                <span>{q.label}</span>
                {q.required && <span className="gfz-req">*</span>}
              </label>
              {q.type === "textarea" ? (
                <textarea
                  required={q.required}
                  placeholder={getCleanPlaceholder(q.placeholder, "Enter your answer...")}
                  rows={2}
                  value={customAnswers[q.id] || ""}
                  onChange={(e) => setCustomAnswers({ ...customAnswers, [q.id]: e.target.value })}
                  className="gfz-textarea"
                />
              ) : q.type === "select" ? (
                <select
                  required={q.required}
                  value={customAnswers[q.id] || ""}
                  onChange={(e) => setCustomAnswers({ ...customAnswers, [q.id]: e.target.value })}
                  className="gfz-select"
                >
                  <option value="">Select an option...</option>
                  {(q.options || []).map((opt: string) => (
                    <option key={opt} value={opt}>{opt}</option>
                  ))}
                </select>
              ) : (
                <input
                  type="text"
                  required={q.required}
                  placeholder={getCleanPlaceholder(q.placeholder, "Enter your answer...")}
                  value={customAnswers[q.id] || ""}
                  onChange={(e) => setCustomAnswers({ ...customAnswers, [q.id]: e.target.value })}
                  className="gfz-input"
                />
              )}
            </div>
          ))}
        </div>
      )}


      {/* Action Bar (Submit & Cancel Buttons) */}
      <div className="gfz-action-bar">
        <button
          type="submit"
          disabled={submitting}
          className="gfz-btn-primary gfz-submit-btn"
        >
          {submitting ? (
            <>
              <svg className="gfz-spinner" width="18" height="18" viewBox="0 0 24 24" fill="none">
                <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="3" strokeDasharray="30 60" />
              </svg>
              <span>Securing Your Registration...</span>
            </>
          ) : (
            <>
              <span>Registration Now</span>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <line x1="5" y1="12" x2="19" y2="12" />
                <polyline points="12 5 19 12 12 19" />
              </svg>
            </>
          )}
        </button>

        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            className="gfz-btn-cancel"
          >
            Cancel
          </button>
        )}
      </div>

      <div className="gfz-trust-footer">
        Free registration. No credit card required. Confirmation pass generated instantly.
      </div>
        </form>
      )}
    </div>
  );
}

const DYNAMIC_FORM_STYLES = `
  .gfz-dynamic-form-wrapper {
    width: 100%;
    position: relative;
    box-sizing: border-box;
  }

  @keyframes gfzPulseRing {
    0% { transform: scale(0.95); opacity: 0.8; }
    50% { transform: scale(1.15); opacity: 0.25; }
    100% { transform: scale(0.95); opacity: 0.8; }
  }

  @keyframes gfzBlinkDot {
    0%, 100% { opacity: 1; transform: scale(1); }
    50% { opacity: 0.35; transform: scale(0.8); }
  }

  @keyframes gfzPassFadeIn {
    from { opacity: 0; transform: translateY(12px) scale(0.98); }
    to { opacity: 1; transform: translateY(0) scale(1); }
  }

  @keyframes gfzSpin {
    to { transform: rotate(360deg); }
  }

  .gfz-reg-form {
    display: flex;
    flex-direction: column;
    gap: 1.15rem;
    width: 100%;
  }

  /* Grids */
  .gfz-grid-2 {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 12px;
  }

  .gfz-grid-1 {
    display: grid;
    grid-template-columns: 1fr;
    gap: 12px;
  }

  /* Field & Labels */
  .gfz-field {
    display: flex;
    flex-direction: column;
    gap: 5px;
    min-width: 0;
  }

  .gfz-label {
    display: flex;
    align-items: center;
    gap: 4px;
    font-size: 0.8rem;
    font-weight: 600;
    color: #cbd5e1;
    letter-spacing: 0.01em;
    user-select: none;
  }

  .gfz-req {
    color: #b4f046;
    font-weight: 700;
  }

  /* Inputs, Selects, Textareas */
  .gfz-input,
  .gfz-select,
  .gfz-textarea {
    width: 100%;
    background: rgba(10, 16, 30, 0.85);
    color: #f8fafc;
    border: 1px solid rgba(255, 255, 255, 0.12);
    border-radius: 9px;
    padding: 10px 13px;
    font-size: 0.9rem;
    line-height: 1.4;
    font-family: inherit;
    box-shadow: inset 0 2px 4px rgba(0, 0, 0, 0.25);
    transition: border-color 0.2s cubic-bezier(0.16, 1, 0.3, 1),
                box-shadow 0.2s cubic-bezier(0.16, 1, 0.3, 1),
                background 0.2s cubic-bezier(0.16, 1, 0.3, 1);
    box-sizing: border-box;
  }

  .gfz-input::placeholder,
  .gfz-textarea::placeholder {
    color: rgba(148, 163, 184, 0.55);
  }

  .gfz-input:hover,
  .gfz-select:hover,
  .gfz-textarea:hover {
    border-color: rgba(255, 255, 255, 0.24);
  }

  .gfz-input:focus,
  .gfz-select:focus,
  .gfz-textarea:focus {
    outline: none;
    background: rgba(14, 23, 44, 0.96);
    border-color: #b4f046;
    box-shadow: 0 0 0 3px rgba(180, 240, 70, 0.18), inset 0 1px 3px rgba(0, 0, 0, 0.3);
  }

  .gfz-select {
    cursor: pointer;
  }

  .gfz-select option {
    background: #111613;
    color: #f8fafc;
  }

  .gfz-track-field {
    background: rgba(231, 216, 168, 0.05);
    border: 1px solid rgba(231, 216, 168, 0.22);
    border-radius: 12px;
    padding: 12px 14px;
  }

  .gfz-track-select {
    border-color: rgba(231, 216, 168, 0.35);
  }
  .gfz-track-select:focus {
    border-color: #e7d8a8;
    box-shadow: 0 0 0 3px rgba(231, 216, 168, 0.2);
  }

  .gfz-ps-select {
    border-color: rgba(180, 240, 70, 0.32);
  }
  .gfz-ps-select:focus {
    border-color: #b4f046;
    box-shadow: 0 0 0 3px rgba(180, 240, 70, 0.18);
  }

  /* Section Box */
  .gfz-section-box {
    background: rgba(22, 27, 24, 0.68);
    border: 1px solid rgba(255, 255, 255, 0.08);
    border-radius: 12px;
    padding: 14px 16px;
  }

  .gfz-section-title {
    font-size: 0.76rem;
    color: #94a3b8;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.05em;
    margin-bottom: 10px;
    display: block;
  }

  /* Toggle Grid (Solo vs Team) */
  .gfz-toggle-grid {
    display: flex;
    gap: 10px;
  }

  .gfz-toggle-btn {
    flex: 1;
    padding: 11px 14px;
    border-radius: 9px;
    border: 1px solid rgba(255, 255, 255, 0.09);
    background: rgba(255, 255, 255, 0.025);
    color: #94a3b8;
    font-weight: 500;
    font-size: 0.88rem;
    cursor: pointer;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
    transition: all 0.2s cubic-bezier(0.16, 1, 0.3, 1);
  }

  .gfz-toggle-btn:hover {
    background: rgba(255, 255, 255, 0.05);
    color: #e2e8f0;
    border-color: rgba(255, 255, 255, 0.16);
  }

  .gfz-toggle-btn.active-solo {
    border-color: #b4f046;
    background: rgba(180, 240, 70, 0.14);
    color: #7dd3fc;
    font-weight: 700;
    box-shadow: 0 0 20px rgba(180, 240, 70, 0.14);
  }

  .gfz-toggle-btn.active-team {
    border-color: #7dd3fc;
    background: rgba(125, 211, 252, 0.08);
    color: #7dd3fc;
    font-weight: 700;
    box-shadow: 0 0 20px rgba(125, 211, 252, 0.08);
  }

  /* Team Box */
  .gfz-team-box {
    background: rgba(125, 211, 252, 0.08);
    border-color: rgba(125, 211, 252, 0.08);
  }

  .gfz-team-header-row {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 10px;
    margin-top: 14px;
    margin-bottom: 10px;
    flex-wrap: wrap;
  }

  .gfz-team-count-badge {
    font-size: 0.76rem;
    font-weight: 700;
    color: #7dd3fc;
    letter-spacing: 0.04em;
  }

  .gfz-btn-add-tm {
    background: rgba(125, 211, 252, 0.08);
    border: 1px solid rgba(125, 211, 252, 0.08);
    color: #7dd3fc;
    padding: 5px 12px;
    border-radius: 6px;
    font-size: 0.78rem;
    font-weight: 600;
    cursor: pointer;
    transition: all 0.2s cubic-bezier(0.16, 1, 0.3, 1);
  }

  .gfz-btn-add-tm:hover {
    background: rgba(125, 211, 252, 0.08);
    border-color: #7dd3fc;
    transform: translateY(-1px);
  }

  .gfz-teammates-list {
    display: flex;
    flex-direction: column;
    gap: 12px;
  }

  .gfz-teammate-card {
    background: rgba(18, 23, 20, 0.75);
    border: 1px solid rgba(255, 255, 255, 0.08);
    border-radius: 10px;
    padding: 12px 14px;
  }

  .gfz-tm-card-header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-bottom: 8px;
  }

  .gfz-tm-index-badge {
    font-size: 0.78rem;
    font-weight: 700;
    color: #7dd3fc;
  }

  .gfz-tm-remove-btn {
    background: transparent;
    border: none;
    color: #f87171;
    cursor: pointer;
    font-size: 0.78rem;
    font-weight: 600;
    padding: 2px 6px;
    border-radius: 4px;
    transition: all 0.15s ease;
  }

  .gfz-tm-remove-btn:hover {
    background: rgba(239, 68, 68, 0.15);
    color: #fca5a5;
  }

  /* T-Shirt Pills */
  .gfz-tshirt-pills {
    display: flex;
    gap: 6px;
    width: 100%;
  }

  .gfz-tshirt-btn {
    flex: 1;
    padding: 9px 0;
    border-radius: 7px;
    border: 1px solid rgba(255, 255, 255, 0.1);
    background: rgba(255, 255, 255, 0.03);
    color: #94a3b8;
    font-weight: 700;
    font-size: 0.82rem;
    cursor: pointer;
    transition: all 0.2s cubic-bezier(0.16, 1, 0.3, 1);
  }

  .gfz-tshirt-btn:hover {
    background: rgba(255, 255, 255, 0.07);
    border-color: rgba(255, 255, 255, 0.2);
    color: #e2e8f0;
  }

  .gfz-tshirt-btn.active {
    border-color: #b4f046;
    background: rgba(180, 240, 70, 0.16);
    color: #b4f046;
    box-shadow: 0 0 12px rgba(180, 240, 70, 0.18);
  }

  /* Custom Fields */
  .gfz-custom-fields-wrap {
    display: flex;
    flex-direction: column;
    gap: 12px;
    border-top: 1px solid rgba(255, 255, 255, 0.08);
    padding-top: 14px;
  }

  /* Action Bar */
  .gfz-action-bar {
    margin-top: 10px;
    display: flex;
    gap: 12px;
    align-items: center;
  }

  .gfz-btn-primary {
    background: linear-gradient(135deg, #b4f046 0%, #b4f046 100%);
    border: 1px solid rgba(180, 240, 70, 0.55);
    color: #0d110f;
    padding: 12px 24px;
    border-radius: 10px;
    font-size: 0.94rem;
    font-weight: 700;
    letter-spacing: 0.02em;
    cursor: pointer;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
    box-shadow: 0 10px 25px rgba(180, 240, 70, 0.25), inset 0 1px 0 rgba(255, 255, 255, 0.35);
    transition: all 0.25s cubic-bezier(0.16, 1, 0.3, 1);
  }

  .gfz-btn-primary:hover:not(:disabled) {
    transform: translateY(-2px);
    box-shadow: 0 14px 30px rgba(180, 240, 70, 0.38), inset 0 1px 0 rgba(255, 255, 255, 0.45);
    filter: brightness(1.04);
  }

  .gfz-btn-primary:disabled {
    opacity: 0.65;
    cursor: not-allowed;
    transform: none;
  }

  .gfz-submit-btn {
    flex: 1;
    height: 48px;
  }

  .gfz-btn-cancel {
    background: rgba(255, 255, 255, 0.04);
    border: 1px solid rgba(255, 255, 255, 0.12);
    color: #94a3b8;
    padding: 12px 20px;
    border-radius: 10px;
    font-size: 0.9rem;
    font-weight: 600;
    cursor: pointer;
    height: 48px;
    transition: all 0.2s cubic-bezier(0.16, 1, 0.3, 1);
  }

  .gfz-btn-cancel:hover {
    background: rgba(255, 255, 255, 0.08);
    border-color: rgba(255, 255, 255, 0.22);
    color: #f1f5f9;
  }

  .gfz-spinner {
    animation: gfzSpin 0.8s linear infinite;
  }

  /* Error Alert */
  .gfz-alert-error {
    display: flex;
    align-items: flex-start;
    gap: 10px;
    padding: 12px 16px;
    border-radius: 10px;
    background: rgba(239, 68, 68, 0.14);
    border: 1px solid rgba(239, 68, 68, 0.35);
    color: #fca5a5;
    font-size: 0.86rem;
    line-height: 1.45;
    box-shadow: 0 4px 14px rgba(239, 68, 68, 0.1);
  }

  .gfz-trust-footer {
    font-size: 0.74rem;
    color: #64748b;
    text-align: center;
    line-height: 1.4;
    user-select: none;
  }

  /* External & Closed State Boxes */
  .gfz-external-box,
  .gfz-closed-box {
    text-align: center;
    padding: 2.5rem 1.5rem;
    background: rgba(22, 27, 24, 0.68);
    border-radius: 16px;
    border: 1px solid rgba(255, 255, 255, 0.08);
  }

  .gfz-external-icon {
    width: 54px;
    height: 54px;
    border-radius: 50%;
    background: rgba(180, 240, 70, 0.1);
    border: 1px solid rgba(180, 240, 70, 0.28);
    display: flex;
    align-items: center;
    justify-content: center;
    margin: 0 auto 16px;
    font-size: 1.5rem;
  }

  .gfz-closed-icon {
    font-size: 2rem;
    margin-bottom: 12px;
  }

  .gfz-external-title,
  .gfz-closed-title {
    font-size: 1.25rem;
    color: #f8fafc;
    font-weight: 700;
    margin-bottom: 8px;
  }

  .gfz-external-desc,
  .gfz-closed-desc {
    color: #94a3b8;
    font-size: 0.88rem;
    max-width: 420px;
    margin: 0 auto 20px;
    line-height: 1.5;
  }

  /* ============================================================== */
  /* BOARDING PASS / CONFIRMATION TICKET VIEW */
  /* ============================================================== */
  .gfz-ticket-container {
    display: flex;
    flex-direction: column;
    align-items: center;
    width: 100%;
    max-width: 540px;
    margin: 0 auto;
    padding: 0.5rem 0 1rem;
    animation: gfzPassFadeIn 0.35s cubic-bezier(0.16, 1, 0.3, 1);
    box-sizing: border-box;
  }

  .gfz-ticket-header {
    text-align: center;
    margin-bottom: 1.25rem;
    display: flex;
    flex-direction: column;
    align-items: center;
    width: 100%;
  }

  .gfz-ticket-icon-outer {
    position: relative;
    display: flex;
    align-items: center;
    justify-content: center;
    width: 68px;
    height: 68px;
    margin-bottom: 12px;
  }

  .gfz-ticket-pulse-ring {
    position: absolute;
    inset: -4px;
    border-radius: 50%;
    border: 2px solid rgba(180, 240, 70, 0.4);
    animation: gfzPulseRing 2s infinite ease-out;
  }

  .gfz-ticket-success-icon {
    width: 58px;
    height: 58px;
    border-radius: 50%;
    background: #b4f046;
    display: flex;
    align-items: center;
    justify-content: center;
    color: #0d110f;
    box-shadow: 0 0 25px rgba(180, 240, 70, 0.35), inset 0 2px 4px rgba(255, 255, 255, 0.3);
  }

  .gfz-ticket-status-pill {
    display: inline-flex;
    align-items: center;
    gap: 7px;
    background: rgba(180, 240, 70, 0.12);
    border: 1px solid rgba(180, 240, 70, 0.35);
    padding: 5px 12px;
    border-radius: 999px;
    font-size: 0.72rem;
    font-weight: 700;
    color: #b4f046;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    margin-bottom: 8px;
  }

  .gfz-ticket-status-dot {
    width: 7px;
    height: 7px;
    border-radius: 50%;
    background: #b4f046;
    box-shadow: 0 0 8px #b4f046;
    animation: gfzBlinkDot 1.5s infinite;
  }

  .gfz-ticket-title {
    font-size: 1.5rem;
    font-weight: 800;
    color: #ffffff;
    margin: 0 0 6px;
    letter-spacing: -0.02em;
    line-height: 1.25;
  }

  .gfz-ticket-desc {
    color: #94a3b8;
    font-size: 0.86rem;
    max-width: 440px;
    margin: 0 auto;
    line-height: 1.45;
  }

  /* Digital Ticket Pass Card */
  .gfz-pass-card {
    position: relative;
    width: 100%;
    background: linear-gradient(145deg, rgba(22, 27, 24, 0.95) 0%, rgba(10, 16, 31, 0.98) 100%);
    border: 1px solid rgba(180, 240, 70, 0.26);
    border-radius: 18px;
    padding: 1.4rem;
    margin-bottom: 1.25rem;
    box-shadow: 0 20px 45px -10px rgba(0, 0, 0, 0.75), 0 0 35px rgba(180, 240, 70, 0.08);
    overflow: hidden;
    box-sizing: border-box;
  }

  .gfz-pass-notch {
    position: absolute;
    top: 76px;
    width: 20px;
    height: 20px;
    border-radius: 50%;
    background: #111613;
    border: 1px solid rgba(180, 240, 70, 0.28);
    z-index: 2;
  }

  .gfz-pass-notch-left {
    left: -11px;
  }

  .gfz-pass-notch-right {
    right: -11px;
  }

  .gfz-pass-header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 12px;
    flex-wrap: wrap;
  }

  .gfz-pass-header-info {
    display: flex;
    flex-direction: column;
    gap: 3px;
  }

  .gfz-pass-label {
    font-size: 0.68rem;
    color: #b4f046;
    text-transform: uppercase;
    font-weight: 700;
    letter-spacing: 0.06em;
  }

  .gfz-pass-code {
    font-size: 1.4rem;
    font-weight: 900;
    font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
    color: #f8fafc;
    letter-spacing: 0.05em;
    text-shadow: 0 0 16px rgba(180, 240, 70, 0.36);
  }

  .gfz-copy-btn {
    background: rgba(180, 240, 70, 0.08);
    border: 1px solid rgba(180, 240, 70, 0.32);
    color: #7dd3fc;
    padding: 7px 14px;
    border-radius: 8px;
    font-size: 0.8rem;
    font-weight: 700;
    cursor: pointer;
    display: inline-flex;
    align-items: center;
    gap: 6px;
    transition: all 0.2s cubic-bezier(0.16, 1, 0.3, 1);
  }

  .gfz-copy-btn:hover {
    background: rgba(180, 240, 70, 0.2);
    border-color: #b4f046;
    color: #ffffff;
    transform: translateY(-1px);
  }

  .gfz-copy-btn.copied {
    background: rgba(180, 240, 70, 0.2);
    border-color: #b4f046;
    color: #b4f046;
  }

  .gfz-pass-divider {
    border-top: 1.5px dashed rgba(255, 255, 255, 0.14);
    margin: 14px -1.4rem;
  }

  .gfz-pass-grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 10px;
  }

  .gfz-pass-item {
    background: rgba(255, 255, 255, 0.035);
    border: 1px solid rgba(255, 255, 255, 0.07);
    border-radius: 10px;
    padding: 10px 12px;
    display: flex !important;
    flex-direction: column !important;
    gap: 4px !important;
    min-width: 0;
    box-sizing: border-box;
  }

  .gfz-pass-item-label {
    color: #64748b;
    font-size: 0.68rem;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.04em;
    display: block;
  }

  .gfz-pass-item-val {
    color: #f8fafc;
    font-size: 0.88rem;
    font-weight: 600;
    word-break: break-word;
    display: block;
  }

  .gfz-val-strong {
    font-weight: 700;
    color: #ffffff;
  }

  .gfz-val-email {
    color: #94a3b8;
    font-size: 0.82rem;
  }

  .gfz-val-venue {
    color: #cbd5e1;
    font-size: 0.84rem;
  }

  .gfz-pass-full {
    grid-column: 1 / -1;
  }

  .highlight-indigo {
    color: #7dd3fc;
    font-weight: 700;
  }

  .highlight-cyan {
    color: #b4f046;
    font-weight: 600;
  }

  .highlight-amber {
    color: #e7d8a8;
    font-weight: 600;
  }

  .gfz-pass-footer {
    margin-top: 14px;
    padding-top: 11px;
    border-top: 1px solid rgba(255, 255, 255, 0.08);
    display: flex;
    justify-content: space-between;
    align-items: center;
    font-size: 0.72rem;
    color: #64748b;
    flex-wrap: wrap;
    gap: 8px;
  }

  .gfz-pass-security-seal {
    display: flex;
    align-items: center;
    gap: 5px;
    color: #94a3b8;
    font-weight: 500;
  }

  .gfz-pass-status-active {
    color: #b4f046;
    font-weight: 700;
    letter-spacing: 0.05em;
  }

  /* Post-Registration WhatsApp Community Box */
  .gfz-whatsapp-post-box {
    background: linear-gradient(135deg, rgba(37, 211, 102, 0.12) 0%, rgba(18, 140, 126, 0.2) 100%);
    border: 1px solid rgba(37, 211, 102, 0.45);
    border-radius: 16px;
    padding: 16px 18px;
    display: flex;
    align-items: center;
    gap: 16px;
    margin-bottom: 1.4rem;
    width: 100%;
    box-shadow: 0 10px 30px rgba(0, 0, 0, 0.4), 0 0 25px rgba(37, 211, 102, 0.16);
    box-sizing: border-box;
  }

  .gfz-whatsapp-badge-icon {
    width: 48px;
    height: 48px;
    border-radius: 50%;
    background: #25D366;
    display: flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
    box-shadow: 0 0 20px rgba(37, 211, 102, 0.5);
  }

  .gfz-whatsapp-post-content {
    flex: 1;
    min-width: 0;
  }

  .gfz-whatsapp-post-label {
    font-size: 0.68rem;
    font-weight: 800;
    color: #b4f046;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    display: block;
  }

  .gfz-whatsapp-post-title {
    font-size: 1.05rem;
    font-weight: 800;
    color: #f8fafc;
    margin: 2px 0 0;
  }

  .gfz-whatsapp-post-desc {
    font-size: 0.82rem;
    color: #cbd5e1;
    margin: 3px 0 0;
    line-height: 1.4;
  }

  .gfz-whatsapp-join-btn {
    background: #25D366;
    color: #ffffff;
    padding: 11px 20px;
    border-radius: 9px;
    font-size: 0.88rem;
    font-weight: 700;
    text-decoration: none;
    display: inline-flex;
    align-items: center;
    gap: 8px;
    flex-shrink: 0;
    box-shadow: 0 4px 15px rgba(37, 211, 102, 0.4);
    transition: all 0.2s cubic-bezier(0.16, 1, 0.3, 1);
  }

  .gfz-whatsapp-join-btn:hover {
    background: #22bf5b;
    transform: translateY(-2px);
    box-shadow: 0 6px 20px rgba(37, 211, 102, 0.55);
    filter: brightness(1.06);
  }

  .gfz-ticket-actions {
    display: flex;
    justify-content: center;
    width: 100%;
  }

  .gfz-pass-done-btn {
    min-width: 180px;
    padding: 12px 24px;
    font-size: 0.95rem;
    font-weight: 700;
    border-radius: 10px;
  }

  /* ============================================================== */
  /* RESPONSIVE DESIGN - MOBILE (< 640px) */
  /* ============================================================== */
  @media (max-width: 640px) {
    .gfz-grid-2 {
      grid-template-columns: 1fr !important;
      gap: 10px;
    }

    .gfz-input,
    .gfz-select,
    .gfz-textarea {
      font-size: 16px !important; /* Prevents auto-zoom on mobile Safari */
      padding: 12px 14px;
    }

    .gfz-toggle-grid {
      flex-direction: column;
      gap: 8px;
    }

    .gfz-toggle-btn {
      padding: 12px 14px;
      font-size: 0.86rem;
    }

    .gfz-section-box {
      padding: 12px;
    }

    .gfz-teammate-card {
      padding: 10px;
    }

    .gfz-tshirt-pills {
      flex-wrap: wrap;
    }

    .gfz-tshirt-btn {
      min-width: calc(20% - 6px);
      padding: 10px 0;
    }

    .gfz-action-bar {
      flex-direction: column-reverse;
      width: 100%;
      gap: 10px;
    }

    .gfz-submit-btn,
    .gfz-btn-cancel {
      width: 100%;
    }

    .gfz-pass-grid {
      grid-template-columns: 1fr;
      gap: 8px;
    }

    .gfz-pass-code {
      font-size: 1.15rem;
    }

    .gfz-pass-header {
      flex-direction: column;
      align-items: flex-start;
      gap: 8px;
    }

    .gfz-copy-btn {
      align-self: flex-start;
    }

    .gfz-ticket-container {
      padding: 1rem 0.5rem;
    }

    .gfz-whatsapp-post-box {
      flex-direction: column;
      align-items: stretch;
      text-align: center;
      gap: 12px;
      padding: 14px;
    }

    .gfz-whatsapp-badge-icon {
      margin: 0 auto;
    }

    .gfz-whatsapp-join-btn {
      width: 100%;
      justify-content: center;
    }
  }

  /* ============================================================== */
  /* RESPONSIVE DESIGN - TABLET (641px - 1024px) */
  /* ============================================================== */
  @media (min-width: 641px) and (max-width: 1024px) {
    .gfz-grid-2 {
      gap: 12px;
    }

    .gfz-input,
    .gfz-select,
    .gfz-textarea {
      font-size: 0.9rem;
    }
  }
`;
