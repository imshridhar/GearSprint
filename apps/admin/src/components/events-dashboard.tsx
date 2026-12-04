"use client";

import { useState, useEffect, useCallback, useMemo, useRef } from "react";
import dynamic from "next/dynamic";
import { signOut, useSession } from "next-auth/react";
import {
  EVENT_TYPES,
  EVENT_STATUSES,
  REGISTRATION_STATUSES,
  DEFAULT_FORM_CONFIG,
  DEFAULT_HACKATHON_PROBLEM_STATEMENTS,
} from "@gearsprint/shared/constants";

const EvaluationManagerModal = dynamic(
  () => import("./evaluation-manager-modal").then((m) => m.EvaluationManagerModal),
  { ssr: false },
);

const PUBLIC_SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000").replace(/\/$/, "");
const BRAND_NAME = process.env.NEXT_PUBLIC_BRAND_NAME || "GearSprint";


export type WinnerItem = {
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
};

export type EventItem = {
  _id: string;
  title: string;
  slug: string;
  tagline: string;
  description: string;
  eventType: string;
  hostingType: "hosted_by" | "organized_by" | "powered_by" | "collaboration" | "partner_event" | "own_host";
  partnerName?: string;
  partnerLogo?: string;
  partnerWebsite?: string;
  coverImage?: string;
  mode: "online" | "in_person" | "hybrid";
  venue: string;
  startDate: string;
  endDate: string;
  registrationDeadline?: string;
  prizePool?: string;
  maxParticipants: number;
  registrationCount: number;
  status: "draft" | "upcoming" | "live" | "completed" | "cancelled";
  isFeatured: boolean;
  isVisible?: boolean;
  featuredOrder: number;
  registrationType: "internal" | "external";
  externalRegistrationUrl?: string;
  formConfig: any;
  showProblemStatements?: boolean;
  problemStatements?: string[];
  schedule?: Array<{ time: string; title: string; speaker?: string; description?: string }>;
  prizes?: Array<{ title: string; amount: string; description?: string; icon?: string }>;
  rules?: string[];
  faqs?: Array<{ question: string; answer: string }>;
  winners?: WinnerItem[];
  createdAt: string;
};


type RegistrationItem = {
  _id: string;
  referenceId: string;
  eventId: string;
  eventSlug: string;
  eventTitle: string;
  status: string;
  fullName: string;
  usn?: string;
  email: string;
  phone?: string;
  organization?: string;
  branch?: string;
  semester?: string;
  participantType?: string;
  city?: string;
  isTeam: boolean;
  teamName?: string;
  teamSize?: number;
  teammates?: Array<{
    name: string;
    email: string;
    usn?: string;
    phone?: string;
    branch?: string;
    semester?: string;
    college?: string;
    role?: string;
    github?: string;
  }>;
  projectTitle?: string;
  githubUrl?: string;
  linkedinUrl?: string;
  portfolioUrl?: string;
  resumeUrl?: string;
  experienceLevel?: string;
  mentor?: string;
  trackPreference?: string;
  problemStatement?: string;
  projectIdea?: string;
  tshirtSize?: string;
  customAnswers?: Record<string, any>;
  checkInAt?: string;
  notes?: string;
  createdAt: string;
};

function toLocalDateTimeInputValue(dateInput?: string | Date | null): string {
  if (!dateInput) return "";
  const d = new Date(dateInput);
  if (isNaN(d.getTime())) return "";
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  const hours = String(d.getHours()).padStart(2, "0");
  const minutes = String(d.getMinutes()).padStart(2, "0");
  return `${year}-${month}-${day}T${hours}:${minutes}`;
}

const INITIAL_FORM: Omit<EventItem, "_id" | "createdAt" | "registrationCount"> = {
  title: "",
  slug: "",
  tagline: "",
  description: "",
  eventType: "hackathon",
  hostingType: "hosted_by",
  partnerName: "",
  partnerLogo: "",
  partnerWebsite: "",
  coverImage: "",
  mode: "online",
  venue: "Virtual / Discord & Google Meet",
  startDate: toLocalDateTimeInputValue(new Date(Date.now() + 7 * 86400000)),
  endDate: toLocalDateTimeInputValue(new Date(Date.now() + 9 * 86400000)),
  registrationDeadline: toLocalDateTimeInputValue(new Date(Date.now() + 6 * 86400000)),
  prizePool: "₹2,50,000 + Cloud Grants",
  maxParticipants: 150,
  status: "upcoming",
  isFeatured: false,
  isVisible: true,
  featuredOrder: 0,
  registrationType: "internal",
  externalRegistrationUrl: "",
  formConfig: JSON.parse(JSON.stringify(DEFAULT_FORM_CONFIG)),
  showProblemStatements: true,
  problemStatements: [],
  schedule: [
    { time: "Day 1 - 09:00 AM", title: "Opening Keynote & Problem Statements Release", speaker: "Events Architecture Team" },
    { time: "Day 1 - 10:30 AM", title: "Hacking Begins & Mentor Checkpoint", speaker: "Industry Mentors" },
    { time: "Day 2 - 05:00 PM", title: "Code Freeze & Pitch Presentations", speaker: "All Teams" },
    { time: "Day 2 - 07:30 PM", title: "Grand Finale & Winner Announcements", speaker: "Judging Panel" },
  ],
  prizes: [
    { title: "Grand Champion (1st Place)", amount: "₹1,25,000", description: "Cash prize + Events incubation & cloud grants" },
    { title: "1st Runner Up", amount: "₹75,000", description: "Cash prize + fast-track interview & developer swag" },
    { title: "Best Deep-Tech / Systems Project", amount: "₹50,000", description: "Special cloud & architecture sponsorship" },
  ],
  rules: [
    "All code and prototypes must be developed within the hackathon duration.",
    "Teams can consist of 1 to 4 members. Cross-college and cross-company teams are welcomed.",
    "Open-source libraries and APIs are permitted provided they are attributed.",
    "Respect the Events code of conduct and community guidelines.",
  ],
  faqs: [],
  winners: [],
};

const STATUS_FILTER_OPTIONS = [
  { value: "all", label: "All Status", shortLabel: "All Status" },
  { value: "upcoming", label: "Upcoming", shortLabel: "Upcoming" },
  { value: "live", label: "Live", shortLabel: "Live" },
  { value: "completed", label: "Completed", shortLabel: "Completed" },
  { value: "draft", label: "Draft", shortLabel: "Draft" },
];

const VISIBILITY_FILTER_OPTIONS = [
  { value: "all", label: "All Visibility", shortLabel: "All Visibility" },
  { value: "visible", label: "Visible to Users", shortLabel: "Visible" },
  { value: "hidden", label: "Hidden from Users", shortLabel: "Hidden" },
];

const HOSTING_FILTER_OPTIONS = [
  { value: "all", label: "All Hosting Models", shortLabel: "All Hosting" },
  { value: "hosted_by", label: `Hosted by ${BRAND_NAME}`, shortLabel: "Hosted" },
  { value: "organized_by", label: `Organized by ${BRAND_NAME}`, shortLabel: "Organized" },
  { value: "powered_by", label: `Powered by ${BRAND_NAME}`, shortLabel: "Powered" },
  { value: "collaboration", label: "In Collaboration", shortLabel: "Collaboration" },
  { value: "partner_event", label: "Partner / External Event", shortLabel: "Partner Event" },
];

const TYPE_FILTER_OPTIONS = [
  { value: "all", label: "All Event Types", shortLabel: "All Types" },
  { value: "hackathon", label: "Hackathon", shortLabel: "Hackathon" },
  { value: "workshop", label: "Workshop", shortLabel: "Workshop" },
  { value: "conference", label: "Conference", shortLabel: "Conference" },
  { value: "webinar", label: "Webinar", shortLabel: "Webinar" },
  { value: "coding_contest", label: "Coding Contest", shortLabel: "Coding Contest" },
  { value: "meetup", label: "Meetup", shortLabel: "Meetup" },
];

function GfzCustomSelect({
  value,
  onChange,
  options,
  align = "left",
  ariaLabel,
  placeholder,
  className,
  style,
}: {
  value: string;
  onChange: (val: string) => void;
  options: Array<{ value: string; label: string; shortLabel?: string; icon?: string }>;
  align?: "left" | "right";
  ariaLabel?: string;
  placeholder?: string;
  className?: string;
  style?: React.CSSProperties;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleOutsideClick = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setIsOpen(false);
      }
    };

    if (isOpen) {
      document.addEventListener("mousedown", handleOutsideClick);
      document.addEventListener("keydown", handleKeyDown);
    }
    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen]);

  const selectedOpt = options.find((o) => o.value === value) || (placeholder ? null : options[0]);

  return (
    <div className={`gfz-custom-select-wrap ${className || ""}`} style={style} ref={containerRef}>
      <button
        type="button"
        className={`gfz-custom-select-trigger ${isOpen ? "open" : ""}`}
        onClick={() => setIsOpen((prev) => !prev)}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        aria-label={ariaLabel}
      >
        <span className="gfz-custom-select-val">
          {selectedOpt?.icon && <span className="gfz-custom-select-icon">{selectedOpt.icon}</span>}
          {selectedOpt ? (
            <>
              <span className="gfz-custom-select-label-full">{selectedOpt.label}</span>
              <span className="gfz-custom-select-label-short">{selectedOpt.shortLabel || selectedOpt.label}</span>
            </>
          ) : (
            <span style={{ color: "#94a3b8" }}>{placeholder}</span>
          )}
 </span>
        <svg
          className={`gfz-custom-select-arrow ${isOpen ? "rotated" : ""}`}
          width="12"
          height="12"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <polyline points="6 9 12 15 18 9" />
        </svg>
      </button>

      {isOpen && (
        <div
          className={`gfz-custom-select-menu ${align === "right" ? "gfz-align-right" : "gfz-align-left"}`}
          role="listbox"
        >
          {options.map((opt) => {
            const isSelected = opt.value === value;
            return (
              <button
                key={opt.value}
                type="button"
                className={`gfz-custom-select-option ${isSelected ? "selected" : ""}`}
                onClick={() => {
                  onChange(opt.value);
                  setIsOpen(false);
                }}
                role="option"
                aria-selected={isSelected}
              >
                <div style={{ display: "flex", alignItems: "center", gap: "8px", minWidth: 0 }}>
                  {opt.icon && <span style={{ fontSize: "0.95rem" }}>{opt.icon}</span>}
                  <span className="gfz-opt-label">{opt.label}</span>
                </div>
                {isSelected && (
                  <svg
                    width="14"
                    height="14"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="#b4f046"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    style={{ flexShrink: 0 }}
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
            padding: "4px 9px",
            borderRadius: "6px",
            background: "rgba(180, 240, 70, 0.1)",
            border: "1px solid rgba(180, 240, 70, 0.32)",
            color: "#b4f046",
            fontSize: "0.74rem",
            fontWeight: 700,
            textTransform: "uppercase",
            letterSpacing: "0.04em",
            whiteSpace: "nowrap",
          }}
        >
          <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor">
            <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" />
          </svg>
          Powered by {BRAND_NAME}
 </span>
      );
    case "collaboration":
      return (
        <span
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: "5px",
            padding: "4px 9px",
            borderRadius: "6px",
            background: "rgba(231, 216, 168, 0.12)",
            border: "1px solid rgba(231, 216, 168, 0.35)",
            color: "#e7d8a8",
            fontSize: "0.74rem",
            fontWeight: 700,
            textTransform: "uppercase",
            letterSpacing: "0.04em",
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
            padding: "4px 9px",
            borderRadius: "6px",
            background: "rgba(231, 216, 168, 0.12)",
            border: "1px solid rgba(231, 216, 168, 0.35)",
            color: "#e7d8a8",
            fontSize: "0.74rem",
            fontWeight: 700,
            textTransform: "uppercase",
            letterSpacing: "0.04em",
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
            padding: "4px 9px",
            borderRadius: "6px",
            background: "rgba(180, 240, 70, 0.12)",
            border: "1px solid rgba(180, 240, 70, 0.35)",
            color: "#b4f046",
            fontSize: "0.74rem",
            fontWeight: 700,
            textTransform: "uppercase",
            letterSpacing: "0.04em",
            whiteSpace: "nowrap",
          }}
        >
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
            <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z" />
          </svg>
          Organized by {BRAND_NAME}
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
            padding: "4px 9px",
            borderRadius: "6px",
            background: "rgba(125, 211, 252, 0.12)",
            border: "1px solid rgba(125, 211, 252, 0.3)",
            color: "#7dd3fc",
            fontSize: "0.74rem",
            fontWeight: 700,
            textTransform: "uppercase",
            letterSpacing: "0.04em",
            whiteSpace: "nowrap",
          }}
        >
          <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor">
            <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
          </svg>
          Hosted by {BRAND_NAME}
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

export function EventsDashboard({ initialEvents }: { initialEvents?: EventItem[] } = {}) {
  const { data: session } = useSession();
  const [events, setEvents] = useState<EventItem[]>(initialEvents ?? []);
  const [loading, setLoading] = useState(!initialEvents);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Filters
  const [filterStatus, setFilterStatus] = useState<string>("all");
  const [filterHosting, setFilterHosting] = useState<string>("all");
  const [filterType, setFilterType] = useState<string>("all");
  const [filterVisibility, setFilterVisibility] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [togglingVisibilityId, setTogglingVisibilityId] = useState<string | null>(null);

  // Editor Modal states
  const [modalOpen, setModalOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<"general" | "dates" | "fields" | "content" | "rules" | "winners">("general");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formData, setFormData] = useState<Omit<EventItem, "_id" | "createdAt" | "registrationCount">>(INITIAL_FORM);
  const [problemStatementsInput, setProblemStatementsInput] = useState<string>("");
  const [formSubmitting, setFormSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [formSuccess, setFormSuccess] = useState<string | null>(null);
  const [showRulesBulk, setShowRulesBulk] = useState(false);
  const [rulesBulkInput, setRulesBulkInput] = useState("");

  // Winner Upload and Management states
  const [uploadingWinnerIdx, setUploadingWinnerIdx] = useState<number | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [uploadSuccessMessage, setUploadSuccessMessage] = useState<string | null>(null);
  const [manualImageInputs, setManualImageInputs] = useState<Record<number, string>>({});


  // Evaluation Manager Modal states
  const [evalModalOpen, setEvalModalOpen] = useState(false);
  const [selectedEvalEvent, setSelectedEvalEvent] = useState<EventItem | null>(null);

  const handleOpenEvaluation = (event: EventItem) => {
    setSelectedEvalEvent(event);
    setEvalModalOpen(true);
  };

  // Registrations Manager Modal states
  const [regModalOpen, setRegModalOpen] = useState(false);
  const [selectedEvent, setSelectedEvent] = useState<EventItem | null>(null);
  const [registrations, setRegistrations] = useState<RegistrationItem[]>([]);
  const [regLoading, setRegLoading] = useState(false);
  const [regSearch, setRegSearch] = useState("");
  const [regStatusFilter, setRegStatusFilter] = useState("all");
  const [viewDetailReg, setViewDetailReg] = useState<RegistrationItem | null>(null);
  const [regViewMode, setRegViewMode] = useState<"table" | "cards">("cards");

  // Edit Registration Modal states
  const [editRegModalOpen, setEditRegModalOpen] = useState(false);
  const [editRegActiveTab, setEditRegActiveTab] = useState<"participant" | "team" | "project" | "status">("participant");
  const [editingReg, setEditingReg] = useState<RegistrationItem | null>(null);
  const [editRegForm, setEditRegForm] = useState<{
    fullName: string;
    email: string;
    phone: string;
    usn: string;
    organization: string;
    branch: string;
    semester: string;
    participantType: string;
    city: string;
    mentor: string;
    experienceLevel: string;
    tshirtSize: string;
    isTeam: boolean;
    teamName: string;
    teammates: Array<{
      name: string;
      email: string;
      usn?: string;
      phone?: string;
      branch?: string;
      semester?: string;
      college?: string;
      role?: string;
      github?: string;
    }>;
    projectTitle: string;
    projectIdea: string;
    trackPreference: string;
    problemStatement: string;
    githubUrl: string;
    linkedinUrl: string;
    portfolioUrl: string;
    resumeUrl: string;
    status: string;
    notes: string;
  }>({
    fullName: "",
    email: "",
    phone: "",
    usn: "",
    organization: "",
    branch: "",
    semester: "",
    participantType: "",
    city: "",
    mentor: "",
    experienceLevel: "",
    tshirtSize: "",
    isTeam: false,
    teamName: "",
    teammates: [],
    projectTitle: "",
    projectIdea: "",
    trackPreference: "",
    problemStatement: "",
    githubUrl: "",
    linkedinUrl: "",
    portfolioUrl: "",
    resumeUrl: "",
    status: "confirmed",
    notes: "",
  });
  const [regSaving, setRegSaving] = useState(false);
  const [regSaveError, setRegSaveError] = useState<string | null>(null);
  const [regDeleteLoadingId, setRegDeleteLoadingId] = useState<string | null>(null);

  // Modern Confirmation Modal State
  type ConfirmDialogState = {
    isOpen: boolean;
    title: string;
    subtitle?: string;
    badge?: string;
    badgeVariant?: "danger" | "warning" | "info" | "success";
    details?: Array<{ label: string; value: string }>;
    warningText?: string;
    confirmText?: string;
    cancelText?: string;
    confirmVariant?: "danger" | "warning" | "primary";
    onConfirm: () => Promise<void> | void;
    isLoading?: boolean;
    error?: string | null;
  };

  const [confirmDialog, setConfirmDialog] = useState<ConfirmDialogState>({
    isOpen: false,
    title: "",
    onConfirm: () => {},
  });

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && confirmDialog.isOpen && !confirmDialog.isLoading) {
        setConfirmDialog((prev) => ({ ...prev, isOpen: false, error: null }));
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [confirmDialog.isOpen, confirmDialog.isLoading]);

  const isSuper = (session?.user as any)?.role === "superadmin";
  const isReadOnly = !isSuper && (session?.user as any)?.permission === "read";

  const fetchEvents = useCallback(async () => {
    try {
      setLoading(true);
      setLoadError(null);
      const res = await fetch("/api/events");
      if (res.ok) {
        const data = await res.json();
        setEvents(data.events || []);
      } else {
        setLoadError("Could not load events. Please refresh.");
      }
    } catch (e) {
      console.error("Failed to fetch events:", e);
      setLoadError("Could not load events. Please refresh.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!initialEvents) {
      fetchEvents();
    }
  }, [initialEvents, fetchEvents]);

  // Load registrations when modal opens
  const fetchRegistrations = useCallback(async (eventId: string) => {
    try {
      setRegLoading(true);
      const res = await fetch(`/api/events/${eventId}/registrations`);
      if (res.ok) {
        const data = await res.json();
        setRegistrations(data.registrations || []);
      }
    } catch (e) {
      console.error("Failed to fetch registrations:", e);
    } finally {
      setRegLoading(false);
    }
  }, []);

  const openRegistrationsModal = (event: EventItem) => {
    setSelectedEvent(event);
    setRegistrations([]);
    setRegSearch("");
    setRegStatusFilter("all");
    setViewDetailReg(null);
    setRegModalOpen(true);
    fetchRegistrations(event._id);
  };

  const handleOpenCreate = () => {
    setEditingId(null);
    setFormData(JSON.parse(JSON.stringify(INITIAL_FORM)));
    setProblemStatementsInput("");
    setActiveTab("general");
    setFormError(null);
    setFormSuccess(null);
    setUploadError(null);
    setUploadSuccessMessage(null);
    setManualImageInputs({});
    setModalOpen(true);
  };

  const handleOpenEdit = (event: EventItem) => {
    setEditingId(event._id);
    const existingConfig = {
      ...DEFAULT_FORM_CONFIG,
      ...(event.formConfig || {}),
      whatsappGroup: {
        ...DEFAULT_FORM_CONFIG.whatsappGroup,
        ...(event.formConfig?.whatsappGroup || {}),
      },
    };
    setFormData({
      title: event.title,
      slug: event.slug,
      tagline: event.tagline || "",
      description: event.description,
      eventType: event.eventType,
      hostingType: (event.hostingType === "own_host" ? "hosted_by" : event.hostingType) as any,
      partnerName: event.partnerName || "",
      partnerLogo: event.partnerLogo || "",
      partnerWebsite: event.partnerWebsite || "",
      coverImage: event.coverImage || "",
      mode: event.mode,
      venue: event.venue,
      startDate: toLocalDateTimeInputValue(event.startDate),
      endDate: toLocalDateTimeInputValue(event.endDate),
      registrationDeadline: toLocalDateTimeInputValue(event.registrationDeadline),
      prizePool: event.prizePool || "",
      maxParticipants: event.maxParticipants || 0,
      status: event.status,
      isFeatured: Boolean(event.isFeatured),
      isVisible: event.isVisible !== false,
      featuredOrder: event.featuredOrder || 0,
      registrationType: event.registrationType || "internal",
      externalRegistrationUrl: event.externalRegistrationUrl || "",
      formConfig: existingConfig,
      showProblemStatements: event.showProblemStatements !== false,
      problemStatements: (Array.isArray(event.problemStatements) && event.problemStatements.length > 0)
        ? event.problemStatements
        : (Array.isArray(existingConfig.problemStatement?.options) ? existingConfig.problemStatement.options : []),
      schedule: event.schedule || [],
      prizes: event.prizes || [],
      rules: event.rules || [],
      faqs: event.faqs || [],
      winners: Array.isArray(event.winners) ? JSON.parse(JSON.stringify(event.winners)) : [],
    });
    const initialPs = (Array.isArray(event.problemStatements) && event.problemStatements.length > 0)
      ? event.problemStatements
      : (Array.isArray(existingConfig.problemStatement?.options) ? existingConfig.problemStatement.options : []);
    setProblemStatementsInput(initialPs.join("\n"));
    setActiveTab("general");
    setFormError(null);
    setFormSuccess(null);
    setUploadError(null);
    setUploadSuccessMessage(null);
    setManualImageInputs({});
    setModalOpen(true);
  };

  const handleOpenFields = (event: EventItem) => {
    handleOpenEdit(event);
    setActiveTab("fields");
  };

  const handleOpenRules = (event: EventItem) => {
    handleOpenEdit(event);
    setActiveTab("rules");
  };

  const handleOpenWinners = (event: EventItem) => {
    handleOpenEdit(event);
    setActiveTab("winners");
  };

  // Winner Images Upload to Cloudflare R2 Handler (Single or Multiple)
  const handleUploadWinnerImages = async (winnerIdx: number, fileList: FileList | File[]) => {
    if (!fileList || fileList.length === 0) return;
    try {
      setUploadingWinnerIdx(winnerIdx);
      setUploadError(null);
      setUploadSuccessMessage(null);

      const fd = new FormData();
      for (let i = 0; i < fileList.length; i++) {
        fd.append("files", fileList[i]);
      }

      const res = await fetch("/api/upload", {
        method: "POST",
        body: fd,
      });

      const data = await res.json();
      if (!res.ok) {
        setUploadError(data.error || "Failed to upload images.");
        return;
      }

      const uploadedUrls: string[] = data.urls || (data.url ? [data.url] : []);
      if (uploadedUrls.length > 0) {
        setFormData((prev) => {
          const nextWinners = [...(prev.winners || [])];
          if (nextWinners[winnerIdx]) {
            const existingImages = nextWinners[winnerIdx].images || [];
            nextWinners[winnerIdx] = {
              ...nextWinners[winnerIdx],
              images: [...existingImages, ...uploadedUrls],
            };
          }
          return { ...prev, winners: nextWinners };
        });

        const targetStorage = data.storage === "r2" ? "Cloudflare R2" : "Storage";
        setUploadSuccessMessage(
          `Successfully uploaded ${uploadedUrls.length} photo${uploadedUrls.length > 1 ? "s" : ""} to ${targetStorage}!`
        );
        setTimeout(() => setUploadSuccessMessage(null), 5000);
      }
    } catch (err: any) {
      console.error("Upload error:", err);
      setUploadError("Network error while uploading images.");
    } finally {
      setUploadingWinnerIdx(null);
    }
  };

  const handleRemoveWinnerImage = (winnerIdx: number, imgIdx: number) => {
    setFormData((prev) => {
      const nextWinners = [...(prev.winners || [])];
      if (nextWinners[winnerIdx]) {
        const nextImgs = (nextWinners[winnerIdx].images || []).filter((_, i) => i !== imgIdx);
        nextWinners[winnerIdx] = { ...nextWinners[winnerIdx], images: nextImgs };
      }
      return { ...prev, winners: nextWinners };
    });
  };

  const handleAddManualImage = (winnerIdx: number) => {
    const url = (manualImageInputs[winnerIdx] || "").trim();
    if (!url) return;
    setFormData((prev) => {
      const nextWinners = [...(prev.winners || [])];
      if (nextWinners[winnerIdx]) {
        const existingImages = nextWinners[winnerIdx].images || [];
        nextWinners[winnerIdx] = {
          ...nextWinners[winnerIdx],
          images: [...existingImages, url],
        };
      }
      return { ...prev, winners: nextWinners };
    });
    setManualImageInputs((prev) => ({ ...prev, [winnerIdx]: "" }));
  };

  const handleAddTop3WinnersPreset = () => {
    setFormData((prev) => ({
      ...prev,
      winners: [
        {
          rank: "1st Place (Grand Champion)",
          teamName: "Team Nexus",
          badge: "Grand Champion",
          prizeWon: "₹1,25,000 + Incubation & Cloud Grants",
          projectTitle: "Autonomous AI Workflow Engine",
          projectDescription: "Zero-latency real-time multi-agent orchestration platform with distributed event streaming.",
          members: "Alex Carter (Lead - USN 1RV22CS001), Priya Sharma, Michael Chen",
          images: [],
          demoUrl: "https://demo.example.com",
          githubUrl: "https://github.com/events",
        },
        {
          rank: "2nd Place (1st Runner Up)",
          teamName: "Team ByteCraft",
          badge: "1st Runner Up",
          prizeWon: "₹75,000 + Developer Swag",
          projectTitle: "PulseGuard AI",
          projectDescription: "Real-time cloud anomaly detection and automated incident remediation.",
          members: "Devansh Mehta (Lead), Anya Ray",
          images: [],
          demoUrl: "",
          githubUrl: "https://github.com/events",
        },
        {
          rank: "3rd Place (2nd Runner Up)",
          teamName: "Team CloudPulse",
          badge: "2nd Runner Up",
          prizeWon: "₹50,000 Cash Prize",
          projectTitle: "SolFlow: Intelligent Grid Analytics",
          projectDescription: "Real-time energy demand forecasting and cloud load-balancing platform.",
          members: "Rohan V, Sneha K",
          images: [],
          demoUrl: "",
          githubUrl: "",
        },
      ],
    }));
  };



  const handleSaveEvent = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (isReadOnly) return;

    // Explicit tab-aware JS validation instead of blocking HTML5 tooltip!
    if (!formData.title.trim()) {
      setActiveTab("general");
      setFormError("Please enter an Event Title in Tab 1 (General Details).");
      return;
    }
    if (!formData.description.trim()) {
      setActiveTab("general");
      setFormError("Please enter the Event Description in Tab 1 (General Details).");
      return;
    }
    if (!formData.startDate) {
      setActiveTab("dates");
      setFormError("Please set the Event Start Date & Time in Tab 2 (Dates & Logistics).");
      return;
    }
    if (!formData.endDate) {
      setActiveTab("dates");
      setFormError("Please set the Event End Date & Time in Tab 2 (Dates & Logistics).");
      return;
    }
    if (!formData.venue.trim()) {
      setActiveTab("dates");
      setFormError("Please enter the Venue / Virtual Link in Tab 2 (Dates & Logistics).");
      return;
    }

    try {
      setFormSubmitting(true);
      setFormError(null);


      // Parse problem statements into array (split ONLY by newline, never by commas)
      const parsedProblemStatements = problemStatementsInput
        .split(/\r?\n/)
        .map((p) => p.trim())
        .filter(Boolean);

      const payload = {
        ...formData,
        startDate: formData.startDate ? new Date(formData.startDate).toISOString() : formData.startDate,
        endDate: formData.endDate ? new Date(formData.endDate).toISOString() : formData.endDate,
        registrationDeadline: formData.registrationDeadline
          ? new Date(formData.registrationDeadline).toISOString()
          : undefined,
        showProblemStatements: formData.showProblemStatements !== false,
        isVisible: formData.isVisible !== false,
        problemStatements: parsedProblemStatements,
        formConfig: {
          ...formData.formConfig,
          trackPreference: {
            enabled: false,
            required: false,
            options: [],
          },
          problemStatement: {
            ...(formData.formConfig?.problemStatement || {
              enabled: false,
              required: false,
              label: "Declared Problem Statement / Challenge",
              placeholder: "Select or declare your problem statement...",
            }),
            options: parsedProblemStatements,
          },
        },
      };

      const url = editingId ? `/api/events/${editingId}` : "/api/events";
      const method = editingId ? "PATCH" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (!res.ok) {
        let errMessage = data.error || "Failed to save event.";
        if (data.details && typeof data.details === "object") {
          const detailMsgs = Object.entries(data.details)
            .map(([field, errs]) => `${field}: ${Array.isArray(errs) ? errs.join(", ") : errs}`)
            .join(" | ");
          if (detailMsgs) errMessage += ` - ${detailMsgs}`;
        }
        setFormError(errMessage);
        return;
      }

      setFormSuccess(editingId ? "Event updated successfully!" : "Event created successfully!");
      await fetchEvents();
      setTimeout(() => {
        setModalOpen(false);
      }, 600);
    } catch (err: any) {
      console.error("Save error:", err);
      setFormError("An unexpected error occurred while saving.");
    } finally {
      setFormSubmitting(false);
    }
  };

  const handleToggleVisibility = async (event: EventItem) => {
    if (isReadOnly || togglingVisibilityId) return;
    const nextVisible = event.isVisible === false;
    try {
      setTogglingVisibilityId(event._id);
      setLoadError(null);
      const res = await fetch(`/api/events/${event._id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isVisible: nextVisible }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || "Failed to update event visibility.");
      }
      const resolvedVisible =
        typeof data?.event?.isVisible === "boolean"
          ? data.event.isVisible
          : nextVisible;
      setEvents((prev) =>
        prev.map((e) => (e._id === event._id ? { ...e, isVisible: resolvedVisible } : e)),
      );
    } catch (err: any) {
      console.error("Toggle visibility error:", err);
      setLoadError(err.message || "Failed to update event visibility.");
    } finally {
      setTogglingVisibilityId(null);
    }
  };

  const promptDeleteEvent = (event: EventItem) => {
    if (isReadOnly) return;
    setConfirmDialog({
      isOpen: true,
      title: "Permanently Delete Event?",
      subtitle: `Are you sure you want to delete "${event.title}"?`,
      badge: event.eventType ? event.eventType.toUpperCase() : "EVENT",
      badgeVariant: "danger",
      details: [
        { label: "Event Title", value: event.title },
        { label: "Event Type", value: event.eventType || "General" },
        { label: "Registrations", value: `${event.registrationCount || 0} registered innovators` },
        {
          label: "Start Date",
          value: new Date(event.startDate).toLocaleDateString("en-IN", {
            day: "numeric",
            month: "short",
            year: "numeric",
          }),
        },
      ],
      warningText:
        "Critical: This will permanently remove the event, all configured custom forms, schedules, prize lists, and ALL associated attendee registrations. This operation cannot be reversed.",
      confirmText: "Delete Event Permanently",
      cancelText: "Cancel",
      confirmVariant: "danger",
      isLoading: false,
      error: null,
      onConfirm: async () => {
        try {
          setConfirmDialog((prev) => ({ ...prev, isLoading: true, error: null }));
          const res = await fetch(`/api/events/${event._id}`, { method: "DELETE" });
          if (!res.ok) {
            const data = await res.json().catch(() => ({}));
            throw new Error(data.error || "Failed to delete event.");
          }
          await fetchEvents();
          setConfirmDialog((prev) => ({ ...prev, isOpen: false, isLoading: false }));
        } catch (e: any) {
          console.error("Delete error:", e);
          setConfirmDialog((prev) => ({
            ...prev,
            isLoading: false,
            error: e.message || "Error deleting event. Please try again.",
          }));
        }
      },
    });
  };

  const handleDeleteEvent = (event: EventItem) => {
    promptDeleteEvent(event);
  };

  const handleUpdateRegStatus = async (regId: string, newStatus: string) => {
    if (isReadOnly || !selectedEvent) return;
    try {
      const res = await fetch(`/api/events/${selectedEvent._id}/registrations/${regId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: newStatus }),
      });
      if (res.ok) {
        setRegistrations((prev) =>
          prev.map((r) => (r._id === regId ? { ...r, status: newStatus } : r)),
        );
        if (viewDetailReg && viewDetailReg._id === regId) {
          setViewDetailReg((prev) => (prev ? { ...prev, status: newStatus } : null));
        }
      }
    } catch (e) {
      console.error("Failed to update status:", e);
    }
  };

  const handleOpenEditRegistration = (reg: RegistrationItem) => {
    setEditingReg(reg);
    setEditRegForm({
      fullName: reg.fullName || "",
      email: reg.email || "",
      phone: reg.phone || "",
      usn: reg.usn || "",
      organization: reg.organization || "",
      branch: reg.branch || "",
      semester: reg.semester || "",
      participantType: reg.participantType || "",
      city: reg.city || "",
      mentor: reg.mentor || "",
      experienceLevel: reg.experienceLevel || "",
      tshirtSize: reg.tshirtSize || "",
      isTeam: Boolean(reg.isTeam),
      teamName: reg.teamName || "",
      teammates: Array.isArray(reg.teammates) ? JSON.parse(JSON.stringify(reg.teammates)) : [],
      projectTitle: reg.projectTitle || "",
      projectIdea: reg.projectIdea || "",
      trackPreference: reg.trackPreference || "",
      problemStatement: reg.problemStatement || "",
      githubUrl: reg.githubUrl || "",
      linkedinUrl: reg.linkedinUrl || "",
      portfolioUrl: reg.portfolioUrl || "",
      resumeUrl: reg.resumeUrl || "",
      status: reg.status || "confirmed",
      notes: reg.notes || "",
    });
    setEditRegActiveTab("participant");
    setRegSaveError(null);
    setEditRegModalOpen(true);
  };

  const handleAddTeammate = () => {
    setEditRegForm((prev) => ({
      ...prev,
      teammates: [
        ...prev.teammates,
        {
          name: "",
          email: "",
          usn: "",
          phone: "",
          branch: "",
          semester: "",
          college: "",
          role: "",
          github: "",
        },
      ],
    }));
  };

  const handleRemoveTeammate = (index: number) => {
    setEditRegForm((prev) => ({
      ...prev,
      teammates: prev.teammates.filter((_, i) => i !== index),
    }));
  };

  const handleUpdateTeammate = (index: number, field: string, val: string) => {
    setEditRegForm((prev) => {
      const next = [...prev.teammates];
      next[index] = { ...next[index], [field]: val };
      return { ...prev, teammates: next };
    });
  };

  const handleSaveEditRegistration = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedEvent || !editingReg) return;
    if (!editRegForm.fullName.trim()) {
      setRegSaveError("Participant full name is required.");
      return;
    }

    if (editRegForm.isTeam) {
      for (let i = 0; i < editRegForm.teammates.length; i++) {
        if (!editRegForm.teammates[i].name.trim()) {
          setRegSaveError(`Teammate #${i + 1} name is required.`);
          return;
        }
      }
    }

    setRegSaving(true);
    setRegSaveError(null);
    try {
      const payload = {
        fullName: editRegForm.fullName.trim(),
        email: editRegForm.email.trim(),
        phone: editRegForm.phone.trim(),
        usn: editRegForm.usn.trim(),
        organization: editRegForm.organization.trim(),
        branch: editRegForm.branch.trim(),
        semester: editRegForm.semester.trim(),
        participantType: editRegForm.participantType.trim(),
        city: editRegForm.city.trim(),
        mentor: editRegForm.mentor.trim(),
        experienceLevel: editRegForm.experienceLevel,
        tshirtSize: editRegForm.tshirtSize,
        isTeam: editRegForm.isTeam,
        teamName: editRegForm.isTeam ? editRegForm.teamName.trim() : "",
        teamSize: editRegForm.isTeam ? editRegForm.teammates.length + 1 : 1,
        teammates: editRegForm.isTeam
          ? editRegForm.teammates.map((tm) => ({
              name: tm.name.trim(),
              email: tm.email.trim(),
              usn: tm.usn?.trim() || "",
              phone: tm.phone?.trim() || "",
              branch: tm.branch?.trim() || "",
              semester: tm.semester?.trim() || "",
              college: tm.college?.trim() || "",
              role: tm.role?.trim() || "",
              github: tm.github?.trim() || "",
            }))
          : [],
        projectTitle: editRegForm.projectTitle.trim(),
        projectIdea: editRegForm.projectIdea.trim(),
        trackPreference: editRegForm.trackPreference.trim(),
        problemStatement: editRegForm.problemStatement.trim(),
        githubUrl: editRegForm.githubUrl.trim(),
        linkedinUrl: editRegForm.linkedinUrl.trim(),
        portfolioUrl: editRegForm.portfolioUrl.trim(),
        resumeUrl: editRegForm.resumeUrl.trim(),
        status: editRegForm.status,
        notes: editRegForm.notes.trim(),
      };

      const res = await fetch(`/api/events/${selectedEvent._id}/registrations/${editingReg._id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to update registration");
      }

      const updated: RegistrationItem = data.registration || { ...editingReg, ...payload };

      setRegistrations((prev) =>
        prev.map((r) => (r._id === editingReg._id ? updated : r))
      );

      if (viewDetailReg && viewDetailReg._id === editingReg._id) {
        setViewDetailReg(updated);
      }

      setEditRegModalOpen(false);
      setEditingReg(null);
    } catch (err: any) {
      console.error("Save registration error:", err);
      setRegSaveError(err.message || "Failed to update registration");
    } finally {
      setRegSaving(false);
    }
  };

  const promptDeleteRegistration = (reg: RegistrationItem) => {
    if (isReadOnly || !selectedEvent) return;
    setConfirmDialog({
      isOpen: true,
      title: "Permanently Delete Registration?",
      subtitle: `Remove participant registration for "${reg.fullName}"`,
      badge: reg.referenceId,
      badgeVariant: "danger",
      details: [
        { label: "Participant", value: reg.fullName },
        { label: "Email", value: reg.email || "—" },
        ...(reg.phone ? [{ label: "Phone", value: reg.phone }] : []),
        ...(reg.isTeam && reg.teamName ? [{ label: "Team", value: reg.teamName }] : []),
        ...(reg.usn ? [{ label: "USN / ID", value: reg.usn }] : []),
        { label: "Event", value: selectedEvent.title },
      ],
      warningText:
        "This will permanently remove their registration, ticket pass reference, and all submitted details. The event registration counter will be updated. This action cannot be undone.",
      confirmText: "Delete Registration",
      cancelText: "Keep Registration",
      confirmVariant: "danger",
      isLoading: false,
      error: null,
      onConfirm: async () => {
        try {
          setConfirmDialog((prev) => ({ ...prev, isLoading: true, error: null }));
          setRegDeleteLoadingId(reg._id);
          const res = await fetch(`/api/events/${selectedEvent._id}/registrations/${reg._id}`, {
            method: "DELETE",
          });

          if (!res.ok) {
            const data = await res.json().catch(() => ({}));
            throw new Error(data.error || "Failed to delete registration");
          }

          setRegistrations((prev) => prev.filter((r) => r._id !== reg._id));

          if (viewDetailReg && viewDetailReg._id === reg._id) {
            setViewDetailReg(null);
          }

          if (editingReg && editingReg._id === reg._id) {
            setEditRegModalOpen(false);
            setEditingReg(null);
          }

          setSelectedEvent((prev) =>
            prev ? { ...prev, registrationCount: Math.max(0, (prev.registrationCount || 1) - 1) } : null
          );
          setEvents((prev) =>
            prev.map((ev) =>
              ev._id === selectedEvent._id
                ? { ...ev, registrationCount: Math.max(0, (ev.registrationCount || 1) - 1) }
                : ev
            )
          );

          setConfirmDialog((prev) => ({ ...prev, isOpen: false, isLoading: false }));
        } catch (err: any) {
          console.error("Delete registration error:", err);
          setConfirmDialog((prev) => ({
            ...prev,
            isLoading: false,
            error: err.message || "Failed to delete registration. Please try again.",
          }));
        } finally {
          setRegDeleteLoadingId(null);
        }
      },
    });
  };

  const handleDeleteRegistration = (reg: RegistrationItem) => {
    promptDeleteRegistration(reg);
  };

  // Stats
  const totalEvents = events.length;
  const activeEvents = events.filter((e) => e.status === "upcoming" || e.status === "live").length;
  const hiddenEventsCount = events.filter((e) => e.isVisible === false).length;
  const totalRegistrations = events.reduce((acc, e) => acc + (e.registrationCount || 0), 0);
  const hackathonsCount = events.filter((e) => e.eventType === "hackathon").length;

  const modalTabOptions = useMemo(
    () => [
      { value: "general", label: "1. General Details", shortLabel: "1. General" },
      { value: "dates", label: "2. Dates & Logistics", shortLabel: "2. Dates" },
      { value: "fields", label: "3. Form Fields (Dynamic)", shortLabel: "3. Form Fields" },
      { value: "content", label: "4. Schedule & Prizes", shortLabel: "4. Schedule" },
      {
        value: "rules",
        label: `5. Rules & Guidelines (${(formData.rules || []).length})`,
        shortLabel: `5. Rules (${(formData.rules || []).length})`,
      },
      {
        value: "winners",
        label: `6. Winners & Gallery (${(formData.winners || []).length})`,
        shortLabel: `6. Winners (${(formData.winners || []).length})`,
      },
    ],
    [formData.rules, formData.winners],
  );

  // Filtered Events
  const filteredEvents = useMemo(() => {
    return events.filter((event) => {
      if (filterStatus !== "all" && event.status !== filterStatus) return false;
      if (filterHosting !== "all") {
        if (filterHosting === "hosted_by") {
          if (event.hostingType !== "hosted_by" && (event.hostingType as any) !== "own_host") return false;
        } else if (event.hostingType !== filterHosting) {
          return false;
        }
      }
      if (filterType !== "all" && event.eventType !== filterType) return false;
      if (filterVisibility === "visible" && event.isVisible === false) return false;
      if (filterVisibility === "hidden" && event.isVisible !== false) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchTitle = event.title.toLowerCase().includes(q);
        const matchTag = (event.tagline || "").toLowerCase().includes(q);
        const matchVenue = (event.venue || "").toLowerCase().includes(q);
        const matchPartner = (event.partnerName || "").toLowerCase().includes(q);
        if (!matchTitle && !matchTag && !matchVenue && !matchPartner) return false;
      }
      return true;
    });
  }, [events, filterStatus, filterHosting, filterType, filterVisibility, searchQuery]);

  // Filtered Registrations in modal
  const filteredRegistrations = useMemo(() => {
    return registrations.filter((reg) => {
      if (regStatusFilter !== "all" && reg.status !== regStatusFilter) return false;
      if (regSearch.trim()) {
        const q = regSearch.toLowerCase();
        const matchName = reg.fullName.toLowerCase().includes(q);
        const matchEmail = (reg.email || "").toLowerCase().includes(q);
        const matchTeam = (reg.teamName || "").toLowerCase().includes(q);
        const matchOrg = (reg.organization || "").toLowerCase().includes(q);
        const matchRef = reg.referenceId.toLowerCase().includes(q);
        if (!matchName && !matchEmail && !matchTeam && !matchOrg && !matchRef) return false;
      }
      return true;
    });
  }, [registrations, regStatusFilter, regSearch]);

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
          <a href="/events" className="admin-nav-tab active">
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
        {isReadOnly && (
          <div style={{ padding: "10px 16px", borderRadius: "10px", background: "rgba(231, 216, 168, 0.08)", border: "1px solid rgba(231, 216, 168, 0.28)", color: "#e7d8a8", fontSize: "0.82rem", marginBottom: "1.25rem", display: "flex", alignItems: "center", gap: "10px" }}>
            <span><strong>Read-Only Mode:</strong> You have view permissions. Creating, modifying, or deleting events requires Write permission.</span>
          </div>
        )}

        {/* Page Header */}
        <div className="page-header" style={{ marginBottom: "1.5rem" }}>
          <div className="page-header-info">
            <div className="page-badge" style={{ background: "rgba(180, 240, 70, 0.1)", color: "#b4f046", border: "1px solid rgba(180, 240, 70, 0.26)" }}>
              HACKATHONS &amp; TECH EVENTS
            </div>
            <h1 className="page-title">Events &amp; Dynamic Registration Hub</h1>
          </div>
          <div className="page-header-actions">
            {!isReadOnly && (
              <button
                type="button"
                onClick={handleOpenCreate}
                className="btn btn-primary"
                style={{ display: "flex", alignItems: "center", gap: "8px" }}
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                  <line x1="12" y1="5" x2="12" y2="19" />
                  <line x1="5" y1="12" x2="19" y2="12" />
                </svg>
                <span>New Event / Hackathon</span>
              </button>
            )}
          </div>
        </div>

        {/* Executive Stats Cards */}
        <section className="stats-row" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))", gap: "1rem", marginBottom: "1.5rem" }}>
          <div className="stat-card">
            <div className="stat-head">
              <span className="stat-label">Total Events</span>
              <div className="stat-icon-wrap" style={{ "--stat-bg": "rgba(180, 240, 70, 0.1)", "--stat-color": "#b4f046" } as React.CSSProperties}>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
                  <line x1="16" y1="2" x2="16" y2="6" />
                  <line x1="8" y1="2" x2="8" y2="6" />
                  <line x1="3" y1="10" x2="21" y2="10" />
                </svg>
              </div>
            </div>
            <div className="stat-value">{totalEvents}</div>
            <div className="stat-footnote">
              Across all hosting tiers{hiddenEventsCount > 0 ? ` · ${hiddenEventsCount} hidden` : ""}
            </div>
          </div>

          <div className="stat-card">
            <div className="stat-head">
              <span className="stat-label">Upcoming &amp; Live</span>
              <div className="stat-icon-wrap" style={{ "--stat-bg": "rgba(180, 240, 70, 0.12)", "--stat-color": "#b4f046" } as React.CSSProperties}>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" />
                </svg>
              </div>
            </div>
            <div className="stat-value">{activeEvents}</div>
            <div className="stat-footnote">Open for registration / ongoing</div>
          </div>

          <div className="stat-card">
            <div className="stat-head">
              <span className="stat-label">Total Registrations</span>
              <div className="stat-icon-wrap" style={{ "--stat-bg": "rgba(231, 216, 168, 0.12)", "--stat-color": "#e7d8a8" } as React.CSSProperties}>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
                  <circle cx="9" cy="7" r="4" />
                </svg>
              </div>
            </div>
            <div className="stat-value">{totalRegistrations}</div>
            <div className="stat-footnote">Innovators &amp; teams enrolled</div>
          </div>

          <div className="stat-card">
            <div className="stat-head">
              <span className="stat-label">Hackathons</span>
              <div className="stat-icon-wrap" style={{ "--stat-bg": "rgba(231, 216, 168, 0.12)", "--stat-color": "#e7d8a8" } as React.CSSProperties}>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6" />
                  <path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18" />
                  <path d="M4 22h16" />
                  <path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22" />
                  <path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22" />
                  <path d="M18 2H6v7a6 6 0 0 0 12 0V2Z" />
                </svg>
              </div>
            </div>
            <div className="stat-value">{hackathonsCount}</div>
            <div className="stat-footnote">Competitive build sprints</div>
          </div>
        </section>

        {/* Toolbar & Filters (Fully Responsive) */}
        <div className="gfz-filter-toolbar">
          <div className="gfz-filter-left">
            <div className="gfz-filter-selects">
              <GfzCustomSelect
                value={filterStatus}
                onChange={setFilterStatus}
                options={STATUS_FILTER_OPTIONS}
                align="left"
                ariaLabel="Filter by event status"
              />

              <GfzCustomSelect
                value={filterHosting}
                onChange={setFilterHosting}
                options={HOSTING_FILTER_OPTIONS}
                align="left"
                ariaLabel="Filter by hosting model"
              />

              <GfzCustomSelect
                value={filterType}
                onChange={setFilterType}
                options={TYPE_FILTER_OPTIONS}
                align="right"
                ariaLabel="Filter by event type"
              />

              <GfzCustomSelect
                value={filterVisibility}
                onChange={setFilterVisibility}
                options={VISIBILITY_FILTER_OPTIONS}
                align="right"
                ariaLabel="Filter by user page visibility"
              />
            </div>
          </div>

          <div className="gfz-search-wrap">
            <input
              type="text"
              placeholder="Search title, venue, partner..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="gfz-search-input"
            />
          </div>
        </div>

        {/* Loading / Error / Empty States */}
        {loading && (
          <div style={{ textAlign: "center", padding: "3rem", color: "#94a3b8" }}>
            <div style={{ width: "32px", height: "32px", border: "3px solid rgba(180,240,70,0.2)", borderTopColor: "#b4f046", borderRadius: "50%", animation: "spin 1s linear infinite", margin: "0 auto 12px" }} />
            Loading events and hackathons...
          </div>
        )}

        {loadError && (
          <div style={{ padding: "16px", borderRadius: "10px", background: "rgba(239,68,68,0.1)", border: "1px solid rgba(239,68,68,0.3)", color: "#fca5a5", marginBottom: "1rem" }}>
            {loadError}
          </div>
        )}

        {!loading && filteredEvents.length === 0 && (
          <div style={{ textAlign: "center", padding: "4rem 2rem", background: "rgba(22, 27, 24, 0.48)", borderRadius: "14px", border: "1px dashed rgba(255, 255, 255, 0.1)" }}>
            
            <h3 style={{ color: "#f1f5f9", fontSize: "1.2rem", marginBottom: "8px" }}>No Events Found</h3>
            <p style={{ color: "#94a3b8", fontSize: "0.88rem", maxWidth: "450px", margin: "0 auto 20px" }}>
              {searchQuery || filterStatus !== "all" || filterHosting !== "all" || filterType !== "all" || filterVisibility !== "all"
                ? "No events match the selected filters. Try clearing your search or status filter."
                : "No events or hackathons have been created yet. Launch your first event to start accepting registrations!"}
            </p>
            {!isReadOnly && (
              <button type="button" onClick={handleOpenCreate} className="btn btn-primary">
                Create First Event
              </button>
            )}
          </div>
        )}

        {/* Events Grid (Responsive) */}
        <div className="gfz-events-grid">
          {filteredEvents.map((event) => {
            const formCfg = event.formConfig || {};
            const teamEnabled = Boolean(formCfg.teamRegistration?.enabled);
            const githubEnabled = Boolean(formCfg.githubUrl?.enabled);
            const psCount = Array.isArray(event.problemStatements) && event.problemStatements.length > 0
              ? event.problemStatements.length
              : (Array.isArray(formCfg.problemStatement?.options) ? formCfg.problemStatement.options.length : 0);
            const psEnabled = Boolean(formCfg.problemStatement?.enabled) || (event.showProblemStatements !== false && psCount > 0);
            const resumeEnabled = Boolean(formCfg.resumeUrl?.enabled);
            const pitchEnabled = Boolean(formCfg.projectIdea?.enabled);
            const tshirtEnabled = Boolean(formCfg.tshirtSize?.enabled);
            const customCount = Array.isArray(formCfg.customFields) ? formCfg.customFields.length : 0;

            const isFull = event.maxParticipants > 0 && event.registrationCount >= event.maxParticipants;
            const pct = event.maxParticipants > 0
              ? Math.min(100, Math.round((event.registrationCount / event.maxParticipants) * 100))
              : null;
            const isEventVisible = event.isVisible !== false;
            const isPubliclyLive = isEventVisible && event.status !== "draft";

            return (
              <div
                key={event._id}
                style={{
                  background: isEventVisible ? "#161b18" : "rgba(22, 27, 24, 0.65)",
                  border: !isEventVisible
                    ? "1px dashed rgba(231, 216, 168, 0.35)"
                    : event.isFeatured
                    ? "1px solid rgba(180, 240, 70, 0.32)"
                    : "1px solid rgba(255, 255, 255, 0.08)",
                  borderRadius: "16px",
                  padding: "1.25rem",
                  display: "flex",
                  flexDirection: "column",
                  position: "relative",
                  opacity: isEventVisible ? 1 : 0.9,
                }}
              >
                {/* Header row: Hosting Badge + Status */}
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "10px", gap: "8px", flexWrap: "wrap" }}>
                  <HostingBadge type={event.hostingType} partnerName={event.partnerName} />
                  <div style={{ display: "flex", alignItems: "center", gap: "6px", flexWrap: "wrap" }}>
                    {!isEventVisible ? (
                      <span
                        style={{
                          fontSize: "0.68rem",
                          fontWeight: 700,
                          padding: "2px 7px",
                          borderRadius: "4px",
                          background: "rgba(239, 68, 68, 0.16)",
                          color: "#fca5a5",
                          border: "1px solid rgba(239, 68, 68, 0.35)",
                        }}
                        title="Hidden from the user events page"
                      >
                        HIDDEN
 </span>
                    ) : (
                      <span
                        style={{
                          fontSize: "0.68rem",
                          fontWeight: 700,
                          padding: "2px 7px",
                          borderRadius: "4px",
                          background: "rgba(180, 240, 70, 0.14)",
                          color: "#b4f046",
                          border: "1px solid rgba(180, 240, 70, 0.32)",
                        }}
                        title="Shown on the user events page (unless status is draft)"
                      >
                        VISIBLE
 </span>
                    )}
                    {event.isFeatured && (
                      <span style={{ fontSize: "0.68rem", fontWeight: 700, padding: "2px 6px", borderRadius: "4px", background: "rgba(231, 216, 168, 0.18)", color: "#e7d8a8", border: "1px solid rgba(231, 216, 168, 0.3)" }}>
                        FEATURED
 </span>
                    )}
                    <span
                      style={{
                        fontSize: "0.7rem",
                        fontWeight: 700,
                        textTransform: "uppercase",
                        padding: "3px 8px",
                        borderRadius: "5px",
                        background:
                          event.status === "live"
                            ? "rgba(180, 240, 70, 0.16)"
                            : event.status === "upcoming"
                            ? "rgba(125, 211, 252, 0.12)"
                            : event.status === "completed"
                            ? "rgba(255, 255, 255, 0.08)"
                            : "rgba(231, 216, 168, 0.14)",
                        color:
                          event.status === "live"
                            ? "#b4f046"
                            : event.status === "upcoming"
                            ? "#7dd3fc"
                            : event.status === "completed"
                            ? "#95a39b"
                            : "#e7d8a8",
                      }}
                    >
                      {event.status}
 </span>
                  </div>
                </div>

                {/* Event Type & Title */}
                <div style={{ marginBottom: "8px" }}>
                  <span style={{ fontSize: "0.72rem", color: "#94a3b8", textTransform: "uppercase", fontWeight: 600, letterSpacing: "0.05em" }}>
                    {event.eventType.replace(/_/g, " ")} · {formatMode(event.mode)}
 </span>
                  <h3 style={{ fontSize: "1.15rem", fontWeight: 700, color: "#f8fafc", marginTop: "3px", lineHeight: 1.3 }}>
                    {event.title}
                  </h3>
                  {event.tagline && event.tagline.trim().toLowerCase() !== event.venue.trim().toLowerCase() && (
                    <p style={{ fontSize: "0.82rem", color: "#94a3b8", marginTop: "4px", lineHeight: 1.4, display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden" }}>
                      {event.tagline}
                    </p>
                  )}
                </div>

                {/* Logistics details */}
                <div style={{ fontSize: "0.78rem", color: "#cbd5e1", display: "flex", flexDirection: "column", gap: "6px", margin: "10px 0 12px" }}>
                  <div style={{ display: "flex", alignItems: "center", gap: "7px" }}>
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#95a39b" strokeWidth="2" style={{ flexShrink: 0 }} aria-hidden="true">
                      <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
                      <line x1="16" y1="2" x2="16" y2="6" />
                      <line x1="8" y1="2" x2="8" y2="6" />
                      <line x1="3" y1="10" x2="21" y2="10" />
                    </svg>
                    <span>{new Date(event.startDate).toLocaleDateString("en-IN", { month: "short", day: "numeric", year: "numeric", hour: "2-digit", minute: "2-digit" })}</span>
                  </div>
                  <div style={{ display: "flex", alignItems: "center", gap: "7px" }}>
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#95a39b" strokeWidth="2" style={{ flexShrink: 0 }} aria-hidden="true">
                      <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" />
                      <circle cx="12" cy="10" r="3" />
                    </svg>
                    <span style={{ whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{event.venue}</span>
                  </div>
                  {event.prizePool && (
                    <div style={{ display: "flex", alignItems: "center", gap: "7px" }}>
                      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#e7d8a8" strokeWidth="2" style={{ flexShrink: 0 }} aria-hidden="true">
                        <path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6" />
                        <path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18" />
                        <path d="M4 22h16" />
                        <path d="M18 2H6v7a6 6 0 0 0 12 0V2Z" />
                      </svg>
                      <span style={{ color: "#e7d8a8", fontWeight: 600 }}>{event.prizePool}</span>
                    </div>
                  )}
                </div>

                {/* Registration Progress */}
                <div style={{ background: "#111613", borderRadius: "10px", padding: "9px 12px", marginBottom: "12px", border: "1px solid rgba(255,255,255,0.06)" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: "0.78rem", marginBottom: pct !== null ? "5px" : 0 }}>
                    <span style={{ color: "#95a39b" }}>Registrations</span>
                    <span style={{ color: isFull ? "#f87171" : "#f3f5f4", fontWeight: 700, fontVariantNumeric: "tabular-nums" }}>
                      {event.registrationCount} {event.maxParticipants > 0 ? `/ ${event.maxParticipants} max` : "(Unlimited)"}
 </span>
                  </div>
                  {pct !== null && (
                    <div style={{ height: "4px", width: "100%", background: "rgba(255,255,255,0.08)", borderRadius: "2px", overflow: "hidden" }}>
                      <div style={{ height: "100%", width: `${pct}%`, background: isFull ? "#ef4444" : "#b4f046" }} />
                    </div>
                  )}
                </div>

                {/* Configured Form Fields Summary Badges */}
                <div style={{ marginBottom: "14px" }}>
                  <div style={{ fontSize: "0.68rem", color: "#7d8c84", fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.05em", marginBottom: "6px" }}>
                    Active Registration Fields
                  </div>
                  <div style={{ display: "flex", flexWrap: "wrap", gap: "5px" }}>
                    {teamEnabled ? (
                      <span style={{ fontSize: "0.69rem", padding: "3px 8px", borderRadius: "6px", background: "rgba(255, 255, 255, 0.04)", color: "#cbd5e1", border: "1px solid rgba(255, 255, 255, 0.08)" }}>
                        Team ({formCfg.teamRegistration?.minTeamSize}-{formCfg.teamRegistration?.maxTeamSize})
 </span>
                    ) : (
                      <span style={{ fontSize: "0.69rem", padding: "3px 8px", borderRadius: "6px", background: "rgba(255, 255, 255, 0.04)", color: "#95a39b", border: "1px solid rgba(255, 255, 255, 0.08)" }}>
                        Solo Only
 </span>
                    )}
                    {Boolean(formCfg.usn?.enabled) && (
                      <span style={{ fontSize: "0.69rem", padding: "3px 8px", borderRadius: "6px", background: "rgba(255, 255, 255, 0.04)", color: "#cbd5e1", border: "1px solid rgba(255, 255, 255, 0.08)" }}>
                        USN Required
 </span>
                    )}
                    {githubEnabled && (
                      <span style={{ fontSize: "0.69rem", padding: "3px 8px", borderRadius: "6px", background: "rgba(255, 255, 255, 0.04)", color: "#cbd5e1", border: "1px solid rgba(255, 255, 255, 0.08)" }}>
                        GitHub
 </span>
                    )}
                    {psCount > 0 ? (
                      <span style={{ fontSize: "0.69rem", padding: "3px 8px", borderRadius: "6px", background: "rgba(180, 240, 70, 0.1)", color: "#b4f046", border: "1px solid rgba(180, 240, 70, 0.24)" }}>
                        {psCount} Problem Statements
 </span>
                    ) : psEnabled ? (
                      <span style={{ fontSize: "0.69rem", padding: "3px 8px", borderRadius: "6px", background: "rgba(180, 240, 70, 0.1)", color: "#b4f046", border: "1px solid rgba(180, 240, 70, 0.24)" }}>
                        Problem Statement
 </span>
                    ) : null}
                    {Boolean(formCfg.projectTitle?.enabled) && (
                      <span style={{ fontSize: "0.69rem", padding: "3px 8px", borderRadius: "6px", background: "rgba(255, 255, 255, 0.04)", color: "#cbd5e1", border: "1px solid rgba(255, 255, 255, 0.08)" }}>
                        Project Title
 </span>
                    )}
                    {pitchEnabled && (
                      <span style={{ fontSize: "0.69rem", padding: "3px 8px", borderRadius: "6px", background: "rgba(255, 255, 255, 0.04)", color: "#cbd5e1", border: "1px solid rgba(255, 255, 255, 0.08)" }}>
                        Pitch
 </span>
                    )}
                    {resumeEnabled && (
                      <span style={{ fontSize: "0.69rem", padding: "3px 8px", borderRadius: "6px", background: "rgba(255, 255, 255, 0.04)", color: "#cbd5e1", border: "1px solid rgba(255, 255, 255, 0.08)" }}>
                        Resume
 </span>
                    )}
                    {tshirtEnabled && (
                      <span style={{ fontSize: "0.69rem", padding: "3px 8px", borderRadius: "6px", background: "rgba(255, 255, 255, 0.04)", color: "#cbd5e1", border: "1px solid rgba(255, 255, 255, 0.08)" }}>
                        T-Shirt
 </span>
                    )}
                    {customCount > 0 && (
                      <span style={{ fontSize: "0.69rem", padding: "3px 8px", borderRadius: "6px", background: "rgba(255, 255, 255, 0.04)", color: "#cbd5e1", border: "1px solid rgba(255, 255, 255, 0.08)" }}>
                        +{customCount} Custom Qs
 </span>
                    )}
                  </div>
                </div>

                {/* Action Buttons (Clean, Uniform 2-Row Toolbar) */}
                <div style={{ marginTop: "auto", display: "flex", flexDirection: "column", gap: "8px", paddingTop: "12px", borderTop: "1px solid rgba(255, 255, 255, 0.07)" }}>
                  <div style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: "8px" }}>
                    <button
                      type="button"
                      onClick={() => openRegistrationsModal(event)}
                      className="btn btn-ghost btn-sm"
                      style={{ height: "36px", display: "inline-flex", alignItems: "center", justifyContent: "center", gap: "6px", padding: "0 10px", fontSize: "0.79rem", fontWeight: 600, whiteSpace: "nowrap", background: "rgba(255, 255, 255, 0.04)", borderColor: "rgba(255, 255, 255, 0.1)", color: "#e2e8e4" }}
                      title="View and export participant registrations"
                    >
                      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#95a39b" strokeWidth="2" aria-hidden="true">
                        <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
                        <circle cx="9" cy="7" r="4" />
                      </svg>
                      <span>Registrations ({event.registrationCount})</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleOpenEvaluation(event)}
                      className="btn btn-ghost btn-sm"
                      title="Configure evaluation rubrics, generate temporary judge passcodes, and view live scoring results"
                      style={{ height: "36px", display: "inline-flex", alignItems: "center", justifyContent: "center", gap: "6px", padding: "0 10px", fontSize: "0.79rem", fontWeight: 600, whiteSpace: "nowrap", background: "rgba(180, 240, 70, 0.07)", borderColor: "rgba(180, 240, 70, 0.24)", color: "#b4f046" }}
                    >
                      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                        <path d="M12 3v18" />
                        <path d="M5 7h14" />
                        <path d="m3 14 2-7 2 7a2 2 0 0 1-4 0Z" />
                        <path d="m17 14 2-7 2 7a2 2 0 0 1-4 0Z" />
                      </svg>
                      <span>Evaluation</span>
                    </button>
                  </div>

                  <div style={{ display: "flex", gap: "6px", alignItems: "center" }}>
                    {!isReadOnly && (
                      <button
                        type="button"
                        onClick={() => handleOpenEdit(event)}
                        className="btn btn-ghost btn-sm"
                        title="Configure event, form fields, rules, prizes, and winners"
                        style={{ flex: 1, height: "34px", display: "inline-flex", alignItems: "center", justifyContent: "center", gap: "6px", padding: "0 12px", fontSize: "0.78rem", fontWeight: 600, whiteSpace: "nowrap", background: "rgba(255, 255, 255, 0.035)", borderColor: "rgba(255, 255, 255, 0.09)", color: "#e2e8e4" }}
                      >
                        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                          <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
                          <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
                        </svg>
                        <span>Configure &amp; Edit</span>
                      </button>
                    )}

                    {!isReadOnly && (
                      <button
                        type="button"
                        onClick={() => handleToggleVisibility(event)}
                        disabled={togglingVisibilityId === event._id}
                        className="btn btn-ghost btn-sm"
                        title={
                          isEventVisible
                            ? "Hide this event from the public events page"
                            : "Show this event on the public events page"
                        }
                        style={{
                          height: "34px",
                          display: "inline-flex",
                          alignItems: "center",
                          justifyContent: "center",
                          gap: "5px",
                          padding: "0 11px",
                          fontSize: "0.76rem",
                          fontWeight: 700,
                          whiteSpace: "nowrap",
                          borderColor: isEventVisible
                            ? "rgba(255, 255, 255, 0.09)"
                            : "rgba(180, 240, 70, 0.35)",
                          color: isEventVisible ? "#cbd5e1" : "#b4f046",
                          background: isEventVisible
                            ? "rgba(255, 255, 255, 0.035)"
                            : "rgba(180, 240, 70, 0.1)",
                          opacity: togglingVisibilityId === event._id ? 0.6 : 1,
                        }}
                      >
                        {isEventVisible ? (
                          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                            <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94" />
                            <path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19" />
                            <line x1="1" y1="1" x2="23" y2="23" />
                          </svg>
                        ) : (
                          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                            <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                            <circle cx="12" cy="12" r="3" />
                          </svg>
                        )}
                        <span>
                          {togglingVisibilityId === event._id
                            ? "..."
                            : isEventVisible
                            ? "Hide"
                            : "Show"}
                        </span>
                      </button>
                    )}

                    {!isReadOnly && (
                      <button
                        type="button"
                        onClick={() => handleDeleteEvent(event)}
                        className="btn btn-ghost btn-sm"
                        title="Delete event"
                        style={{ width: "34px", height: "34px", padding: 0, display: "inline-flex", alignItems: "center", justifyContent: "center", color: "#f87171", background: "rgba(239, 68, 68, 0.06)", borderColor: "rgba(248, 113, 113, 0.22)" }}
                      >
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                          <polyline points="3 6 5 6 21 6" />
                          <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
                        </svg>
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* =================================================================== */}
      {/* EVENT CREATION & FORM CONFIGURATION MODAL                           */}
      {/* =================================================================== */}
      {modalOpen && (
        <div className="modal-overlay" onClick={() => setModalOpen(false)}>
          <div
            className="modal-panel gfz-modal-panel"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="gfz-modal-header">
              <div>
                <h2 style={{ fontSize: "1.25rem", fontWeight: 700, color: "#f8fafc", margin: 0 }}>
                  {editingId ? "Configure Event & Registration Form" : "Create New Event / Hackathon"}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="btn btn-ghost btn-sm"
                aria-label="Close modal"
                style={{ fontSize: "1.1rem", padding: "4px 10px", color: "#f3f5f4" }}
              >
                ✕
              </button>
            </div>

            {/* Modal Tabs Dropdown */}
            <div className="gfz-admin-tabs-dropdown-bar">
              <div style={{ display: "flex", alignItems: "center", gap: "10px", flex: 1, minWidth: 0 }}>
                <span style={{ fontSize: "0.8rem", fontWeight: 700, color: "#94a3b8", whiteSpace: "nowrap", display: "inline-flex", alignItems: "center", gap: "6px" }}>
                  <span>Section:</span>
 </span>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <GfzCustomSelect
                    value={activeTab}
                    onChange={(val) => setActiveTab(val as any)}
                    options={modalTabOptions}
                    align="left"
                    ariaLabel="Event configuration section"
                  />
                </div>
              </div>
              <div className="gfz-tab-counter-badge">
                Step {modalTabOptions.findIndex((t) => t.value === activeTab) + 1} of {modalTabOptions.length}
              </div>
            </div>

            {formError && (
              <div style={{ padding: "10px 14px", borderRadius: "8px", background: "rgba(239,68,68,0.15)", border: "1px solid rgba(239,68,68,0.3)", color: "#fca5a5", fontSize: "0.82rem", marginBottom: "12px", flexShrink: 0 }}>
                {formError}
              </div>
            )}
            {formSuccess && (
              <div style={{ padding: "10px 14px", borderRadius: "8px", background: "rgba(180, 240, 70, 0.15)", border: "1px solid rgba(180, 240, 70, 0.3)", color: "#b4f046", fontSize: "0.82rem", marginBottom: "12px", flexShrink: 0 }}>
                {formSuccess}
              </div>
            )}

            {/* Modal Body / Scrollable Form */}
            <form id="event-edit-form" onSubmit={handleSaveEvent} style={{ overflowY: "auto", flex: 1, minHeight: 0, paddingRight: "6px" }}>
              {/* TAB 1: General Details */}
              {activeTab === "general" && (
                <div style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
                  <div className="gfz-grid-2">
                    <div>
                      <label style={{ display: "block", fontSize: "0.8rem", color: "#cbd5e1", marginBottom: "4px", fontWeight: 600 }}>
                        Event Title *
                      </label>
                      <input
                        type="text"
                        value={formData.title}
                        onChange={(e) => {
                          const val = e.target.value;
                          setFormData((prev) => ({
                            ...prev,
                            title: val,
                            // Auto-generate slug if not manually editing
                            slug: editingId ? prev.slug : val.toLowerCase().replace(/\s+/g, "-").replace(/[^\w\-]+/g, ""),
                          }));
                        }}
                        placeholder="e.g. Events AI & Systems Nexus 2026"
                        style={{ width: "100%", background: "#161b18", color: "#f1f5f9", border: "1px solid rgba(255,255,255,0.12)", borderRadius: "8px", padding: "8px 12px", fontSize: "0.88rem" }}
                      />
                    </div>

                    <div>
                      <label style={{ display: "block", fontSize: "0.8rem", color: "#cbd5e1", marginBottom: "4px", fontWeight: 600 }}>
                        URL Slug *
                      </label>
                      <input
                        type="text"
                        value={formData.slug}
                        onChange={(e) => setFormData({ ...formData, slug: e.target.value })}
                        placeholder="e.g. ai-systems-nexus-2026"
                        style={{ width: "100%", background: "#161b18", color: "#f1f5f9", border: "1px solid rgba(255,255,255,0.12)", borderRadius: "8px", padding: "8px 12px", fontSize: "0.88rem" }}
                      />
                      <span style={{ fontSize: "0.7rem", color: "#64748b" }}>Live URL: /events/{formData.slug || "slug"}</span>
                    </div>
                  </div>

                  <div>
                    <label style={{ display: "block", fontSize: "0.8rem", color: "#cbd5e1", marginBottom: "4px", fontWeight: 600 }}>
                      Tagline / Catchphrase
                    </label>
                    <input
                      type="text"
                      value={formData.tagline}
                      onChange={(e) => setFormData({ ...formData, tagline: e.target.value })}
                      placeholder="e.g. Build autonomous AI agents and scalable full-stack platforms in 48 hours"
                      style={{ width: "100%", background: "#161b18", color: "#f1f5f9", border: "1px solid rgba(255,255,255,0.12)", borderRadius: "8px", padding: "8px 12px", fontSize: "0.88rem" }}
                    />
                  </div>

                  <div className="gfz-grid-2">
                    <div>
                      <label style={{ display: "block", fontSize: "0.8rem", color: "#cbd5e1", marginBottom: "4px", fontWeight: 600 }}>
                        Event Type *
                      </label>
                      <select
                        value={formData.eventType}
                        onChange={(e) => setFormData({ ...formData, eventType: e.target.value })}
                        className="gfz-form-select"
                      >
                        {EVENT_TYPES.map((t) => (
                          <option key={t} value={t}>{t.replace("_", " ").toUpperCase()}</option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label style={{ display: "block", fontSize: "0.8rem", color: "#cbd5e1", marginBottom: "4px", fontWeight: 600 }}>
                        Hosting &amp; Partnership Authority *
                      </label>
                      <select
                        value={formData.hostingType}
                        onChange={(e) => setFormData({ ...formData, hostingType: e.target.value as any })}
                        className="gfz-form-select"
                      >
                        <option value="hosted_by">Hosted by Events</option>
                        <option value="organized_by">Organized by Events</option>
                        <option value="powered_by">Powered by Events (Tech Partner)</option>
                        <option value="collaboration">In Collaboration with Partner</option>
                        <option value="partner_event">Partner / External Event</option>
                      </select>
                    </div>
                  </div>

                  {(formData.hostingType === "collaboration" || formData.hostingType === "partner_event" || formData.hostingType === "powered_by" || formData.hostingType === "organized_by") && (
                    <div className="gfz-grid-2" style={{ background: "rgba(255,255,255,0.03)", padding: "12px", borderRadius: "8px", border: "1px solid rgba(255,255,255,0.06)" }}>
                      <div>
                        <label style={{ display: "block", fontSize: "0.8rem", color: "#cbd5e1", marginBottom: "4px" }}>
                          {formData.hostingType === "organized_by"
                            ? "Host Institution / Co-Host / Partner Name (Optional)"
                            : "Partner / Co-Host Name"}
                        </label>
                        <input
                          type="text"
                          value={formData.partnerName}
                          onChange={(e) => setFormData({ ...formData, partnerName: e.target.value })}
                          placeholder="e.g. Google Developer Group / RVCE Innovation Labs"
                          style={{ width: "100%", background: "#161b18", color: "#f1f5f9", border: "1px solid rgba(255,255,255,0.12)", borderRadius: "8px", padding: "7px 12px", fontSize: "0.82rem" }}
                        />
                      </div>
                      <div>
                        <label style={{ display: "block", fontSize: "0.8rem", color: "#cbd5e1", marginBottom: "4px" }}>
                          Partner Website URL
                        </label>
                        <input
                          type="text"
                          value={formData.partnerWebsite}
                          onChange={(e) => setFormData({ ...formData, partnerWebsite: e.target.value })}
                          placeholder="https://partner.org"
                          style={{ width: "100%", background: "#161b18", color: "#f1f5f9", border: "1px solid rgba(255,255,255,0.12)", borderRadius: "8px", padding: "7px 12px", fontSize: "0.82rem" }}
                        />
                      </div>
                    </div>
                  )}

                  <div>
                    <label style={{ display: "block", fontSize: "0.8rem", color: "#cbd5e1", marginBottom: "4px", fontWeight: 600 }}>
                      Full Description &amp; Overview *
                    </label>
                    <textarea
                      rows={5}
                      value={formData.description}
                      onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                      placeholder="Comprehensive overview of the event, expectations, requirements, and deliverables..."
                      style={{ width: "100%", background: "#161b18", color: "#f1f5f9", border: "1px solid rgba(255,255,255,0.12)", borderRadius: "8px", padding: "8px 12px", fontSize: "0.88rem", resize: "vertical" }}
                    />
                  </div>

                  {/* Tab 1 Navigation Action */}
                  <div className="gfz-tab-nav" style={{ justifyContent: "flex-end" }}>
                    <button
                      type="button"
                      onClick={() => setActiveTab("dates")}
                      className="btn btn-ghost btn-sm"
                      style={{ display: "inline-flex", alignItems: "center", gap: "6px", color: "#b4f046", borderColor: "rgba(180, 240, 70, 0.28)" }}
                    >
                      <span className="gfz-btn-text-full">Next: Dates &amp; Logistics &rarr;</span>
                      <span className="gfz-btn-text-short">Next: Dates &rarr;</span>
                    </button>
                  </div>
                </div>
              )}

              {/* TAB 2: Dates & Logistics */}
              {activeTab === "dates" && (
                <div style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
                  <div className="gfz-grid-2">
                    <div>
                      <label style={{ display: "block", fontSize: "0.8rem", color: "#cbd5e1", marginBottom: "4px", fontWeight: 600 }}>
                        Start Date &amp; Time *
                      </label>
                      <input
                        type="datetime-local"
                        value={formData.startDate}
                        onChange={(e) => setFormData({ ...formData, startDate: e.target.value })}
                        style={{ width: "100%", background: "#161b18", color: "#f1f5f9", border: "1px solid rgba(255,255,255,0.12)", borderRadius: "8px", padding: "8px 12px", fontSize: "0.88rem" }}
                      />
                    </div>

                    <div>
                      <label style={{ display: "block", fontSize: "0.8rem", color: "#cbd5e1", marginBottom: "4px", fontWeight: 600 }}>
                        End Date &amp; Time *
                      </label>
                      <input
                        type="datetime-local"
                        value={formData.endDate}
                        onChange={(e) => setFormData({ ...formData, endDate: e.target.value })}
                        style={{ width: "100%", background: "#161b18", color: "#f1f5f9", border: "1px solid rgba(255,255,255,0.12)", borderRadius: "8px", padding: "8px 12px", fontSize: "0.88rem" }}
                      />
                    </div>
                  </div>

                  <div className="gfz-grid-2">
                    <div>
                      <label style={{ display: "block", fontSize: "0.8rem", color: "#cbd5e1", marginBottom: "4px", fontWeight: 600 }}>
                        Registration Deadline
                      </label>
                      <input
                        type="datetime-local"
                        value={formData.registrationDeadline}
                        onChange={(e) => setFormData({ ...formData, registrationDeadline: e.target.value })}
                        style={{ width: "100%", background: "#161b18", color: "#f1f5f9", border: "1px solid rgba(255,255,255,0.12)", borderRadius: "8px", padding: "8px 12px", fontSize: "0.88rem" }}
                      />
                    </div>

                    <div>
                      <label style={{ display: "block", fontSize: "0.8rem", color: "#cbd5e1", marginBottom: "4px", fontWeight: 600 }}>
                        Delivery Mode *
                      </label>
                      <select
                        value={formData.mode}
                        onChange={(e) => setFormData({ ...formData, mode: e.target.value as any })}
                        className="gfz-form-select"
                      >
                        <option value="online">Online / Virtual</option>
                        <option value="in_person">In-Person (Physical Venue)</option>
                        <option value="hybrid">Hybrid (Physical + Virtual)</option>
                      </select>
                    </div>
                  </div>

                  <div>
                    <label style={{ display: "block", fontSize: "0.8rem", color: "#cbd5e1", marginBottom: "4px", fontWeight: 600 }}>
                      Venue / Virtual Access Link *
                    </label>
                    <input
                      type="text"
                      value={formData.venue}
                      onChange={(e) => setFormData({ ...formData, venue: e.target.value })}
                      placeholder="e.g. Events Tech Hub, Bangalore or Virtual via Google Meet"
                      style={{ width: "100%", background: "#161b18", color: "#f1f5f9", border: "1px solid rgba(255,255,255,0.12)", borderRadius: "8px", padding: "8px 12px", fontSize: "0.88rem" }}
                    />
                  </div>

                  <div className="gfz-grid-2">
                    <div>
                      <label style={{ display: "block", fontSize: "0.8rem", color: "#cbd5e1", marginBottom: "4px", fontWeight: 600 }}>
                        Prize Pool / Perks Tag
                      </label>
                      <input
                        type="text"
                        value={formData.prizePool}
                        onChange={(e) => setFormData({ ...formData, prizePool: e.target.value })}
                        placeholder="e.g. ₹2,50,000 + Cloud Grants"
                        style={{ width: "100%", background: "#161b18", color: "#f1f5f9", border: "1px solid rgba(255,255,255,0.12)", borderRadius: "8px", padding: "8px 12px", fontSize: "0.88rem" }}
                      />
                    </div>

                    <div>
                      <label style={{ display: "block", fontSize: "0.8rem", color: "#cbd5e1", marginBottom: "4px", fontWeight: 600 }}>
                        Max Participant Capacity (0 = Unlimited)
                      </label>
                      <input
                        type="number"
                        min="0"
                        value={formData.maxParticipants}
                        onChange={(e) => setFormData({ ...formData, maxParticipants: parseInt(e.target.value) || 0 })}
                        style={{ width: "100%", background: "#161b18", color: "#f1f5f9", border: "1px solid rgba(255,255,255,0.12)", borderRadius: "8px", padding: "8px 12px", fontSize: "0.88rem" }}
                      />
                    </div>
                  </div>

                  <div className="gfz-grid-2">
                    <div>
                      <label style={{ display: "block", fontSize: "0.8rem", color: "#cbd5e1", marginBottom: "4px", fontWeight: 600 }}>
                        Status *
                      </label>
                      <select
                        value={formData.status}
                        onChange={(e) => setFormData({ ...formData, status: e.target.value as any })}
                        className="gfz-form-select"
                      >
                        {EVENT_STATUSES.map((s) => (
                          <option key={s} value={s}>{s.toUpperCase()}</option>
                        ))}
                      </select>
                    </div>

                    <div style={{ display: "flex", flexDirection: "column", gap: "10px", paddingTop: "24px" }}>
                      <label style={{ display: "flex", alignItems: "center", gap: "8px", cursor: "pointer", fontSize: "0.85rem", color: "#f1f5f9" }}>
                        <input
                          type="checkbox"
                          checked={formData.isFeatured}
                          onChange={(e) => setFormData({ ...formData, isFeatured: e.target.checked })}
                          style={{ width: "16px", height: "16px", accentColor: "#b4f046" }}
                        />
                        <span>Pin as Featured Showcase Event</span>
                      </label>
                      <label style={{ display: "flex", alignItems: "center", gap: "8px", cursor: "pointer", fontSize: "0.85rem", color: "#f1f5f9" }}>
                        <input
                          type="checkbox"
                          checked={formData.isVisible !== false}
                          onChange={(e) => setFormData({ ...formData, isVisible: e.target.checked })}
                          style={{ width: "16px", height: "16px", accentColor: "#b4f046" }}
                        />
                        <span>Show on User Events Page</span>
                        <span style={{ fontSize: "0.74rem", color: "#94a3b8" }}>(Uncheck to hide from public visitors)</span>
                      </label>
                    </div>
                  </div>

                  {/* Tab 2 Navigation Actions */}
                  <div className="gfz-tab-nav">
                    <button
                      type="button"
                      onClick={() => setActiveTab("general")}
                      className="btn btn-ghost btn-sm"
                    >
                      <span className="gfz-btn-text-full">&larr; Back: General Details</span>
                      <span className="gfz-btn-text-short">&larr; Back</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveTab("fields")}
                      className="btn btn-sm"
                      style={{ display: "inline-flex", alignItems: "center", gap: "6px", background: "rgba(180, 240, 70, 0.14)", borderColor: "rgba(180, 240, 70, 0.36)", color: "#b4f046", fontWeight: 700 }}
                    >
                      <span className="gfz-btn-text-full">Next: Configure Form Fields ⭐ &rarr;</span>
                      <span className="gfz-btn-text-short">Next: Form Fields ⭐ &rarr;</span>
                    </button>
                  </div>
                </div>
              )}

              {/* TAB 3: DYNAMIC REGISTRATION FORM FIELDS */}
              {activeTab === "fields" && (
                <div style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
                  {/* Internal vs External Registration */}
                  <div style={{ background: "rgba(255,255,255,0.03)", padding: "12px 14px", borderRadius: "10px", border: "1px solid rgba(255,255,255,0.08)" }}>
                    <div className="gfz-reg-mode-row">
                      <div>
                        <span style={{ fontSize: "0.88rem", fontWeight: 700, color: "#f1f5f9", display: "block" }}>Registration Mode</span>
                      </div>
                      <div className="gfz-segmented-tabs">
                        <button
                          type="button"
                          onClick={() => setFormData({ ...formData, registrationType: "internal" })}
                          className={`gfz-seg-btn ${formData.registrationType !== "external" ? "active" : ""}`}
                        >
                          Built-in Form
                        </button>
                        <button
                          type="button"
                          onClick={() => setFormData({ ...formData, registrationType: "external" })}
                          className={`gfz-seg-btn ${formData.registrationType === "external" ? "active" : ""}`}
                        >
                          External Portal
                        </button>
                      </div>
                    </div>
                    {formData.registrationType === "external" && (
                      <div style={{ marginTop: "10px", paddingTop: "10px", borderTop: "1px dashed rgba(255,255,255,0.08)" }}>
                        <label style={{ display: "block", fontSize: "0.78rem", color: "#cbd5e1", marginBottom: "4px", fontWeight: 600 }}>
                          External Registration Portal Link *
                        </label>
                        <input
                          type="url"
                          placeholder="https://devfolio.co/hackathons/... or https://unstop.com/..."
                          value={formData.externalRegistrationUrl}
                          onChange={(e) => setFormData({ ...formData, externalRegistrationUrl: e.target.value })}
                          style={{ width: "100%", background: "#161b18", color: "#f1f5f9", border: "1px solid rgba(255,255,255,0.12)", borderRadius: "8px", padding: "8px 12px", fontSize: "0.82rem" }}
                        />
                      </div>
                    )}
                  </div>

                  {/* Team Registration Setting (Essential for Hackathons) */}
                  <div style={{ background: "rgba(125, 211, 252, 0.08)", border: "1px solid rgba(125, 211, 252, 0.08)", borderRadius: "10px", padding: "14px" }}>
                    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "10px", marginBottom: "10px" }}>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <h4 style={{ color: "#7dd3fc", fontSize: "0.95rem", fontWeight: 700, display: "flex", alignItems: "center", gap: "6px", margin: 0 }}>
                          <span>Team Registration</span>
                        </h4>
                      </div>
                      <label style={{ display: "flex", alignItems: "center", gap: "6px", cursor: "pointer", flexShrink: 0, background: "rgba(125, 211, 252, 0.08)", padding: "4px 10px", borderRadius: "6px", border: "1px solid rgba(125, 211, 252, 0.08)" }}>
                        <input
                          type="checkbox"
                          checked={formData.formConfig?.teamRegistration?.enabled ?? true}
                          onChange={(e) => {
                            const enabled = e.target.checked;
                            setFormData((prev) => ({
                              ...prev,
                              formConfig: {
                                ...prev.formConfig,
                                teamRegistration: {
                                  ...(prev.formConfig.teamRegistration || {}),
                                  enabled,
                                },
                              },
                            }));
                          }}
                          style={{ width: "16px", height: "16px", accentColor: "#b4f046" }}
                        />
                        <span style={{ fontSize: "0.78rem", fontWeight: 700, color: formData.formConfig?.teamRegistration?.enabled ? "#7dd3fc" : "#94a3b8" }}>
                          {formData.formConfig?.teamRegistration?.enabled ? "ENABLED" : "DISABLED"}
 </span>
                      </label>
                    </div>

                    {formData.formConfig?.teamRegistration?.enabled && (
                      <div style={{ display: "flex", flexDirection: "column", gap: "10px", paddingTop: "8px", borderTop: "1px solid rgba(255,255,255,0.06)" }}>
                        <div className="gfz-grid-4">
                          <label style={{ display: "flex", alignItems: "center", gap: "6px", fontSize: "0.8rem", color: "#e2e8f0", cursor: "pointer" }}>
                            <input
                              type="checkbox"
                              checked={formData.formConfig?.teamRegistration?.allowSolo ?? true}
                              onChange={(e) => {
                                const allowSolo = e.target.checked;
                                setFormData((prev) => ({
                                  ...prev,
                                  formConfig: {
                                    ...prev.formConfig,
                                    teamRegistration: {
                                      ...prev.formConfig.teamRegistration,
                                      allowSolo,
                                    },
                                  },
                                }));
                              }}
                              style={{ accentColor: "#b4f046" }}
                            />
                            Allow Solo
                          </label>

                          <label style={{ display: "flex", alignItems: "center", gap: "6px", fontSize: "0.8rem", color: "#e2e8f0", cursor: "pointer" }}>
                            <input
                              type="checkbox"
                              checked={formData.formConfig?.teamRegistration?.requireTeamName ?? true}
                              onChange={(e) => {
                                const requireTeamName = e.target.checked;
                                setFormData((prev) => ({
                                  ...prev,
                                  formConfig: {
                                    ...prev.formConfig,
                                    teamRegistration: {
                                      ...prev.formConfig.teamRegistration,
                                      requireTeamName,
                                    },
                                  },
                                }));
                              }}
                              style={{ accentColor: "#b4f046" }}
                            />
                            Require Team Name
                          </label>

                          <div>
                            <span style={{ fontSize: "0.72rem", color: "#94a3b8", display: "block" }}>Min Team Size:</span>
                            <input
                              type="number"
                              min="1"
                              max="10"
                              value={formData.formConfig?.teamRegistration?.minTeamSize || 2}
                              onChange={(e) => {
                                const minTeamSize = parseInt(e.target.value) || 2;
                                setFormData((prev) => ({
                                  ...prev,
                                  formConfig: {
                                    ...prev.formConfig,
                                    teamRegistration: {
                                      ...prev.formConfig.teamRegistration,
                                      minTeamSize,
                                    },
                                  },
                                }));
                              }}
                              style={{ width: "100%", background: "#161b18", color: "#f1f5f9", border: "1px solid rgba(255,255,255,0.12)", borderRadius: "6px", padding: "4px 8px", fontSize: "0.8rem" }}
                            />
                          </div>

                          <div>
                            <span style={{ fontSize: "0.72rem", color: "#94a3b8", display: "block" }}>Max Team Size:</span>
                            <input
                              type="number"
                              min="1"
                              max="20"
                              value={formData.formConfig?.teamRegistration?.maxTeamSize || 4}
                              onChange={(e) => {
                                const maxTeamSize = parseInt(e.target.value) || 4;
                                setFormData((prev) => ({
                                  ...prev,
                                  formConfig: {
                                    ...prev.formConfig,
                                    teamRegistration: {
                                      ...prev.formConfig.teamRegistration,
                                      maxTeamSize,
                                    },
                                  },
                                }));
                              }}
                              style={{ width: "100%", background: "#161b18", color: "#f1f5f9", border: "1px solid rgba(255,255,255,0.12)", borderRadius: "6px", padding: "4px 8px", fontSize: "0.8rem" }}
                            />
                          </div>
                        </div>

                        {/* Teammate Fields to Collect */}
                        <div style={{ marginTop: "6px", paddingTop: "8px", borderTop: "1px dashed rgba(255,255,255,0.08)" }}>
                          <div style={{ fontSize: "0.74rem", fontWeight: 700, color: "#cbd5e1", marginBottom: "6px" }}>
                            Teammate Details to Collect from Leader:
                          </div>
                          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(170px, 1fr))", gap: "6px" }}>
                            {[
                              { key: "collectTeammateEmail", label: "Teammate Email", parentKey: "email" },
                              { key: "collectTeammateUsn", label: "USN / Roll Number", parentKey: "usn" },
                              { key: "collectTeammatePhone", label: "Phone / WhatsApp", parentKey: "phone" },
                              { key: "collectTeammateBranch", label: "Branch / Dept", parentKey: "branch" },
                              { key: "collectTeammateSemester", label: "Semester / Year", parentKey: "semester" },
                              { key: "collectTeammateCollege", label: "College / Org", parentKey: "organization" },
                              { key: "collectTeammateGithub", label: "GitHub Profile", parentKey: "githubUrl" },
                            ].map((item) => {
                              const parentEnabled = formData.formConfig?.[item.parentKey]?.enabled !== false;
                              const isChecked = parentEnabled && Boolean(formData.formConfig?.teamRegistration?.[item.key]);
                              return (
                                <label
                                  key={item.key}
                                  style={{
                                    display: "flex",
                                    alignItems: "center",
                                    gap: "6px",
                                    fontSize: "0.74rem",
                                    color: parentEnabled ? "#cbd5e1" : "#64748b",
                                    cursor: parentEnabled ? "pointer" : "not-allowed",
                                    background: parentEnabled ? "rgba(255,255,255,0.03)" : "rgba(255,255,255,0.01)",
                                    opacity: parentEnabled ? 1 : 0.45,
                                    padding: "5px 8px",
                                    borderRadius: "6px",
                                    border: parentEnabled ? "1px solid rgba(255,255,255,0.06)" : "1px dashed rgba(255,255,255,0.04)",
                                    minWidth: 0,
                                  }}
                                  title={!parentEnabled ? `${item.label} is disabled because main field is turned off` : ""}
                                >
                                  <input
                                    type="checkbox"
                                    disabled={!parentEnabled}
                                    checked={isChecked}
                                    onChange={(e) => {
                                      const chk = e.target.checked;
                                      setFormData((prev) => ({
                                        ...prev,
                                        formConfig: {
                                          ...prev.formConfig,
                                          teamRegistration: {
                                            ...prev.formConfig.teamRegistration,
                                            [item.key]: chk,
                                          },
                                        },
                                      }));
                                    }}
                                    style={{ accentColor: "#b4f046" }}
                                  />
                                  <span>{item.label} {!parentEnabled && <small style={{ fontSize: "0.68rem", color: "#ef4444" }}>(Off)</small>}</span>
                                </label>
                              );
                            })}
                          </div>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Standard Form Field Toggle Cards */}
                  <div>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "8px" }}>
                      <span style={{ fontSize: "0.85rem", fontWeight: 700, color: "#f8fafc" }}>
                        Enable / Disable Registration Fields
 </span>
                    </div>

                    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(300px, 1fr))", gap: "10px", paddingBottom: "24px" }}>
                      {[
                        { key: "email", label: "Email Address (Participant / Leader)" },
                        { key: "usn", label: "USN / Roll Number / Student ID" },
                        { key: "branch", label: "Branch / Department / Major" },
                        { key: "semester", label: "Semester / Academic Year" },
                        { key: "organization", label: "College / University / Company" },
                        { key: "projectTitle", label: "Project Title / Prototype Name" },
                        { key: "phone", label: "Phone / WhatsApp Number" },
                        { key: "participantType", label: "Participant Role (Student / Pro / Founder)" },
                        { key: "city", label: "City & State" },
                        { key: "githubUrl", label: "GitHub Profile URL" },
                        { key: "linkedinUrl", label: "LinkedIn Profile URL" },
                        { key: "resumeUrl", label: "Resume / CV Link" },
                        { key: "portfolioUrl", label: "Portfolio / Personal Website" },
                        { key: "experienceLevel", label: "Experience Level" },
                        { key: "problemStatement", label: "Problem Statement / Challenge Selection" },
                        { key: "mentor", label: "Mentor / Faculty Guide / Advisor" },
                        { key: "projectIdea", label: "Project Pitch / Synopsis" },
                        { key: "tshirtSize", label: "T-Shirt Size" },
                      ].map((field) => {
                        const cfg = formData.formConfig?.[field.key] || { enabled: false, required: false };
                        return (
                          <div
                            key={field.key}
                            style={{
                              background: cfg.enabled ? "rgba(180, 240, 70, 0.08)" : "rgba(22, 27, 24, 0.48)",
                              border: cfg.enabled ? "1px solid rgba(125, 211, 252, 0.35)" : "1px solid rgba(255, 255, 255, 0.06)",
                              borderRadius: "10px",
                              padding: "12px 14px",
                              display: "flex",
                              alignItems: "center",
                              justifyContent: "space-between",
                              gap: "12px",
                              transition: "all 0.15s ease",
                            }}
                          >
                            <div style={{ flex: 1, minWidth: 0, paddingRight: "4px" }}>
                              <div style={{ display: "flex", alignItems: "center", gap: "6px", flexWrap: "wrap" }}>
                                
                                <strong style={{ fontSize: "0.85rem", color: cfg.enabled ? "#f1f5f9" : "#94a3b8", lineHeight: 1.35 }}>
                                  {field.label}
 </strong>
                              </div>
                            </div>

                            <div style={{ display: "flex", alignItems: "center", gap: "10px", flexShrink: 0 }}>
                              {cfg.enabled && (
                                <label style={{ display: "flex", alignItems: "center", gap: "4px", fontSize: "0.72rem", color: "#e7d8a8", cursor: "pointer", whiteSpace: "nowrap" }}>
                                  <input
                                    type="checkbox"
                                    checked={Boolean(cfg.required)}
                                    onChange={(e) => {
                                      const req = e.target.checked;
                                      setFormData((prev) => ({
                                        ...prev,
                                        formConfig: {
                                          ...prev.formConfig,
                                          [field.key]: {
                                            ...prev.formConfig[field.key],
                                            required: req,
                                          },
                                        },
                                      }));
                                    }}
                                    style={{ accentColor: "#e7d8a8" }}
                                  />
                                  Required
                                </label>
                              )}

                              <label style={{ display: "flex", alignItems: "center", cursor: "pointer" }}>
                                <input
                                  type="checkbox"
                                  checked={Boolean(cfg.enabled)}
                                  onChange={(e) => {
                                    const en = e.target.checked;
                                    setFormData((prev) => {
                                      const updatedFormConfig = {
                                        ...prev.formConfig,
                                        [field.key]: {
                                          ...(prev.formConfig[field.key] || {}),
                                          enabled: en,
                                        },
                                      };
                                      // If turning off a field, also automatically toggle off its corresponding teammate field
                                      if (!en && updatedFormConfig.teamRegistration) {
                                        const teammateMap: Record<string, string> = {
                                          email: "collectTeammateEmail",
                                          usn: "collectTeammateUsn",
                                          phone: "collectTeammatePhone",
                                          branch: "collectTeammateBranch",
                                          semester: "collectTeammateSemester",
                                          organization: "collectTeammateCollege",
                                          githubUrl: "collectTeammateGithub",
                                        };
                                        const tmKey = teammateMap[field.key];
                                        if (tmKey) {
                                          updatedFormConfig.teamRegistration = {
                                            ...updatedFormConfig.teamRegistration,
                                            [tmKey]: false,
                                          };
                                        }
                                      }
                                      return { ...prev, formConfig: updatedFormConfig };
                                    });
                                  }}
                                  style={{ width: "18px", height: "18px", accentColor: "#b4f046" }}
                                />
                              </label>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>


                  {/* WhatsApp Group Invite Link (Post-Registration Community) */}
                  <div
                    style={{
                      background: "rgba(180, 240, 70, 0.08)",
                      border: "1px solid rgba(180, 240, 70, 0.32)",
                      borderRadius: "12px",
                      padding: "16px",
                      boxShadow: "0 4px 20px rgba(0, 0, 0, 0.25)",
                    }}
                  >
                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        gap: "12px",
                        marginBottom: formData.formConfig?.whatsappGroup?.enabled ? "14px" : "0",
                      }}
                    >
                      <div style={{ display: "flex", alignItems: "flex-start", gap: "12px" }}>
                        <div
                          style={{
                            width: "38px",
                            height: "38px",
                            borderRadius: "50%",
                            background: "#25D366",
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                            flexShrink: 0,
                            boxShadow: "0 0 16px rgba(37, 211, 102, 0.45)",
                          }}
                        >
                          <svg width="22" height="22" viewBox="0 0 24 24" fill="#ffffff">
                            <path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91C2.13 13.66 2.59 15.36 3.45 16.86L2.05 22L7.3 20.62C8.75 21.41 10.38 21.83 12.04 21.83C17.5 21.83 21.95 17.38 21.95 11.92C21.95 9.27 20.92 6.78 19.05 4.91C17.18 3.03 14.69 2 12.04 2M12.05 3.67C14.25 3.67 16.31 4.53 17.87 6.09C19.42 7.65 20.28 9.72 20.28 11.92C20.28 16.46 16.58 20.15 12.04 20.15C10.56 20.15 9.11 19.76 7.85 19L7.55 18.83L4.43 19.65L5.26 16.61L5.06 16.29C4.24 15 3.8 13.47 3.8 11.91C3.81 7.37 7.5 3.67 12.05 3.67M9.53 7.33C9.33 7.33 9.03 7.4 8.78 7.68C8.54 7.95 7.87 8.58 7.87 9.87C7.87 11.16 8.81 12.41 8.94 12.58C9.07 12.75 10.74 15.46 13.38 16.49C15.57 17.35 16.02 17.18 16.49 17.14C16.96 17.1 18.01 16.51 18.23 15.9C18.45 15.28 18.45 14.75 18.38 14.64C18.31 14.53 18.14 14.47 17.89 14.34C17.64 14.21 16.41 13.6 16.18 13.52C15.95 13.43 15.79 13.39 15.62 13.64C15.45 13.89 14.98 14.47 14.83 14.64C14.68 14.8 14.54 14.82 14.29 14.7C14.04 14.57 12.98 14.22 11.72 13.1C10.74 12.23 10.08 11.15 9.95 10.93C9.82 10.71 9.94 10.58 10.07 10.45C10.18 10.34 10.32 10.16 10.45 10.01C10.58 9.86 10.62 9.75 10.7 9.58C10.78 9.41 10.74 9.27 10.68 9.15C10.62 9.03 10.12 7.79 9.91 7.29C9.71 6.8 9.51 6.87 9.36 6.86C9.22 6.85 9.05 6.85 8.88 6.85L9.53 7.33Z" />
                          </svg>
                        </div>
                        <div>
                          <h4 style={{ color: "#b4f046", fontSize: "0.95rem", fontWeight: 700, margin: 0, display: "flex", alignItems: "center", gap: "6px" }}>
                            WhatsApp Group Link (After Registration)
                          </h4>
                        </div>
                      </div>

                      <label style={{ display: "flex", alignItems: "center", gap: "8px", cursor: "pointer", flexShrink: 0 }}>
                        <input
                          type="checkbox"
                          checked={formData.formConfig?.whatsappGroup?.enabled ?? false}
                          onChange={(e) => {
                            const enabled = e.target.checked;
                            setFormData((prev) => ({
                              ...prev,
                              formConfig: {
                                ...prev.formConfig,
                                whatsappGroup: {
                                  ...(prev.formConfig?.whatsappGroup || {}),
                                  enabled,
                                },
                              },
                            }));
                          }}
                          style={{ width: "18px", height: "18px", accentColor: "#b4f046" }}
                        />
                        <span
                          style={{
                            fontSize: "0.82rem",
                            fontWeight: 700,
                            color: formData.formConfig?.whatsappGroup?.enabled ? "#b4f046" : "#94a3b8",
                          }}
                        >
                          {formData.formConfig?.whatsappGroup?.enabled ? "ENABLED" : "DISABLED"}
 </span>
                      </label>
                    </div>

                    {formData.formConfig?.whatsappGroup?.enabled && (
                      <div
                        style={{
                          display: "flex",
                          flexDirection: "column",
                          gap: "12px",
                          paddingTop: "14px",
                          borderTop: "1px solid rgba(255, 255, 255, 0.08)",
                        }}
                      >
                        <div>
                          <label style={{ display: "block", fontSize: "0.8rem", fontWeight: 700, color: "#b4f046", marginBottom: "4px" }}>
                            WhatsApp Group Invite Link (URL) *
                          </label>
                          <input
                            type="url"
                            required={formData.formConfig?.whatsappGroup?.enabled}
                            value={formData.formConfig?.whatsappGroup?.url || ""}
                            onChange={(e) => {
                              const url = e.target.value;
                              setFormData((prev) => ({
                                ...prev,
                                formConfig: {
                                  ...prev.formConfig,
                                  whatsappGroup: {
                                    ...(prev.formConfig?.whatsappGroup || {}),
                                    url,
                                  },
                                },
                              }));
                            }}
                            placeholder="https://chat.whatsapp.com/AbCdEfGhIjK123456789"
                            style={{
                              width: "100%",
                              background: "#161b18",
                              color: "#f1f5f9",
                              border: "1px solid rgba(180, 240, 70, 0.4)",
                              borderRadius: "8px",
                              padding: "8px 12px",
                              fontSize: "0.85rem",
                            }}
                          />
                        </div>

                        <div className="gfz-grid-2">
                          <div>
                            <label style={{ display: "block", fontSize: "0.78rem", fontWeight: 600, color: "#cbd5e1", marginBottom: "4px" }}>
                              Button Label (Optional)
                            </label>
                            <input
                              type="text"
                              value={formData.formConfig?.whatsappGroup?.title || ""}
                              onChange={(e) => {
                                const title = e.target.value;
                                setFormData((prev) => ({
                                  ...prev,
                                  formConfig: {
                                    ...prev.formConfig,
                                    whatsappGroup: {
                                      ...(prev.formConfig?.whatsappGroup || {}),
                                      title,
                                    },
                                  },
                                }));
                              }}
                              placeholder="e.g. Join Official WhatsApp Community"
                              style={{
                                width: "100%",
                                background: "#161b18",
                                color: "#f1f5f9",
                                border: "1px solid rgba(255, 255, 255, 0.12)",
                                borderRadius: "8px",
                                padding: "7px 10px",
                                fontSize: "0.82rem",
                              }}
                            />
                          </div>

                          <div>
                            <label style={{ display: "block", fontSize: "0.78rem", fontWeight: 600, color: "#cbd5e1", marginBottom: "4px" }}>
                              Helper Message / Note (Optional)
                            </label>
                            <input
                              type="text"
                              value={formData.formConfig?.whatsappGroup?.message || ""}
                              onChange={(e) => {
                                const message = e.target.value;
                                setFormData((prev) => ({
                                  ...prev,
                                  formConfig: {
                                    ...prev.formConfig,
                                    whatsappGroup: {
                                      ...(prev.formConfig?.whatsappGroup || {}),
                                      message,
                                    },
                                  },
                                }));
                              }}
                              placeholder="e.g. Get team matching help & live hackathon updates"
                              style={{
                                width: "100%",
                                background: "#161b18",
                                color: "#f1f5f9",
                                border: "1px solid rgba(255, 255, 255, 0.12)",
                                borderRadius: "8px",
                                padding: "7px 10px",
                                fontSize: "0.82rem",
                              }}
                            />
                          </div>
                        </div>

                        {/* Live Preview */}
                        <div className="gfz-whatsapp-preview">
                          <div>
                            <span style={{ fontSize: "0.68rem", color: "#b4f046", fontWeight: 700, textTransform: "uppercase" }}>
                              Preview on Confirmation Pass:
 </span>
                            <div style={{ fontSize: "0.82rem", color: "#e2e8f0", fontWeight: 600 }}>
                              {formData.formConfig?.whatsappGroup?.title || "Join Official WhatsApp Group"}
                            </div>
                            <div style={{ fontSize: "0.72rem", color: "#94a3b8" }}>
                              {formData.formConfig?.whatsappGroup?.message || "Connect with fellow participants, mentors, organizers, and get live event announcements."}
                            </div>
                          </div>
                          <span className="gfz-whatsapp-btn">
                            Join WhatsApp &rarr;
 </span>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Tab 3 Navigation */}
                  <div className="gfz-tab-nav">
                    <button
                      type="button"
                      onClick={() => setActiveTab("dates")}
                      className="btn btn-ghost btn-sm"
                    >
                      <span className="gfz-btn-text-full">&larr; Back: Dates &amp; Logistics</span>
                      <span className="gfz-btn-text-short">&larr; Back</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveTab("content")}
                      className="btn btn-ghost btn-sm"
                      style={{ color: "#b4f046", borderColor: "rgba(180, 240, 70, 0.28)" }}
                    >
                      <span className="gfz-btn-text-full">Next: Schedule &amp; Prizes &rarr;</span>
                      <span className="gfz-btn-text-short">Next: Schedule &rarr;</span>
                    </button>
                  </div>
                </div>
              )}

              {/* TAB 4: Schedule & Prizes */}
              {activeTab === "content" && (
                <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
                  {/* Schedule Editor */}
                  <div>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "8px" }}>
                      <label style={{ fontSize: "0.88rem", fontWeight: 700, color: "#f1f5f9" }}>
                        Event Rounds &amp; Milestones ({formData.schedule?.length || 0})
                      </label>
                      <button
                        type="button"
                        onClick={() => {
                          setFormData((prev) => ({
                            ...prev,
                            schedule: [
                              ...(prev.schedule || []),
                              { time: "Day 1 - 10:00 AM", title: "New Session / Milestone", speaker: "", description: "" },
                            ],
                          }));
                        }}
                        className="btn btn-ghost btn-sm"
                        style={{ fontSize: "0.75rem" }}
                      >
                        + Add Milestone
                      </button>
                    </div>

                    <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                      {(formData.schedule || []).map((item, idx) => (
                        <div key={idx} className="gfz-schedule-row">
                          <input
                            type="text"
                            value={item.time}
                            onChange={(e) => {
                              const val = e.target.value;
                              setFormData((prev) => {
                                const sched = [...(prev.schedule || [])];
                                sched[idx] = { ...sched[idx], time: val };
                                return { ...prev, schedule: sched };
                              });
                            }}
                            placeholder="Day 1 - 09:00 AM"
                            style={{ background: "#161b18", color: "#f1f5f9", border: "1px solid rgba(255,255,255,0.1)", borderRadius: "6px", padding: "6px 8px", fontSize: "0.78rem" }}
                          />
                          <input
                            type="text"
                            value={item.title}
                            onChange={(e) => {
                              const val = e.target.value;
                              setFormData((prev) => {
                                const sched = [...(prev.schedule || [])];
                                sched[idx] = { ...sched[idx], title: val };
                                return { ...prev, schedule: sched };
                              });
                            }}
                            placeholder="Milestone title"
                            style={{ background: "#161b18", color: "#f1f5f9", border: "1px solid rgba(255,255,255,0.1)", borderRadius: "6px", padding: "6px 8px", fontSize: "0.78rem" }}
                          />
                          <input
                            type="text"
                            value={item.speaker || ""}
                            onChange={(e) => {
                              const val = e.target.value;
                              setFormData((prev) => {
                                const sched = [...(prev.schedule || [])];
                                sched[idx] = { ...sched[idx], speaker: val };
                                return { ...prev, schedule: sched };
                              });
                            }}
                            placeholder="Speaker / Mentor"
                            style={{ background: "#161b18", color: "#f1f5f9", border: "1px solid rgba(255,255,255,0.1)", borderRadius: "6px", padding: "6px 8px", fontSize: "0.78rem" }}
                          />
                          <button
                            type="button"
                            onClick={() => {
                              setFormData((prev) => ({
                                ...prev,
                                schedule: (prev.schedule || []).filter((_, i) => i !== idx),
                              }));
                            }}
                            style={{ background: "transparent", border: "none", color: "#ef4444", cursor: "pointer", fontSize: "1rem" }}
                            title="Remove"
                          >
                            </button>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Prizes Editor */}
                  <div>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "8px" }}>
                      <label style={{ fontSize: "0.88rem", fontWeight: 700, color: "#f1f5f9" }}>
                        Prize Categories ({formData.prizes?.length || 0})
                      </label>
                      <button
                        type="button"
                        onClick={() => {
                          setFormData((prev) => ({
                            ...prev,
                            prizes: [
                              ...(prev.prizes || []),
                              { title: "Special Track Prize", amount: "₹25,000", description: "" },
                            ],
                          }));
                        }}
                        className="btn btn-ghost btn-sm"
                        style={{ fontSize: "0.75rem" }}
                      >
                        + Add Prize
                      </button>
                    </div>

                    <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                      {(formData.prizes || []).map((prize, idx) => (
                        <div key={idx} className="gfz-prize-row">
                          <input
                            type="text"
                            value={prize.title}
                            onChange={(e) => {
                              const val = e.target.value;
                              setFormData((prev) => {
                                const prz = [...(prev.prizes || [])];
                                prz[idx] = { ...prz[idx], title: val };
                                return { ...prev, prizes: prz };
                              });
                            }}
                            placeholder="e.g. 1st Place Winner"
                            style={{ background: "#161b18", color: "#f1f5f9", border: "1px solid rgba(255,255,255,0.1)", borderRadius: "6px", padding: "6px 8px", fontSize: "0.78rem" }}
                          />
                          <input
                            type="text"
                            value={prize.amount}
                            onChange={(e) => {
                              const val = e.target.value;
                              setFormData((prev) => {
                                const prz = [...(prev.prizes || [])];
                                prz[idx] = { ...prz[idx], amount: val };
                                return { ...prev, prizes: prz };
                              });
                            }}
                            placeholder="₹1,00,000"
                            style={{ background: "#161b18", color: "#f1f5f9", border: "1px solid rgba(255,255,255,0.1)", borderRadius: "6px", padding: "6px 8px", fontSize: "0.78rem" }}
                          />
                          <button
                            type="button"
                            onClick={() => {
                              setFormData((prev) => ({
                                ...prev,
                                prizes: (prev.prizes || []).filter((_, i) => i !== idx),
                              }));
                            }}
                            style={{ background: "transparent", border: "none", color: "#ef4444", cursor: "pointer", fontSize: "1rem" }}
                            title="Remove"
                          >
                            </button>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Problem Statements & Challenges Public Showcase Section */}
                  <div
                    style={{
                      background: "rgba(125, 211, 252, 0.05)",
                      border: "1px solid rgba(125, 211, 252, 0.28)",
                      borderRadius: "12px",
                      padding: "18px",
                      boxShadow: "0 4px 20px rgba(0, 0, 0, 0.25)",
                    }}
                  >
                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        flexWrap: "wrap",
                        gap: "12px",
                        marginBottom: formData.showProblemStatements !== false ? "14px" : "0",
                      }}
                    >
                      <div style={{ display: "flex", alignItems: "flex-start", gap: "12px" }}>
                        <div
                          style={{
                            width: "38px",
                            height: "38px",
                            borderRadius: "50%",
                            background: "rgba(125, 211, 252, 0.2)",
                            border: "1px solid rgba(125, 211, 252, 0.4)",
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                            fontSize: "1.2rem",
                            flexShrink: 0,
                          }}
                        >
                          </div>
                        <div>
                          <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                            <h4 style={{ color: "#f8fafc", fontSize: "0.95rem", fontWeight: 700, margin: 0 }}>
                              Official Problem Statements &amp; Challenges
                            </h4>
                            <span
                              style={{
                                fontSize: "0.72rem",
                                background: formData.showProblemStatements !== false ? "rgba(180, 240, 70, 0.18)" : "rgba(239, 68, 68, 0.18)",
                                color: formData.showProblemStatements !== false ? "#b4f046" : "#f87171",
                                border: `1px solid ${formData.showProblemStatements !== false ? "rgba(180, 240, 70, 0.4)" : "rgba(239, 68, 68, 0.4)"}`,
                                padding: "2px 8px",
                                borderRadius: "9999px",
                                fontWeight: 700,
                                letterSpacing: "0.03em",
                              }}
                            >
                              {formData.showProblemStatements !== false ? "● PUBLIC SHOWCASE ACTIVE" : "○ HIDDEN FROM PUBLIC"}
 </span>
                          </div>
                        </div>
                      </div>

                      {/* Toggle Controls: Public Page & Registration Form Dropdown */}
                      <div style={{ display: "flex", flexWrap: "wrap", gap: "8px", alignItems: "center" }}>
                        <label
                          style={{
                            display: "flex",
                            alignItems: "center",
                            gap: "8px",
                            cursor: "pointer",
                            padding: "7px 14px",
                            borderRadius: "8px",
                            background: formData.showProblemStatements !== false ? "rgba(125, 211, 252, 0.18)" : "rgba(255, 255, 255, 0.05)",
                            border: `1px solid ${formData.showProblemStatements !== false ? "rgba(125, 211, 252, 0.45)" : "rgba(255, 255, 255, 0.1)"}`,
                            transition: "all 0.15s ease",
                          }}
                        >
                          <input
                            type="checkbox"
                            checked={formData.showProblemStatements !== false}
                            onChange={(e) => {
                              const checked = e.target.checked;
                              setFormData((prev) => ({
                                ...prev,
                                showProblemStatements: checked,
                              }));
                            }}
                            style={{ width: "16px", height: "16px", accentColor: "#b4f046" }}
                          />
                          <span
                            style={{
                              fontSize: "0.82rem",
                              fontWeight: 700,
                              color: formData.showProblemStatements !== false ? "#b4f046" : "#94a3b8",
                            }}
                          >
                            {formData.showProblemStatements !== false ? "Show on Public Page: ON" : "Show on Public Page: OFF"}
 </span>
                        </label>

                        <label
                          style={{
                            display: "flex",
                            alignItems: "center",
                            gap: "8px",
                            cursor: "pointer",
                            padding: "7px 14px",
                            borderRadius: "8px",
                            background: formData.formConfig?.problemStatement?.enabled ? "rgba(125, 211, 252, 0.08)" : "rgba(255, 255, 255, 0.05)",
                            border: `1px solid ${formData.formConfig?.problemStatement?.enabled ? "rgba(125, 211, 252, 0.08)" : "rgba(255, 255, 255, 0.1)"}`,
                            transition: "all 0.15s ease",
                          }}
                          title="When enabled, participants can select a challenge from a dropdown during registration"
                        >
                          <input
                            type="checkbox"
                            checked={Boolean(formData.formConfig?.problemStatement?.enabled)}
                            onChange={(e) => {
                              const checked = e.target.checked;
                              setFormData((prev) => ({
                                ...prev,
                                formConfig: {
                                  ...prev.formConfig,
                                  problemStatement: {
                                    ...(prev.formConfig?.problemStatement || {
                                      required: false,
                                      label: "Declared Problem Statement / Challenge",
                                    }),
                                    enabled: checked,
                                  },
                                },
                              }));
                            }}
                            style={{ width: "16px", height: "16px", accentColor: "#b4f046" }}
                          />
                          <span
                            style={{
                              fontSize: "0.82rem",
                              fontWeight: 700,
                              color: formData.formConfig?.problemStatement?.enabled ? "#7dd3fc" : "#94a3b8",
                            }}
                          >
                            {formData.formConfig?.problemStatement?.enabled ? "Registration Form Dropdown: ON" : "Registration Form Dropdown: OFF"}
 </span>
                        </label>

                        {formData.formConfig?.problemStatement?.enabled && (
                          <label
                            style={{
                              display: "flex",
                              alignItems: "center",
                              gap: "6px",
                              cursor: "pointer",
                              padding: "6px 12px",
                              borderRadius: "8px",
                              background: formData.formConfig?.problemStatement?.required ? "rgba(231, 216, 168, 0.15)" : "rgba(255, 255, 255, 0.04)",
                              border: `1px solid ${formData.formConfig?.problemStatement?.required ? "rgba(231, 216, 168, 0.4)" : "rgba(255, 255, 255, 0.08)"}`,
                              fontSize: "0.78rem",
                              color: formData.formConfig?.problemStatement?.required ? "#e7d8a8" : "#94a3b8",
                              fontWeight: 600,
                            }}
                          >
                            <input
                              type="checkbox"
                              checked={Boolean(formData.formConfig?.problemStatement?.required)}
                              onChange={(e) => {
                                const checked = e.target.checked;
                                setFormData((prev) => ({
                                  ...prev,
                                  formConfig: {
                                    ...prev.formConfig,
                                    problemStatement: {
                                      ...prev.formConfig?.problemStatement,
                                      required: checked,
                                    },
                                  },
                                }));
                              }}
                              style={{ accentColor: "#e7d8a8" }}
                            />
                            <span>Required in Registration</span>
                          </label>
                        )}
                      </div>
                    </div>

                    {formData.showProblemStatements !== false && (
                      <div style={{ display: "flex", flexDirection: "column", gap: "12px", paddingTop: "14px", borderTop: "1px solid rgba(255, 255, 255, 0.08)" }}>
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "8px" }}>
                          <span style={{ fontSize: "0.8rem", color: "#cbd5e1", fontWeight: 600 }}>
 Declared Challenge Statements (One statement per line):
 </span>
                          <div style={{ display: "flex", gap: "8px" }}>
                            <button
                              type="button"
                              onClick={() => {
                                setProblemStatementsInput(DEFAULT_HACKATHON_PROBLEM_STATEMENTS.join("\n"));
                                setFormData((prev) => ({
                                  ...prev,
                                  showProblemStatements: true,
                                  formConfig: {
                                    ...prev.formConfig,
                                    problemStatement: {
                                      ...(prev.formConfig?.problemStatement || {
                                        required: false,
                                        label: "Declared Problem Statement / Challenge",
                                      }),
                                      enabled: true,
                                    },
                                  },
                                }));
                              }}
                              style={{
                                background: "rgba(125, 211, 252, 0.15)",
                                border: "1px solid rgba(125, 211, 252, 0.35)",
                                color: "#b4f046",
                                borderRadius: "6px",
                                padding: "4px 10px",
                                fontSize: "0.72rem",
                                cursor: "pointer",
                                fontWeight: 600,
                              }}
                            >
                              Load Sample Problem Statements
                            </button>
                            <button
                              type="button"
                              onClick={() => setProblemStatementsInput("")}
                              style={{
                                background: "rgba(239, 68, 68, 0.1)",
                                border: "1px solid rgba(239, 68, 68, 0.3)",
                                color: "#f87171",
                                borderRadius: "6px",
                                padding: "4px 10px",
                                fontSize: "0.72rem",
                                cursor: "pointer",
                                fontWeight: 600,
                              }}
                            >
                              Clear
                            </button>
                          </div>
                        </div>

                        <textarea
                          rows={7}
                          value={problemStatementsInput}
                          onChange={(e) => setProblemStatementsInput(e.target.value)}
                          placeholder={`Enter each problem statement on a new line:
PS01: Real-Time Disaster Response Coordination & Geospatial Dispatch Platform
PS02: Decentralized Verifiable Credentials for Academic & Medical Records
PS03: High-Concurrency Real-Time Fraud & Anomaly Detection Pipeline
PS04: Precision Agriculture Supply Chain & Predictive Analytics Platform`}
                          style={{
                            width: "100%",
                            background: "#161b18",
                            color: "#f1f5f9",
                            border: "1px solid rgba(255, 255, 255, 0.14)",
                            borderRadius: "8px",
                            padding: "12px 14px",
                            fontSize: "0.82rem",
                            lineHeight: 1.6,
                            fontFamily: "inherit",
                          }}
                        />

                        {/* Live Badges Preview of declared challenges */}
                        {(() => {
                          const statements = problemStatementsInput
                            .split(/\r?\n/)
                            .map((l) => l.trim())
                            .filter(Boolean);
                          if (statements.length === 0) return null;
                          return (
                            <div style={{ background: "rgba(22, 27, 24, 0.68)", border: "1px solid rgba(125, 211, 252, 0.2)", borderRadius: "8px", padding: "10px 12px" }}>
                              <div style={{ fontSize: "0.74rem", fontWeight: 700, color: "#b4f046", marginBottom: "6px", display: "flex", alignItems: "center", gap: "6px" }}>
                                <span>Live Showcase Preview ({statements.length} challenges):</span>
                              </div>
                              <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                                {statements.map((s, idx) => {
                                  const m = s.match(/^([^:]+):\s*(.*)$/);
                                  const code = m ? m[1].trim() : `CHALLENGE #${String(idx + 1).padStart(2, "0")}`;
                                  const text = m ? m[2].trim() : s;
                                  return (
                                    <div key={idx} style={{ display: "flex", alignItems: "flex-start", gap: "8px", fontSize: "0.76rem" }}>
                                      <span style={{ background: "rgba(180, 240, 70, 0.18)", color: "#b4f046", border: "1px solid rgba(180, 240, 70, 0.36)", borderRadius: "4px", padding: "1px 6px", fontWeight: 700, flexShrink: 0 }}>
                                        {code}
 </span>
                                      <span style={{ color: "#e2e8f0", lineHeight: 1.4 }}>{text}</span>
                                    </div>
                                  );
                                })}
                              </div>
                            </div>
                          );
                        })()}

                        <div style={{ display: "flex", justifyContent: "flex-end", alignItems: "center", fontSize: "0.72rem", color: "#94a3b8" }}>
                          <span style={{ color: "#b4f046", fontWeight: 700 }}>
                            {problemStatementsInput.split(/\r?\n/).filter((l) => l.trim().length > 0).length} challenge(s) declared
 </span>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Tab 4 Navigation */}
                  <div className="gfz-tab-nav">
                    <button
                      type="button"
                      onClick={() => setActiveTab("fields")}
                      className="btn btn-ghost btn-sm"
                    >
                      <span className="gfz-btn-text-full">&larr; Back: Form Fields</span>
                      <span className="gfz-btn-text-short">&larr; Back</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveTab("rules")}
                      className="btn btn-ghost btn-sm"
                      style={{ color: "#e7d8a8", borderColor: "rgba(231, 216, 168, 0.3)" }}
                    >
                      <span className="gfz-btn-text-full">Next: Rules &amp; Guidelines &rarr;</span>
                      <span className="gfz-btn-text-short">Next: Rules &rarr;</span>
                    </button>
                  </div>
                </div>
              )}

              {/* TAB 5: Rules & Guidelines Editor */}
              {activeTab === "rules" && (
                <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
                  {/* Top Bar with actions & presets */}
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      flexWrap: "wrap",
                      gap: "10px",
                      background: "rgba(231, 216, 168, 0.08)",
                      padding: "12px 14px",
                      borderRadius: "10px",
                      border: "1px solid rgba(231, 216, 168, 0.25)",
                    }}
                  >
                    <div>
                      <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                        <span style={{ fontSize: "1.2rem" }}></span>
                        <strong style={{ fontSize: "0.92rem", color: "#f8fafc" }}>
                          Event Rules &amp; Code of Conduct
 </strong>
                        <span style={{ fontSize: "0.75rem", background: "rgba(231, 216, 168, 0.25)", color: "#e7d8a8", padding: "2px 8px", borderRadius: "9999px", fontWeight: 700 }}>
                          {(formData.rules || []).length} Rule{(formData.rules || []).length === 1 ? "" : "s"}
 </span>
                      </div>
                    </div>

                    <div style={{ display: "flex", gap: "8px", flexWrap: "wrap", alignItems: "center" }}>
                      <button
                        type="button"
                        onClick={() => {
                          setFormData((prev) => ({
                            ...prev,
                            rules: [
                              ...(prev.rules || []),
                              "New rule or guideline statement...",
                            ],
                          }));
                        }}
                        className="btn btn-primary btn-sm"
                        style={{ fontSize: "0.76rem", fontWeight: 700 }}
                      >
                        + Add Rule
                      </button>

                      <button
                        type="button"
                        onClick={() => setShowRulesBulk((prev) => !prev)}
                        className="btn btn-ghost btn-sm"
                        style={{ fontSize: "0.76rem" }}
                      >
                        {showRulesBulk ? "Close Bulk Paste" : "Paste Multiple"}
                      </button>

                      <div style={{ display: "flex", gap: "4px" }}>
                        <button
                          type="button"
                          onClick={() => {
                            const applyHackathonPreset = () => {
                              setFormData((prev) => ({
                                ...prev,
                                rules: [
                                  "All code, designs, and prototypes must be developed exclusively within the official hackathon duration.",
                                  "Teams can consist of 1 to 4 members. Cross-college and cross-organization collaborations are welcomed.",
                                  "Use of open-source libraries, publicly available APIs, and pre-trained models is permitted with proper attribution.",
                                  "Plagiarism or submission of pre-built commercial products will lead to immediate disqualification.",
                                  "All participants must adhere to the Events Code of Conduct, maintaining a respectful and inclusive environment.",
                                  "Final projects must be submitted before the countdown deadline with a working demo, GitHub repository link, and pitch presentation.",
                                ],
                              }));
                            };

                            if ((formData.rules || []).length > 0) {
                              setConfirmDialog({
                                isOpen: true,
                                title: "Replace Current Rules?",
                                subtitle: "Apply Standard Hackathon Presets",
                                badge: "PRESET OVERWRITE",
                                badgeVariant: "warning",
                                details: [
                                  { label: "Current Rule Count", value: `${(formData.rules || []).length} rules configured` },
                                  { label: "New Preset", value: "Standard Hackathon Guidelines (6 rules)" },
                                ],
                                warningText: "This will overwrite your existing rule list with the standard hackathon preset template.",
                                confirmText: "Apply Hackathon Presets",
                                cancelText: "Keep Existing Rules",
                                confirmVariant: "warning",
                                onConfirm: () => {
                                  applyHackathonPreset();
                                  setConfirmDialog((prev) => ({ ...prev, isOpen: false }));
                                },
                              });
                            } else {
                              applyHackathonPreset();
                            }
                          }}
                          className="btn btn-ghost btn-sm"
                          style={{ fontSize: "0.72rem", borderColor: "rgba(180, 240, 70, 0.28)", color: "#b4f046" }}
                          title="Load pre-built hackathon rule templates"
                        >
                          Hackathon Presets
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            const applyWorkshopPreset = () => {
                              setFormData((prev) => ({
                                ...prev,
                                rules: [
                                  "Participants must bring their own laptops with necessary developer tooling and prerequisites installed.",
                                  "Active participation and completion of hands-on sprint exercises is required for certificate eligibility.",
                                  "Recording or redistributing workshop curriculum without prior organizer consent is prohibited.",
                                  "Maintain professional decorum in live Q&A sessions and break-out collaborative channels.",
                                ],
                              }));
                            };

                            if ((formData.rules || []).length > 0) {
                              setConfirmDialog({
                                isOpen: true,
                                title: "Replace Current Rules?",
                                subtitle: "Apply Standard Workshop Presets",
                                badge: "PRESET OVERWRITE",
                                badgeVariant: "warning",
                                details: [
                                  { label: "Current Rule Count", value: `${(formData.rules || []).length} rules configured` },
                                  { label: "New Preset", value: "Standard Workshop Guidelines (4 rules)" },
                                ],
                                warningText: "This will overwrite your existing rule list with the standard workshop preset template.",
                                confirmText: "Apply Workshop Presets",
                                cancelText: "Keep Existing Rules",
                                confirmVariant: "warning",
                                onConfirm: () => {
                                  applyWorkshopPreset();
                                  setConfirmDialog((prev) => ({ ...prev, isOpen: false }));
                                },
                              });
                            } else {
                              applyWorkshopPreset();
                            }
                          }}
                          className="btn btn-ghost btn-sm"
                          style={{ fontSize: "0.72rem", borderColor: "rgba(180, 240, 70, 0.3)", color: "#b4f046" }}
                          title="Load pre-built workshop rule templates"
                        >
                          Workshop Presets
                        </button>
                      </div>

                      {(formData.rules || []).length > 0 && (
                        <button
                          type="button"
                          onClick={() => {
                            setConfirmDialog({
                              isOpen: true,
                              title: "Clear All Rules?",
                              subtitle: "Remove all rules from this event draft",
                              badge: "CLEAR ALL",
                              badgeVariant: "danger",
                              details: [
                                { label: "Rules to Remove", value: `${(formData.rules || []).length} rules` },
                              ],
                              warningText: "This will remove all currently listed rules from this event draft.",
                              confirmText: "Clear All Rules",
                              cancelText: "Cancel",
                              confirmVariant: "danger",
                              onConfirm: () => {
                                setFormData((prev) => ({ ...prev, rules: [] }));
                                setConfirmDialog((prev) => ({ ...prev, isOpen: false }));
                              },
                            });
                          }}
                          className="btn btn-ghost btn-sm"
                          style={{ fontSize: "0.72rem", color: "#f87171", borderColor: "rgba(239, 68, 68, 0.25)" }}
                        >
                          Clear
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Bulk Import Drawer */}
                  {showRulesBulk && (
                    <div style={{ background: "rgba(22, 27, 24, 0.85)", border: "1px dashed rgba(231, 216, 168, 0.4)", borderRadius: "10px", padding: "12px 14px" }}>
                      <label style={{ display: "block", fontSize: "0.8rem", color: "#e7d8a8", fontWeight: 700, marginBottom: "4px" }}>
                        Paste Multiple Rules (One rule per line):
                      </label>
                      <textarea
                        rows={4}
                        value={rulesBulkInput}
                        onChange={(e) => setRulesBulkInput(e.target.value)}
                        placeholder={`Paste rules here, each line will become a bullet rule:\n- Code must be built during hackathon\n- Teams of 1 to 4 allowed\n- Respect code of conduct`}
                        style={{ width: "100%", background: "#161b18", color: "#f1f5f9", border: "1px solid rgba(255,255,255,0.12)", borderRadius: "6px", padding: "8px", fontSize: "0.8rem", resize: "vertical" }}
                      />
                      <div style={{ display: "flex", gap: "8px", marginTop: "8px" }}>
                        <button
                          type="button"
                          onClick={() => {
                            const lines = rulesBulkInput
                              .split("\n")
                              .map((l) => l.replace(/^[-*•\d.]+\s*/, "").trim())
                              .filter(Boolean);
                            if (lines.length === 0) return;
                            setFormData((prev) => ({
                              ...prev,
                              rules: [...(prev.rules || []), ...lines],
                            }));
                            setRulesBulkInput("");
                            setShowRulesBulk(false);
                          }}
                          className="btn btn-primary btn-sm"
                          style={{ fontSize: "0.75rem" }}
                        >
                          Append to Rules List
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            const lines = rulesBulkInput
                              .split("\n")
                              .map((l) => l.replace(/^[-*•\d.]+\s*/, "").trim())
                              .filter(Boolean);
                            if (lines.length === 0) return;
                            setFormData((prev) => ({
                              ...prev,
                              rules: lines,
                            }));
                            setRulesBulkInput("");
                            setShowRulesBulk(false);
                          }}
                          className="btn btn-ghost btn-sm"
                          style={{ fontSize: "0.75rem", color: "#e7d8a8" }}
                        >
                          Replace Entire Rules List
                        </button>
                        <button
                          type="button"
                          onClick={() => setShowRulesBulk(false)}
                          className="btn btn-ghost btn-sm"
                          style={{ fontSize: "0.75rem" }}
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Rules Items List */}
                  {(formData.rules || []).length === 0 ? (
                    <div
                      style={{
                        padding: "2.5rem 1rem",
                        textAlign: "center",
                        border: "1px dashed rgba(255, 255, 255, 0.12)",
                        borderRadius: "12px",
                        background: "rgba(22, 27, 24, 0.48)",
                      }}
                    >
                      
                      <strong style={{ fontSize: "0.95rem", color: "#f8fafc", display: "block", marginBottom: "4px" }}>
                        No Custom Rules Configured
 </strong>
                      <p style={{ fontSize: "0.82rem", color: "#94a3b8", maxWidth: "420px", margin: "0 auto 1rem" }}>
                        Add custom guidelines for this event, or use the one-click presets above to populate standard hackathon or workshop rules.
                      </p>
                      <button
                        type="button"
                        onClick={() => {
                          setFormData((prev) => ({
                            ...prev,
                            rules: [
                              "All code and prototypes must be developed within the official event duration.",
                              "Teams can consist of 1 to 4 members. Cross-college collaborations are encouraged.",
                              "Respect all participants and community mentors following the Code of Conduct.",
                            ],
                          }));
                        }}
                        className="btn btn-primary btn-sm"
                      >
                        + Add Default Rule Set
                      </button>
                    </div>
                  ) : (
                    <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                      {(formData.rules || []).map((ruleText, idx) => (
                        <div
                          key={idx}
                          style={{
                            display: "flex",
                            alignItems: "flex-start",
                            gap: "8px",
                            background: "rgba(255,255,255,0.03)",
                            border: "1px solid rgba(255,255,255,0.08)",
                            borderRadius: "10px",
                            padding: "8px 12px",
                            transition: "all 0.15s ease",
                          }}
                        >
                          {/* Number & reorder controls */}
                          <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "2px", flexShrink: 0, marginTop: "2px" }}>
                            <span style={{ fontSize: "0.72rem", fontWeight: 800, color: "#e7d8a8", background: "rgba(231, 216, 168, 0.2)", padding: "2px 6px", borderRadius: "4px" }}>
                              #{idx + 1}
 </span>
                            <div style={{ display: "flex", gap: "2px", marginTop: "2px" }}>
                              <button
                                type="button"
                                disabled={idx === 0}
                                onClick={() => {
                                  if (idx === 0) return;
                                  setFormData((prev) => {
                                    const next = [...(prev.rules || [])];
                                    const temp = next[idx - 1];
                                    next[idx - 1] = next[idx];
                                    next[idx] = temp;
                                    return { ...prev, rules: next };
                                  });
                                }}
                                style={{
                                  background: "none",
                                  border: "none",
                                  color: idx === 0 ? "#475569" : "#94a3b8",
                                  cursor: idx === 0 ? "default" : "pointer",
                                  fontSize: "0.75rem",
                                  padding: "1px 3px",
                                }}
                                title="Move rule up"
                              >
                                ▲
                              </button>
                              <button
                                type="button"
                                disabled={idx === (formData.rules || []).length - 1}
                                onClick={() => {
                                  if (idx >= (formData.rules || []).length - 1) return;
                                  setFormData((prev) => {
                                    const next = [...(prev.rules || [])];
                                    const temp = next[idx + 1];
                                    next[idx + 1] = next[idx];
                                    next[idx] = temp;
                                    return { ...prev, rules: next };
                                  });
                                }}
                                style={{
                                  background: "none",
                                  border: "none",
                                  color: idx === (formData.rules || []).length - 1 ? "#475569" : "#94a3b8",
                                  cursor: idx === (formData.rules || []).length - 1 ? "default" : "pointer",
                                  fontSize: "0.75rem",
                                  padding: "1px 3px",
                                }}
                                title="Move rule down"
                              >
                                ▼
                              </button>
                            </div>
                          </div>

                          {/* Rule editable textarea */}
                          <textarea
                            rows={2}
                            value={ruleText}
                            onChange={(e) => {
                              const val = e.target.value;
                              setFormData((prev) => {
                                const next = [...(prev.rules || [])];
                                next[idx] = val;
                                return { ...prev, rules: next };
                              });
                            }}
                            placeholder="Enter rule or guideline..."
                            style={{
                              flex: 1,
                              background: "#161b18",
                              color: "#f1f5f9",
                              border: "1px solid rgba(255,255,255,0.1)",
                              borderRadius: "6px",
                              padding: "8px 10px",
                              fontSize: "0.82rem",
                              lineHeight: 1.45,
                              resize: "vertical",
                            }}
                          />

                          {/* Delete rule button */}
                          <button
                            type="button"
                            onClick={() => {
                              setFormData((prev) => ({
                                ...prev,
                                rules: (prev.rules || []).filter((_, i) => i !== idx),
                              }));
                            }}
                            style={{
                              background: "transparent",
                              border: "none",
                              color: "#ef4444",
                              cursor: "pointer",
                              fontSize: "1.1rem",
                              padding: "4px 6px",
                              borderRadius: "4px",
                              marginTop: "2px",
                              flexShrink: 0,
                            }}
                            title="Remove this rule"
                          >
                            </button>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Public Site Live Preview */}
                  {(formData.rules || []).length > 0 && (
                    <div style={{ marginTop: "8px", background: "rgba(22, 27, 24, 0.56)", border: "1px solid rgba(255, 255, 255, 0.08)", borderRadius: "12px", padding: "14px 16px" }}>
                      <div style={{ display: "flex", alignItems: "center", gap: "6px", marginBottom: "8px" }}>
                        <span style={{ fontSize: "0.74rem", textTransform: "uppercase", letterSpacing: "0.06em", color: "#b4f046", fontWeight: 700 }}>
                          Live Preview for Participants
 </span>
                      </div>
                      <ul style={{ paddingLeft: "1.2rem", color: "#cbd5e1", fontSize: "0.82rem", lineHeight: 1.7, margin: 0 }}>
                        {(formData.rules || []).map((r, i) => (
                          <li key={i}>{r}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {/* Tab 5 Navigation */}
                  <div className="gfz-tab-nav">
                    <button
                      type="button"
                      onClick={() => setActiveTab("content")}
                      className="btn btn-ghost btn-sm"
                    >
                      <span className="gfz-btn-text-full">&larr; Back: Schedule &amp; Prizes</span>
                      <span className="gfz-btn-text-short">&larr; Back</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveTab("winners")}
                      className="btn btn-ghost btn-sm"
                      style={{ color: "#e7d8a8", borderColor: "rgba(231, 216, 168, 0.3)" }}
                    >
                      <span className="gfz-btn-text-full">Next: Winners &amp; Gallery &rarr;</span>
                      <span className="gfz-btn-text-short">Next: Winners &rarr;</span>
                    </button>
                  </div>
                </div>
              )}

              {/* TAB 6: Winner Teams & Cloudflare R2 Photos */}
              {activeTab === "winners" && (
                <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
                  {/* Top Bar with actions */}
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "10px", background: "rgba(231, 216, 168, 0.08)", padding: "12px 14px", borderRadius: "10px", border: "1px solid rgba(231, 216, 168, 0.25)" }}>
                    <div>
                      <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                        
                        <strong style={{ fontSize: "0.98rem", color: "#e7d8a8" }}>
                          Hall of Champions &amp; Winner Teams ({(formData.winners || []).length})
 </strong>
                      </div>
                    </div>

                    <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
                      <button
                        type="button"
                        onClick={handleAddTop3WinnersPreset}
                        className="btn btn-ghost btn-sm"
                        style={{ fontSize: "0.75rem", borderColor: "rgba(231, 216, 168, 0.35)", color: "#e7d8a8" }}
                        title="Quickly fill 1st, 2nd, and 3rd place templates"
                      >
                        Preset Top 3
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setFormData((prev) => ({
                            ...prev,
                            winners: [
                              ...(prev.winners || []),
                              {
                                rank: `${(prev.winners || []).length + 1}${
                                  (prev.winners || []).length === 0
                                    ? "st Place (Grand Champion)"
                                    : (prev.winners || []).length === 1
                                    ? "nd Place (1st Runner Up)"
                                    : (prev.winners || []).length === 2
                                    ? "rd Place (2nd Runner Up)"
                                    : "th Place"
                                }`,
                                teamName: "",
                                badge: (prev.winners || []).length === 0 ? "Grand Champion" : "",
                                prizeWon: "",
                                projectTitle: "",
                                projectDescription: "",
                                members: "",
                                images: [],
                                demoUrl: "",
                                githubUrl: "",
                              },
                            ],
                          }));
                        }}
                        className="btn btn-primary btn-sm"
                        style={{ fontSize: "0.78rem", background: "#e7d8a8", borderColor: "#e7d8a8", color: "#141916", fontWeight: 700 }}
                      >
                        + Add Winner Team
                      </button>
                    </div>
                  </div>

                  {/* Upload feedback banners */}
                  {uploadSuccessMessage && (
                    <div style={{ padding: "10px 14px", borderRadius: "8px", background: "rgba(180, 240, 70, 0.16)", border: "1px solid rgba(180, 240, 70, 0.35)", color: "#b4f046", fontSize: "0.82rem", display: "flex", alignItems: "center", gap: "8px" }}>
                      
                      <span>{uploadSuccessMessage}</span>
                    </div>
                  )}
                  {uploadError && (
                    <div style={{ padding: "10px 14px", borderRadius: "8px", background: "rgba(239, 68, 68, 0.16)", border: "1px solid rgba(239, 68, 68, 0.35)", color: "#fca5a5", fontSize: "0.82rem", display: "flex", alignItems: "center", gap: "8px" }}>
                      
                      <span>{uploadError}</span>
                    </div>
                  )}

                  {/* Empty State */}
                  {(formData.winners || []).length === 0 ? (
                    <div style={{ textAlign: "center", padding: "3rem 1.5rem", background: "rgba(22, 27, 24, 0.56)", borderRadius: "14px", border: "1px dashed rgba(231, 216, 168, 0.3)" }}>
                      
                      <h4 style={{ color: "#f8fafc", fontSize: "1.1rem", fontWeight: 700, marginBottom: "16px" }}>
                        No Winner Teams Added Yet
                      </h4>
                      <button
                        type="button"
                        onClick={() => {
                          setFormData((prev) => ({
                            ...prev,
                            winners: [
                              {
                                rank: "1st Place (Grand Champion)",
                                teamName: "",
                                badge: "Grand Champion",
                                prizeWon: "",
                                projectTitle: "",
                                projectDescription: "",
                                members: "",
                                images: [],
                                demoUrl: "",
                                githubUrl: "",
                              },
                            ],
                          }));
                        }}
                        className="btn btn-primary btn-sm"
                        style={{ background: "#e7d8a8", borderColor: "#e7d8a8", color: "#141916", fontWeight: 700 }}
                      >
                        + Add 1st Place Winner Team
                      </button>
                    </div>
                  ) : (
                    <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
                      {(formData.winners || []).map((winner, winnerIdx) => (
                        <div
                          key={winnerIdx}
                          style={{
                            background: "rgba(22, 27, 24, 0.85)",
                            border: winnerIdx === 0 ? "1px solid rgba(231, 216, 168, 0.45)" : "1px solid rgba(255, 255, 255, 0.1)",
                            borderRadius: "14px",
                            padding: "16px",
                            display: "flex",
                            flexDirection: "column",
                            gap: "12px",
                            boxShadow: winnerIdx === 0 ? "0 0 20px rgba(231, 216, 168, 0.1)" : "none",
                          }}
                        >
                          {/* Card Header */}
                          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", borderBottom: "1px solid rgba(255,255,255,0.06)", paddingBottom: "10px" }}>
                            <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                              <span style={{ fontSize: "0.75rem", fontWeight: 800, padding: "2px 8px", borderRadius: "6px", background: winnerIdx === 0 ? "rgba(231, 216, 168, 0.2)" : "rgba(255, 255, 255, 0.1)", color: winnerIdx === 0 ? "#e7d8a8" : "#cbd5e1" }}>
                                #{winnerIdx + 1}
 </span>
                              <strong style={{ fontSize: "0.92rem", color: "#f8fafc" }}>
                                {winner.teamName || "(Enter Winner Team Name)"}
 </strong>
                              {winner.rank && (
                                <span style={{ fontSize: "0.75rem", color: "#b4f046", background: "rgba(180, 240, 70, 0.1)", padding: "1px 6px", borderRadius: "4px" }}>
                                  {winner.rank}
 </span>
                              )}
                            </div>

                            <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                              {winnerIdx > 0 && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setFormData((prev) => {
                                      const arr = [...(prev.winners || [])];
                                      const temp = arr[winnerIdx - 1];
                                      arr[winnerIdx - 1] = arr[winnerIdx];
                                      arr[winnerIdx] = temp;
                                      return { ...prev, winners: arr };
                                    });
                                  }}
                                  className="btn btn-ghost btn-sm"
                                  style={{ padding: "2px 8px", fontSize: "0.72rem" }}
                                  title="Move Up"
                                >
                                  ▲
                                </button>
                              )}
                              {winnerIdx < (formData.winners || []).length - 1 && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setFormData((prev) => {
                                      const arr = [...(prev.winners || [])];
                                      const temp = arr[winnerIdx + 1];
                                      arr[winnerIdx + 1] = arr[winnerIdx];
                                      arr[winnerIdx] = temp;
                                      return { ...prev, winners: arr };
                                    });
                                  }}
                                  className="btn btn-ghost btn-sm"
                                  style={{ padding: "2px 8px", fontSize: "0.72rem" }}
                                  title="Move Down"
                                >
                                  ▼
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => {
                                  setFormData((prev) => ({
                                    ...prev,
                                    winners: (prev.winners || []).filter((_, i) => i !== winnerIdx),
                                  }));
                                }}
                                style={{ background: "transparent", border: "none", color: "#ef4444", cursor: "pointer", fontSize: "0.8rem", padding: "4px 8px" }}
                                title="Remove Winner Team"
                              >
                                Remove
                              </button>
                            </div>
                          </div>

                          {/* Row 1: Rank / Place & Badge */}
                          <div className="gfz-grid-2">
                            <div>
                              <label style={{ display: "block", fontSize: "0.76rem", color: "#cbd5e1", marginBottom: "3px", fontWeight: 600 }}>
                                Award / Rank Place *
                              </label>
                              <input
                                list={`rank-suggestions-${winnerIdx}`}
                                type="text"
                                value={winner.rank}
                                onChange={(e) => {
                                  const val = e.target.value;
                                  setFormData((prev) => {
                                    const next = [...(prev.winners || [])];
                                    next[winnerIdx] = { ...next[winnerIdx], rank: val };
                                    return { ...prev, winners: next };
                                  });
                                }}
                                placeholder="e.g. 1st Place (Grand Champion)"
                                style={{ width: "100%", background: "#161b18", color: "#f1f5f9", border: "1px solid rgba(255,255,255,0.12)", borderRadius: "6px", padding: "6px 10px", fontSize: "0.82rem" }}
                              />
                              <datalist id={`rank-suggestions-${winnerIdx}`}>
                                <option value="1st Place (Grand Champion)" />
                                <option value="2nd Place (1st Runner Up)" />
                                <option value="3rd Place (2nd Runner Up)" />
                                <option value="Best Deep-Tech / Systems Innovation" />
                                <option value="Best AI & Machine Learning Project" />
                                <option value="Best UI/UX & Web Prototype" />
                                <option value="Special Jury Commendation" />
                                <option value="People's Choice Award" />
                              </datalist>
                            </div>

                            <div>
                              <label style={{ display: "block", fontSize: "0.76rem", color: "#cbd5e1", marginBottom: "3px", fontWeight: 600 }}>
                                Badge Tag (Optional)
                              </label>
                              <input
                                type="text"
                                value={winner.badge || ""}
                                onChange={(e) => {
                                  const val = e.target.value;
                                  setFormData((prev) => {
                                    const next = [...(prev.winners || [])];
                                    next[winnerIdx] = { ...next[winnerIdx], badge: val };
                                    return { ...prev, winners: next };
                                  });
                                }}
                                placeholder="e.g. Grand Champion, Gold Medal, Best Architecture"
                                style={{ width: "100%", background: "#161b18", color: "#f1f5f9", border: "1px solid rgba(255,255,255,0.12)", borderRadius: "6px", padding: "6px 10px", fontSize: "0.82rem" }}
                              />
                            </div>
                          </div>

                          {/* Row 2: Team Name * & Prize Won */}
                          <div className="gfz-grid-2">
                            <div>
                              <label style={{ display: "block", fontSize: "0.76rem", color: "#cbd5e1", marginBottom: "3px", fontWeight: 600 }}>
                                Winner Team Name *
                              </label>
                              <input
                                type="text"
                                value={winner.teamName}
                                onChange={(e) => {
                                  const val = e.target.value;
                                  setFormData((prev) => {
                                    const next = [...(prev.winners || [])];
                                    next[winnerIdx] = { ...next[winnerIdx], teamName: val };
                                    return { ...prev, winners: next };
                                  });
                                }}
                                placeholder="e.g. Team QuantumEdge"
                                style={{ width: "100%", background: "#161b18", color: "#f1f5f9", border: "1px solid rgba(255,255,255,0.12)", borderRadius: "6px", padding: "6px 10px", fontSize: "0.82rem" }}
                              />
                            </div>

                            <div>
                              <label style={{ display: "block", fontSize: "0.76rem", color: "#cbd5e1", marginBottom: "3px", fontWeight: 600 }}>
                                Prize / Award Won
                              </label>
                              <input
                                type="text"
                                value={winner.prizeWon || ""}
                                onChange={(e) => {
                                  const val = e.target.value;
                                  setFormData((prev) => {
                                    const next = [...(prev.winners || [])];
                                    next[winnerIdx] = { ...next[winnerIdx], prizeWon: val };
                                    return { ...prev, winners: next };
                                  });
                                }}
                                placeholder="e.g. ₹1,25,000 + Incubation & Cloud Credits"
                                style={{ width: "100%", background: "#161b18", color: "#f1f5f9", border: "1px solid rgba(255,255,255,0.12)", borderRadius: "6px", padding: "6px 10px", fontSize: "0.82rem" }}
                              />
                            </div>
                          </div>

                          {/* Row 3: Project Title & Team Members */}
                          <div className="gfz-grid-2">
                            <div>
                              <label style={{ display: "block", fontSize: "0.76rem", color: "#cbd5e1", marginBottom: "3px", fontWeight: 600 }}>
                                Project Title / Prototype Name
                              </label>
                              <input
                                type="text"
                                value={winner.projectTitle || ""}
                                onChange={(e) => {
                                  const val = e.target.value;
                                  setFormData((prev) => {
                                    const next = [...(prev.winners || [])];
                                    next[winnerIdx] = { ...next[winnerIdx], projectTitle: val };
                                    return { ...prev, winners: next };
                                  });
                                }}
                                placeholder="e.g. NeuroCloud: Autonomous Incident Response Platform"
                                style={{ width: "100%", background: "#161b18", color: "#f1f5f9", border: "1px solid rgba(255,255,255,0.12)", borderRadius: "6px", padding: "6px 10px", fontSize: "0.82rem" }}
                              />
                            </div>

                            <div>
                              <label style={{ display: "block", fontSize: "0.76rem", color: "#cbd5e1", marginBottom: "3px", fontWeight: 600 }}>
                                Team Members (USN / Names)
                              </label>
                              <input
                                type="text"
                                value={winner.members || ""}
                                onChange={(e) => {
                                  const val = e.target.value;
                                  setFormData((prev) => {
                                    const next = [...(prev.winners || [])];
                                    next[winnerIdx] = { ...next[winnerIdx], members: val };
                                    return { ...prev, winners: next };
                                  });
                                }}
                                placeholder="e.g. Alex Carter (Lead - 1RV22CS001), Priya Sharma, Michael Chen"
                                style={{ width: "100%", background: "#161b18", color: "#f1f5f9", border: "1px solid rgba(255,255,255,0.12)", borderRadius: "6px", padding: "6px 10px", fontSize: "0.82rem" }}
                              />
                            </div>
                          </div>

                          {/* Row 4: Project Description */}
                          <div>
                            <label style={{ display: "block", fontSize: "0.76rem", color: "#cbd5e1", marginBottom: "3px", fontWeight: 600 }}>
                              Project Synopsis / Breakthrough Description
                            </label>
                            <textarea
                              rows={2}
                              value={winner.projectDescription || ""}
                              onChange={(e) => {
                                const val = e.target.value;
                                setFormData((prev) => {
                                  const next = [...(prev.winners || [])];
                                  next[winnerIdx] = { ...next[winnerIdx], projectDescription: val };
                                  return { ...prev, winners: next };
                                });
                              }}
                              placeholder="Describe what the team built, why the judges awarded them, key technical feats, or prototype highlights..."
                              style={{ width: "100%", background: "#161b18", color: "#f1f5f9", border: "1px solid rgba(255,255,255,0.12)", borderRadius: "6px", padding: "6px 10px", fontSize: "0.82rem", resize: "vertical" }}
                            />
                          </div>

                          {/* Row 5: Demo URL & GitHub Code Repository */}
                          <div className="gfz-grid-2">
                            <div>
                              <label style={{ display: "block", fontSize: "0.76rem", color: "#cbd5e1", marginBottom: "3px", fontWeight: 600 }}>
                                Live Prototype / Demo URL (Optional)
                              </label>
                              <input
                                type="url"
                                value={winner.demoUrl || ""}
                                onChange={(e) => {
                                  const val = e.target.value;
                                  setFormData((prev) => {
                                    const next = [...(prev.winners || [])];
                                    next[winnerIdx] = { ...next[winnerIdx], demoUrl: val };
                                    return { ...prev, winners: next };
                                  });
                                }}
                                placeholder="https://demo.project.com"
                                style={{ width: "100%", background: "#161b18", color: "#f1f5f9", border: "1px solid rgba(255,255,255,0.12)", borderRadius: "6px", padding: "6px 10px", fontSize: "0.82rem" }}
                              />
                            </div>

                            <div>
                              <label style={{ display: "block", fontSize: "0.76rem", color: "#cbd5e1", marginBottom: "3px", fontWeight: 600 }}>
                                GitHub / Code Repository (Optional)
                              </label>
                              <input
                                type="url"
                                value={winner.githubUrl || ""}
                                onChange={(e) => {
                                  const val = e.target.value;
                                  setFormData((prev) => {
                                    const next = [...(prev.winners || [])];
                                    next[winnerIdx] = { ...next[winnerIdx], githubUrl: val };
                                    return { ...prev, winners: next };
                                  });
                                }}
                                placeholder="https://github.com/events"
                                style={{ width: "100%", background: "#161b18", color: "#f1f5f9", border: "1px solid rgba(255,255,255,0.12)", borderRadius: "6px", padding: "6px 10px", fontSize: "0.82rem" }}
                              />
                            </div>
                          </div>

                          {/* ============================================================== */}
                          {/* CLOUDFLARE R2 UPLOAD BOX: SINGLE & MULTIPLE IMAGES             */}
                          {/* ============================================================== */}
                          <div
                            style={{
                              background: "rgba(8, 14, 28, 0.75)",
                              border: "2px dashed rgba(180, 240, 70, 0.36)",
                              borderRadius: "12px",
                              padding: "14px",
                              display: "flex",
                              flexDirection: "column",
                              gap: "10px",
                            }}
                          >
                            <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                              <span style={{ fontSize: "0.85rem", fontWeight: 700, color: "#b4f046", display: "flex", alignItems: "center", gap: "6px" }}>
                                <span>Upload Winner Images (Single &amp; Multiple)</span>
 </span>
                            </div>

                            {/* Drop Zone Box with file input */}
                            <div
                              onDragOver={(e) => {
                                e.preventDefault();
                                e.stopPropagation();
                              }}
                              onDrop={(e) => {
                                e.preventDefault();
                                e.stopPropagation();
                                if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
                                  handleUploadWinnerImages(winnerIdx, e.dataTransfer.files);
                                }
                              }}
                              onClick={() => {
                                const inputEl = document.getElementById(`r2-file-input-${winnerIdx}`);
                                if (inputEl) inputEl.click();
                              }}
                              style={{
                                background: "rgba(56, 189, 248, 0.04)",
                                border: "1px dashed rgba(180, 240, 70, 0.32)",
                                borderRadius: "8px",
                                padding: "18px 12px",
                                textAlign: "center",
                                cursor: "pointer",
                                transition: "all 0.15s ease",
                              }}
                              onMouseEnter={(e) => {
                                e.currentTarget.style.background = "rgba(180, 240, 70, 0.08)";
                                e.currentTarget.style.borderColor = "#b4f046";
                              }}
                              onMouseLeave={(e) => {
                                e.currentTarget.style.background = "rgba(56, 189, 248, 0.04)";
                                e.currentTarget.style.borderColor = "rgba(180, 240, 70, 0.32)";
                              }}
                            >
                              <input
                                id={`r2-file-input-${winnerIdx}`}
                                type="file"
                                accept="image/*"
                                multiple
                                style={{ display: "none" }}
                                onChange={(e) => {
                                  if (e.target.files && e.target.files.length > 0) {
                                    handleUploadWinnerImages(winnerIdx, e.target.files);
                                  }
                                  e.target.value = "";
                                }}
                              />

                              {uploadingWinnerIdx === winnerIdx ? (
                                <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: "8px", color: "#b4f046", fontSize: "0.85rem", fontWeight: 600 }}>
                                  <svg className="animate-spin" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                                    <circle cx="12" cy="12" r="10" strokeOpacity="0.25" />
                                    <path d="M12 2a10 10 0 0 1 10 10" />
                                  </svg>
                                  <span>Uploading images to Cloudflare R2...</span>
                                </div>
                              ) : (
                                <div>
                                  <button
                                    type="button"
                                    className="btn btn-primary btn-sm"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      const inputEl = document.getElementById(`r2-file-input-${winnerIdx}`);
                                      if (inputEl) inputEl.click();
                                    }}
                                  >
                                    Upload
                                  </button>
                                </div>
                              )}
                            </div>

                            {/* Direct URL input fallback */}
                            <div style={{ display: "flex", gap: "6px", alignItems: "center" }}>
                              <input
                                type="url"
                                value={manualImageInputs[winnerIdx] || ""}
                                onChange={(e) => {
                                  const val = e.target.value;
                                  setManualImageInputs((prev) => ({ ...prev, [winnerIdx]: val }));
                                }}
                                onKeyDown={(e) => {
                                  if (e.key === "Enter") {
                                    e.preventDefault();
                                    handleAddManualImage(winnerIdx);
                                  }
                                }}
                                placeholder="Or paste external image URL (https://...)"
                                style={{ flex: 1, background: "#161b18", color: "#f1f5f9", border: "1px solid rgba(255,255,255,0.1)", borderRadius: "6px", padding: "5px 10px", fontSize: "0.78rem" }}
                              />
                              <button
                                type="button"
                                onClick={() => handleAddManualImage(winnerIdx)}
                                className="btn btn-ghost btn-sm"
                                style={{ fontSize: "0.75rem", padding: "5px 10px" }}
                              >
                                + Add URL
                              </button>
                            </div>

                            {/* Image Thumbnails Gallery */}
                            {(winner.images || []).length > 0 && (
                              <div style={{ marginTop: "6px" }}>
                                <div style={{ fontSize: "0.74rem", fontWeight: 700, color: "#cbd5e1", marginBottom: "6px" }}>
                                  Uploaded Photos ({(winner.images || []).length}):
                                </div>
                                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(110px, 1fr))", gap: "8px" }}>
                                  {(winner.images || []).map((imgUrl, imgIdx) => (
                                    <div
                                      key={imgIdx}
                                      style={{
                                        position: "relative",
                                        borderRadius: "8px",
                                        overflow: "hidden",
                                        border: imgIdx === 0 ? "2px solid #e7d8a8" : "1px solid rgba(255,255,255,0.12)",
                                        background: "#161b18",
                                        aspectRatio: "4 / 3",
                                      }}
                                    >
                                      {/* eslint-disable-next-line @next/next/no-img-element */}
                                      <img
                                        src={imgUrl}
                                        alt={`Winner ${imgIdx + 1}`}
                                        style={{ width: "100%", height: "100%", objectFit: "cover" }}
                                        onError={(e) => {
                                          (e.currentTarget as HTMLImageElement).src = "data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' width='100' height='100' viewBox='0 0 100 100'><rect width='100' height='100' fill='%231e293b'/><text x='50' y='50' fill='%2394a3b8' font-size='12' text-anchor='middle' alignment-baseline='middle'>Image Error</text></svg>";
                                        }}
                                      />

                                      {/* Badge */}
                                      <span
                                        style={{
                                          position: "absolute",
                                          bottom: "3px",
                                          left: "3px",
                                          fontSize: "0.65rem",
                                          padding: "1px 5px",
                                          borderRadius: "4px",
                                          background: imgIdx === 0 ? "rgba(231, 216, 168, 0.9)" : "rgba(0,0,0,0.75)",
                                          color: imgIdx === 0 ? "#000" : "#fff",
                                          fontWeight: 700,
                                        }}
                                      >
                                        {imgIdx === 0 ? "Cover" : `#${imgIdx + 1}`}
 </span>

                                      {/* Remove button */}
                                      <button
                                        type="button"
                                        onClick={() => handleRemoveWinnerImage(winnerIdx, imgIdx)}
                                        style={{
                                          position: "absolute",
                                          top: "3px",
                                          right: "3px",
                                          width: "20px",
                                          height: "20px",
                                          borderRadius: "50%",
                                          background: "rgba(239, 68, 68, 0.85)",
                                          color: "#fff",
                                          border: "none",
                                          fontSize: "0.7rem",
                                          cursor: "pointer",
                                          display: "flex",
                                          alignItems: "center",
                                          justifyContent: "center",
                                        }}
                                        title="Remove photo"
                                      >
                                        </button>
                                    </div>
                                  ))}
                                </div>
                              </div>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Tab 6 Navigation */}
                  <div className="gfz-tab-nav" style={{ justifyContent: "flex-start" }}>
                    <button
                      type="button"
                      onClick={() => setActiveTab("rules")}
                      className="btn btn-ghost btn-sm"
                    >
                      <span className="gfz-btn-text-full">&larr; Back: Rules &amp; Guidelines</span>
                      <span className="gfz-btn-text-short">&larr; Back</span>
                    </button>
                  </div>
                </div>
              )}


            </form>

            {/* Modal Persistent Sticky Footer */}
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                borderTop: "1px solid rgba(255,255,255,0.08)",
                paddingTop: "12px",
                marginTop: "10px",
                flexShrink: 0,
                background: "#141916",
              }}
            >
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="btn btn-ghost"
              >
                Cancel
              </button>
              <div style={{ display: "flex", gap: "8px" }}>
                <button
                  type="submit"
                  form="event-edit-form"
                  disabled={formSubmitting || isReadOnly}
                  className="btn btn-primary"
                  style={{ minWidth: "140px" }}
                >
                  {formSubmitting ? "Saving..." : editingId ? "Update Event" : "Create Event"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* REGISTRATIONS MANAGER MODAL                                        */}
      {/* =================================================================== */}
      {regModalOpen && selectedEvent && (
        <div className="modal-overlay" onClick={() => setRegModalOpen(false)}>
          <div
            className="modal-panel gfz-modal-panel gfz-reg-modal-panel"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="gfz-reg-modal-header">
              <div className="gfz-reg-title-wrap">
                <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                  <h2 style={{ fontSize: "1.25rem", fontWeight: 700, color: "#f8fafc", margin: 0 }}>
                    {selectedEvent.title}
                  </h2>
                  <HostingBadge type={selectedEvent.hostingType} partnerName={selectedEvent.partnerName} />
                </div>
                <p style={{ fontSize: "0.8rem", color: "#95a39b", marginTop: "3px", marginBottom: 0 }}>
                  {filteredRegistrations.length} of {registrations.length}{" "}registered innovators &amp; teams · Manage attendance &amp; export data
                </p>
              </div>
              <div className="gfz-reg-header-actions">
                <a
                  href={`/api/events/${selectedEvent._id}/registrations?format=csv`}
                  download
                  className="btn btn-primary btn-sm"
                  style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}
                >
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                    <polyline points="7 10 12 15 17 10" />
                    <line x1="12" y1="15" x2="12" y2="3" />
                  </svg>
                  <span>Export to CSV</span>
                </a>
                <button
                  type="button"
                  onClick={() => setRegModalOpen(false)}
                  className="btn btn-ghost btn-sm"
                  aria-label="Close modal"
                  style={{ fontSize: "1.1rem", padding: "4px 10px", color: "#f3f5f4" }}
                >
                  ✕
                </button>
              </div>
            </div>

            {/* Filter toolbar inside modal */}
            <div className="gfz-reg-filter-bar">
              <div className="gfz-reg-filter-top">
                <div className="gfz-reg-pills" role="tablist">
                  {["all", "confirmed", "waitlisted", "attended", "rejected"].map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => setRegStatusFilter(st)}
                      className="pill"
                      data-active={regStatusFilter === st}
                      style={{ padding: "4px 10px", fontSize: "0.75rem" }}
                    >
                      <span style={{ textTransform: "capitalize" }}>{st}</span>
                    </button>
                  ))}
                </div>

                {/* View switcher: Cards vs Table */}
                <div className="gfz-view-switcher">
                  <button
                    type="button"
                    onClick={() => setRegViewMode("cards")}
                    className="pill"
                    data-active={regViewMode === "cards"}
                    style={{ fontSize: "0.75rem", padding: "3px 8px" }}
                    title="Mobile-Friendly Card View"
                  >
                    Cards
                  </button>
                  <button
                    type="button"
                    onClick={() => setRegViewMode("table")}
                    className="pill"
                    data-active={regViewMode === "table"}
                    style={{ fontSize: "0.75rem", padding: "3px 8px" }}
                    title="Desktop Table View"
                  >
                    Table
                  </button>
                </div>
              </div>

              <div className="gfz-reg-search-wrap">
                <input
                  type="text"
                  placeholder="Search participant, team, email, USN, ref ID..."
                  value={regSearch}
                  onChange={(e) => setRegSearch(e.target.value)}
                  className="gfz-search-input"
                />
              </div>
            </div>

            {/* Registrations Content Area */}
            <div className="gfz-reg-content-wrap">
              {regLoading ? (
                <div style={{ textAlign: "center", padding: "3rem", color: "#94a3b8" }}>
                  <div style={{ width: "32px", height: "32px", border: "3px solid rgba(180,240,70,0.2)", borderTopColor: "#b4f046", borderRadius: "50%", animation: "spin 1s linear infinite", margin: "0 auto 12px" }} />
                  Loading registrations...
                </div>
              ) : filteredRegistrations.length === 0 ? (
                <div style={{ textAlign: "center", padding: "3rem 1.5rem", color: "#94a3b8", background: "rgba(22, 27, 24, 0.48)", borderRadius: "10px", border: "1px dashed rgba(255,255,255,0.08)", margin: "16px" }}>
                  
                  <strong style={{ display: "block", color: "#e2e8f0", marginBottom: "4px" }}>No Registrations Found</strong>
                  <span style={{ fontSize: "0.82rem" }}>
                    {regSearch || regStatusFilter !== "all"
                      ? "No records match the current status and search filters."
                      : "No participants have registered for this event yet."}
 </span>
                </div>
              ) : regViewMode === "cards" ? (
                /* Cards View (Superior Mobile & Tablet Touch Experience) */
                <div className="gfz-reg-cards-list">
                  {filteredRegistrations.map((reg) => (
                    <div key={reg._id} className="gfz-reg-card">
                      {/* Top row: Ref ID + Team Tag + Status Dropdown */}
                      <div className="gfz-reg-card-head">
                        <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                          <span className="gfz-ref-badge">{reg.referenceId}</span>
                          {reg.isTeam && (
                            <span style={{ fontSize: "0.7rem", padding: "2px 7px", borderRadius: "4px", background: "rgba(125, 211, 252, 0.08)", color: "#7dd3fc", fontWeight: 700 }}>
                              TEAM ({reg.teamSize || (reg.teammates ? reg.teammates.length + 1 : 1)})
 </span>
                          )}
                        </div>
                        <select
                          value={reg.status}
                          disabled={isReadOnly}
                          onChange={(e) => handleUpdateRegStatus(reg._id, e.target.value)}
                          className="gfz-status-select"
                          data-status={reg.status}
                          onClick={(e) => e.stopPropagation()}
                        >
                          {REGISTRATION_STATUSES.map((st) => (
                            <option key={st} value={st}>{st.toUpperCase()}</option>
                          ))}
                        </select>
                      </div>

                      {/* Main info */}
                      <div className="gfz-reg-card-body">
                        <div className="gfz-reg-card-name-row">
                          <strong className="gfz-reg-name">{reg.fullName}</strong>
                          {reg.isTeam && reg.teamName && (
                            <span className="gfz-reg-team-name">{reg.teamName}</span>
                          )}
                        </div>

                        {/* Contact details */}
                        <div className="gfz-reg-meta-grid">
                          {reg.email && (
                            <div className="gfz-meta-item">
                              <span className="gfz-meta-label">Email:</span>
                              <a href={`mailto:${reg.email}`} className="gfz-meta-link">{reg.email}</a>
                            </div>
                          )}
                          {reg.phone && (
                            <div className="gfz-meta-item">
                              <span className="gfz-meta-label">Phone:</span>
                              <a href={`tel:${reg.phone}`} className="gfz-meta-link">{reg.phone}</a>
                            </div>
                          )}
                          {reg.usn && (
                            <div className="gfz-meta-item">
                              <span className="gfz-meta-label">USN:</span>
                              <span style={{ color: "#e7d8a8", fontWeight: 700 }}>{reg.usn}</span>
                            </div>
                          )}
                          {reg.organization && (
                            <div className="gfz-meta-item">
                              <span className="gfz-meta-label">Org:</span>
                              <span>{reg.organization}</span>
                            </div>
                          )}
                          {(reg.branch || reg.semester) && (
                            <div className="gfz-meta-item">
                              <span className="gfz-meta-label">Dept:</span>
                              <span>{[reg.branch, reg.semester].filter(Boolean).join(" · ")}</span>
                            </div>
                          )}
                          {reg.mentor && (
                            <div className="gfz-meta-item">
                              <span className="gfz-meta-label">Mentor:</span>
                              <span style={{ color: "#b4f046", fontWeight: 700 }}>{reg.mentor}</span>
                            </div>
                          )}
                          {reg.trackPreference && (
                            <div className="gfz-meta-item">
                              <span className="gfz-meta-label">Track:</span>
                              <span style={{ padding: "1px 6px", borderRadius: "4px", background: "rgba(231, 216, 168, 0.15)", color: "#e7d8a8", fontSize: "0.72rem" }}>
                                {reg.trackPreference}
 </span>
                            </div>
                          )}
                          {reg.problemStatement && (
                            <div className="gfz-meta-item" style={{ gridColumn: "1 / -1" }}>
                              <span className="gfz-meta-label">Problem:</span>
                              <span style={{ padding: "2px 8px", borderRadius: "4px", background: "rgba(125, 211, 252, 0.15)", color: "#b4f046", fontSize: "0.72rem", fontWeight: 600 }}>
                                {reg.problemStatement}
 </span>
                            </div>
                          )}
                        </div>

                        {/* Project Title if hackathon */}
                        {reg.projectTitle && (
                          <div style={{ marginTop: "4px", fontSize: "0.78rem", color: "#b4f046", background: "rgba(180, 240, 70, 0.08)", padding: "4px 8px", borderRadius: "6px" }}>
                            <strong>Project:</strong> {reg.projectTitle}
                          </div>
                        )}
                      </div>

                      {/* Card actions */}
                      <div className="gfz-reg-card-actions">
                        <button
                          type="button"
                          onClick={() => setViewDetailReg(reg)}
                          className="btn btn-ghost btn-sm"
                          style={{ flex: 1, justifyContent: "center", fontSize: "0.76rem" }}
                        >
                          Inspect
                        </button>
                        <button
                          type="button"
                          onClick={() => handleOpenEditRegistration(reg)}
                          disabled={isReadOnly}
                          className="btn btn-secondary btn-sm"
                          style={{ flex: 1, justifyContent: "center", fontSize: "0.76rem" }}
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteRegistration(reg)}
                          disabled={isReadOnly || regDeleteLoadingId === reg._id}
                          className="btn btn-ghost btn-sm"
                          style={{ color: "#f87171", padding: "4px 10px", fontSize: "0.76rem" }}
                          title="Delete Registration"
                        >
                          {regDeleteLoadingId === reg._id ? "..." : "Delete"}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                /* Table View (Responsive Horizontally Scrollable) */
                <div className="gfz-table-wrap">
                  <table className="gfz-reg-table">
                    <thead>
                      <tr>
                        <th style={{ width: "170px" }}>Ref ID</th>
                        <th style={{ minWidth: "170px" }}>Participant / Team</th>
                        <th style={{ minWidth: "180px" }}>Contact</th>
                        <th style={{ minWidth: "140px" }}>Organization</th>
                        <th style={{ minWidth: "140px" }}>Track / Problem</th>
                        <th style={{ width: "130px" }}>Status</th>
                        <th style={{ minWidth: "140px", textAlign: "right" }}>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredRegistrations.map((reg) => (
                        <tr
                          key={reg._id}
                          onClick={() => setViewDetailReg(reg)}
                        >
                          <td style={{ fontFamily: "monospace", color: "#b4f046", whiteSpace: "nowrap" }}>
                            {reg.referenceId}
                          </td>
                          <td>
                            <div style={{ fontWeight: 600, color: "#f8fafc" }}>
                              {reg.fullName}
                            </div>
                            {reg.isTeam && reg.teamName && (
                              <div style={{ fontSize: "0.72rem", color: "#7dd3fc", display: "flex", alignItems: "center", gap: "4px" }}>
                                <span>{reg.teamName}</span>
                                <span style={{ color: "#64748b" }}>({reg.teamSize || 1} members)</span>
                              </div>
                            )}
                          </td>
                          <td>
                            <div style={{ color: "#cbd5e1" }}>{reg.email || <span style={{ color: "#64748b" }}>—</span>}</div>
                            {reg.phone && <div style={{ fontSize: "0.72rem", color: "#64748b" }}>{reg.phone}</div>}
                          </td>
                          <td style={{ color: "#94a3b8" }}>
                            {reg.organization || "—"}
                          </td>
                          <td>
                            <div style={{ display: "flex", flexDirection: "column", gap: "3px" }}>
                              {reg.trackPreference && (
                                <span style={{ fontSize: "0.7rem", padding: "2px 6px", borderRadius: "4px", background: "rgba(231, 216, 168, 0.12)", color: "#e7d8a8", alignSelf: "flex-start" }}>
                                  {reg.trackPreference}
 </span>
                              )}
                              {reg.problemStatement && (
                                <span style={{ fontSize: "0.68rem", padding: "2px 6px", borderRadius: "4px", background: "rgba(180, 240, 70, 0.1)", color: "#b4f046", alignSelf: "flex-start", maxWidth: "220px", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }} title={reg.problemStatement}>
                                  {reg.problemStatement}
 </span>
                              )}
                              {!reg.trackPreference && !reg.problemStatement && "—"}
                            </div>
                          </td>
                          <td onClick={(e) => e.stopPropagation()} style={{ whiteSpace: "nowrap" }}>
                            <select
                              value={reg.status}
                              disabled={isReadOnly}
                              onChange={(e) => handleUpdateRegStatus(reg._id, e.target.value)}
                              className="gfz-status-select"
                              data-status={reg.status}
                            >
                              {REGISTRATION_STATUSES.map((st) => (
                                <option key={st} value={st}>{st.toUpperCase()}</option>
                              ))}
                            </select>
                          </td>
                          <td style={{ textAlign: "right", whiteSpace: "nowrap" }} onClick={(e) => e.stopPropagation()}>
                            <div style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}>
                              <button
                                type="button"
                                onClick={() => setViewDetailReg(reg)}
                                className="btn btn-ghost btn-sm"
                                style={{ padding: "3px 8px", fontSize: "0.74rem" }}
                                title="View full registration details"
                              >
                                Inspect
                              </button>
                              <button
                                type="button"
                                onClick={() => handleOpenEditRegistration(reg)}
                                disabled={isReadOnly}
                                className="btn btn-secondary btn-sm"
                                style={{ padding: "3px 8px", fontSize: "0.74rem" }}
                                title="Edit participant and team details"
                              >
                                Edit
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteRegistration(reg)}
                                disabled={isReadOnly || regDeleteLoadingId === reg._id}
                                className="btn btn-ghost btn-sm"
                                style={{ padding: "3px 8px", fontSize: "0.74rem", color: "#f87171" }}
                                title="Delete registration permanently"
                              >
                                {regDeleteLoadingId === reg._id ? "..." : "Delete"}
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {/* Drawer: Detailed Inspection of single registration */}
            {viewDetailReg && (
              <div style={{ marginTop: "12px", background: "#141916", border: "1px solid rgba(255,255,255,0.12)", borderRadius: "10px", padding: "14px" }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "8px", flexWrap: "wrap", gap: "8px" }}>
                  <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                    <span style={{ fontFamily: "monospace", color: "#b4f046", fontWeight: 700 }}>{viewDetailReg.referenceId}</span>
                    <strong style={{ fontSize: "1rem", color: "#f8fafc" }}>{viewDetailReg.fullName}</strong>
                    {viewDetailReg.isTeam && (
                      <span style={{ fontSize: "0.72rem", padding: "2px 8px", borderRadius: "4px", background: "rgba(125, 211, 252, 0.08)", color: "#7dd3fc" }}>
                        Team: {viewDetailReg.teamName}
 </span>
                    )}
                  </div>
                  <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                    <button
                      type="button"
                      onClick={() => handleOpenEditRegistration(viewDetailReg)}
                      disabled={isReadOnly}
                      className="btn btn-secondary btn-sm"
                      style={{ padding: "4px 10px", fontSize: "0.76rem", display: "inline-flex", alignItems: "center", gap: "5px" }}
                    >
                      <span>Edit Details</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteRegistration(viewDetailReg)}
                      disabled={isReadOnly || regDeleteLoadingId === viewDetailReg._id}
                      className="btn btn-ghost btn-sm"
                      style={{ padding: "4px 10px", fontSize: "0.76rem", color: "#f87171", display: "inline-flex", alignItems: "center", gap: "5px" }}
                    >
                      <span>{regDeleteLoadingId === viewDetailReg._id ? "Deleting..." : "Delete"}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setViewDetailReg(null)}
                      style={{ background: "transparent", border: "none", color: "#cbd5e1", cursor: "pointer", fontSize: "1.15rem", padding: "0 6px" }}
                      title="Close details"
                      aria-label="Close details"
                    >
                      ✕
                    </button>
                  </div>
                </div>

                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: "10px", fontSize: "0.8rem", color: "#cbd5e1" }}>
                  <div><strong>Email:</strong> {viewDetailReg.email || "—"}</div>
                  <div><strong>Phone:</strong> {viewDetailReg.phone || "—"}</div>
                  <div><strong>USN / Student ID:</strong> <span style={{ color: "#e7d8a8", fontWeight: 700 }}>{viewDetailReg.usn || "—"}</span></div>
                  <div><strong>Organization:</strong> {viewDetailReg.organization || "—"}</div>
                  <div><strong>Branch / Dept:</strong> {viewDetailReg.branch || "—"}</div>
                  <div><strong>Semester / Year:</strong> {viewDetailReg.semester || "—"}</div>
                  <div><strong>Role:</strong> {viewDetailReg.participantType || "—"}</div>
                  <div><strong>City:</strong> {viewDetailReg.city || "—"}</div>
                  <div><strong>Experience:</strong> {viewDetailReg.experienceLevel || "—"}</div>
                  {viewDetailReg.mentor && (
                    <div><strong>Mentor / Guide:</strong> <span style={{ color: "#b4f046", fontWeight: 700 }}>{viewDetailReg.mentor}</span></div>
                  )}
                  <div><strong>T-Shirt:</strong> {viewDetailReg.tshirtSize || "—"}</div>
                  <div><strong>Registered At:</strong> {new Date(viewDetailReg.createdAt).toLocaleString("en-IN")}</div>
                </div>

                {/* Declared Track and Problem Statement */}
                {(viewDetailReg.trackPreference || viewDetailReg.problemStatement) && (
                  <div style={{ marginTop: "10px", display: "grid", gridTemplateColumns: viewDetailReg.trackPreference && viewDetailReg.problemStatement ? "repeat(auto-fit, minmax(280px, 1fr))" : "1fr", gap: "10px" }}>
                    {viewDetailReg.trackPreference && (
                      <div style={{ background: "rgba(231, 216, 168, 0.08)", border: "1px solid rgba(231, 216, 168, 0.25)", padding: "10px 12px", borderRadius: "8px" }}>
                        <div style={{ fontSize: "0.72rem", color: "#e7d8a8", fontWeight: 700 }}>CHALLENGE TRACK:</div>
                        <div style={{ fontSize: "0.86rem", color: "#e7d8a8", fontWeight: 600, marginTop: "2px" }}>{viewDetailReg.trackPreference}</div>
                      </div>
                    )}
                    {viewDetailReg.problemStatement && (
                      <div style={{ background: "rgba(180, 240, 70, 0.08)", border: "1px solid rgba(125, 211, 252, 0.25)", padding: "10px 12px", borderRadius: "8px" }}>
                        <div style={{ fontSize: "0.72rem", color: "#b4f046", fontWeight: 700 }}>DECLARED PROBLEM STATEMENT:</div>
                        <div style={{ fontSize: "0.86rem", color: "#f8fafc", fontWeight: 600, marginTop: "2px", lineHeight: 1.4 }}>{viewDetailReg.problemStatement}</div>
                      </div>
                    )}
                  </div>
                )}

                {/* Project Title if provided */}
                {viewDetailReg.projectTitle && (
                  <div style={{ marginTop: "10px", background: "rgba(180, 240, 70, 0.08)", border: "1px solid rgba(125, 211, 252, 0.25)", padding: "8px 12px", borderRadius: "6px" }}>
                    <div style={{ fontSize: "0.72rem", color: "#b4f046", fontWeight: 700 }}>PROJECT / PROTOTYPE TITLE:</div>
                    <div style={{ fontSize: "0.88rem", color: "#f8fafc", fontWeight: 600, marginTop: "2px" }}>{viewDetailReg.projectTitle}</div>
                  </div>
                )}

                {/* Profiles */}
                <div style={{ display: "flex", flexWrap: "wrap", gap: "8px", margin: "10px 0" }}>
                  {viewDetailReg.githubUrl && (
                    <a href={viewDetailReg.githubUrl} target="_blank" rel="noreferrer" className="pill" style={{ fontSize: "0.72rem" }}>
                      GitHub Profile
                    </a>
                  )}
                  {viewDetailReg.linkedinUrl && (
                    <a href={viewDetailReg.linkedinUrl} target="_blank" rel="noreferrer" className="pill" style={{ fontSize: "0.72rem" }}>
                      LinkedIn Profile
                    </a>
                  )}
                  {viewDetailReg.resumeUrl && (
                    <a href={viewDetailReg.resumeUrl} target="_blank" rel="noreferrer" className="pill" style={{ fontSize: "0.72rem" }}>
 View Resume / CV
                    </a>
                  )}
                  {viewDetailReg.portfolioUrl && (
                    <a href={viewDetailReg.portfolioUrl} target="_blank" rel="noreferrer" className="pill" style={{ fontSize: "0.72rem" }}>
                      Portfolio
                    </a>
                  )}
                </div>

                {/* Project pitch */}
                {viewDetailReg.projectIdea && (
                  <div style={{ background: "rgba(0,0,0,0.3)", padding: "10px", borderRadius: "6px", margin: "8px 0" }}>
                    <div style={{ fontSize: "0.72rem", color: "#94a3b8", fontWeight: 700, marginBottom: "3px" }}>PROJECT SYNOPSIS / PITCH:</div>
                    <div style={{ fontSize: "0.82rem", color: "#e2e8f0", lineHeight: 1.4 }}>{viewDetailReg.projectIdea}</div>
                  </div>
                )}

                {/* Teammates list */}
                {viewDetailReg.isTeam && viewDetailReg.teammates && viewDetailReg.teammates.length > 0 && (
                  <div style={{ marginTop: "12px", borderTop: "1px solid rgba(255,255,255,0.08)", paddingTop: "10px" }}>
                    <div style={{ fontSize: "0.78rem", color: "#b4f046", fontWeight: 700, marginBottom: "8px" }}>
                      TEAM MEMBERS ({viewDetailReg.teammates.length}):
                    </div>
                    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(260px, 1fr))", gap: "8px" }}>
                      {viewDetailReg.teammates.map((tm, idx) => (
                        <div key={idx} style={{ background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.06)", padding: "8px 12px", borderRadius: "8px", fontSize: "0.78rem" }}>
                          <div style={{ fontWeight: 700, color: "#f8fafc" }}>{tm.name}</div>
                          <div style={{ color: "#94a3b8", fontSize: "0.74rem" }}>{tm.email}</div>
                          <div style={{ marginTop: "4px", display: "flex", flexWrap: "wrap", gap: "4px" }}>
                            {tm.usn && <span style={{ fontSize: "0.68rem", padding: "1px 5px", borderRadius: "4px", background: "rgba(231, 216, 168, 0.15)", color: "#e7d8a8" }}>USN: {tm.usn}</span>}
                            {tm.phone && <span style={{ fontSize: "0.68rem", padding: "1px 5px", borderRadius: "4px", background: "rgba(125, 211, 252, 0.15)", color: "#b4f046" }}>{tm.phone}</span>}
                            {tm.branch && <span style={{ fontSize: "0.68rem", padding: "1px 5px", borderRadius: "4px", background: "rgba(180, 240, 70, 0.15)", color: "#b4f046" }}>{tm.branch}</span>}
                            {tm.semester && <span style={{ fontSize: "0.68rem", padding: "1px 5px", borderRadius: "4px", background: "rgba(231, 216, 168, 0.15)", color: "#e7d8a8" }}>Sem: {tm.semester}</span>}
                            {tm.college && <span style={{ fontSize: "0.68rem", padding: "1px 5px", borderRadius: "4px", background: "rgba(255, 255, 255, 0.08)", color: "#cbd5e1" }}>{tm.college}</span>}
                            {tm.role && <span style={{ fontSize: "0.68rem", padding: "1px 5px", borderRadius: "4px", background: "rgba(255, 255, 255, 0.08)", color: "#e2e8f0" }}>{tm.role}</span>}
                            {tm.github && (
                              <a href={tm.github} target="_blank" rel="noreferrer" style={{ fontSize: "0.68rem", padding: "1px 5px", borderRadius: "4px", background: "rgba(180, 240, 70, 0.14)", color: "#b4f046", textDecoration: "none" }}>
                                GitHub
                              </a>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* EDIT REGISTRATION MODAL                                            */}
      {/* =================================================================== */}
      {editRegModalOpen && editingReg && selectedEvent && (
        <div
          className="modal-overlay"
          style={{ zIndex: 1100 }}
          onClick={() => !regSaving && setEditRegModalOpen(false)}
        >
          <div
            className="modal-panel gfz-modal-panel"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="gfz-modal-header">
              <div style={{ display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap" }}>
                <h2 style={{ fontSize: "1.2rem", fontWeight: 700, color: "#f8fafc", margin: 0 }}>
                  Edit Registration
                </h2>
                <span style={{ fontFamily: "monospace", color: "#b4f046", background: "rgba(125, 211, 252, 0.15)", border: "1px solid rgba(125, 211, 252, 0.3)", padding: "2px 8px", borderRadius: "6px", fontSize: "0.8rem", fontWeight: 600 }}>
                  {editingReg.referenceId}
 </span>
                <span style={{ fontSize: "0.8rem", color: "#94a3b8" }}>
                  ({selectedEvent.title})
 </span>
              </div>
              <button
                type="button"
                disabled={regSaving}
                onClick={() => setEditRegModalOpen(false)}
                className="btn btn-ghost btn-sm"
                aria-label="Close modal"
                style={{ fontSize: "1.1rem", padding: "4px 10px", color: "#f3f5f4" }}
              >
                ✕
              </button>
            </div>

            {/* Tab navigation */}
            <div className="gfz-admin-tabs-bar" style={{ marginBottom: "14px" }}>
              <button
                type="button"
                onClick={() => setEditRegActiveTab("participant")}
                className="pill"
                data-active={editRegActiveTab === "participant"}
                style={{ fontSize: "0.8rem", padding: "6px 12px" }}
              >
                Participant Details
              </button>
              <button
                type="button"
                onClick={() => setEditRegActiveTab("team")}
                className="pill"
                data-active={editRegActiveTab === "team"}
                style={{ fontSize: "0.8rem", padding: "6px 12px", display: "inline-flex", alignItems: "center", gap: "6px" }}
              >
                <span>Team &amp; Members</span>
                {editRegForm.isTeam && (
                  <span style={{ background: "rgba(125, 211, 252, 0.08)", borderRadius: "999px", padding: "1px 6px", fontSize: "0.7rem", color: "#fff" }}>
                    {editRegForm.teammates.length}
 </span>
                )}
              </button>
              <button
                type="button"
                onClick={() => setEditRegActiveTab("project")}
                className="pill"
                data-active={editRegActiveTab === "project"}
                style={{ fontSize: "0.8rem", padding: "6px 12px" }}
              >
                Project &amp; Links
              </button>
              <button
                type="button"
                onClick={() => setEditRegActiveTab("status")}
                className="pill"
                data-active={editRegActiveTab === "status"}
                style={{ fontSize: "0.8rem", padding: "6px 12px" }}
              >
                Status &amp; Notes
              </button>
            </div>

            {/* Error banner */}
            {regSaveError && (
              <div style={{ background: "rgba(239, 68, 68, 0.15)", border: "1px solid rgba(239, 68, 68, 0.4)", color: "#fca5a5", padding: "8px 12px", borderRadius: "8px", fontSize: "0.82rem", marginBottom: "12px" }}>
                {regSaveError}
              </div>
            )}

            {/* Form */}
            <form onSubmit={handleSaveEditRegistration} style={{ display: "flex", flexDirection: "column", flex: 1, overflow: "hidden" }}>
              <div style={{ overflowY: "auto", flex: 1, paddingRight: "6px", display: "flex", flexDirection: "column", gap: "14px" }}>
                
                {/* TAB 1: PARTICIPANT DETAILS */}
                {editRegActiveTab === "participant" && (
                  <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
                    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))", gap: "12px" }}>
                      <div>
                        <label style={{ display: "block", fontSize: "0.78rem", fontWeight: 600, color: "#cbd5e1", marginBottom: "4px" }}>
                          Full Name *
                        </label>
                        <input
                          type="text"
                          required
                          value={editRegForm.fullName}
                          onChange={(e) => setEditRegForm({ ...editRegForm, fullName: e.target.value })}
                          className="input"
                          placeholder="e.g. Rahul Sharma"
                          style={{ width: "100%", background: "#161b18", color: "#f8fafc", border: "1px solid rgba(255,255,255,0.14)", borderRadius: "6px", padding: "8px 12px", fontSize: "0.84rem" }}
                        />
                      </div>

                      <div>
                        <label style={{ display: "block", fontSize: "0.78rem", fontWeight: 600, color: "#cbd5e1", marginBottom: "4px" }}>
                          Email Address
                        </label>
                        <input
                          type="email"
                          value={editRegForm.email}
                          onChange={(e) => setEditRegForm({ ...editRegForm, email: e.target.value })}
                          className="input"
                          placeholder="e.g. rahul@example.com"
                          style={{ width: "100%", background: "#161b18", color: "#f8fafc", border: "1px solid rgba(255,255,255,0.14)", borderRadius: "6px", padding: "8px 12px", fontSize: "0.84rem" }}
                        />
                      </div>

                      <div>
                        <label style={{ display: "block", fontSize: "0.78rem", fontWeight: 600, color: "#cbd5e1", marginBottom: "4px" }}>
                          Phone Number
                        </label>
                        <input
                          type="tel"
                          value={editRegForm.phone}
                          onChange={(e) => setEditRegForm({ ...editRegForm, phone: e.target.value })}
                          className="input"
                          placeholder="e.g. +91 9876543210"
                          style={{ width: "100%", background: "#161b18", color: "#f8fafc", border: "1px solid rgba(255,255,255,0.14)", borderRadius: "6px", padding: "8px 12px", fontSize: "0.84rem" }}
                        />
                      </div>

                      <div>
                        <label style={{ display: "block", fontSize: "0.78rem", fontWeight: 600, color: "#cbd5e1", marginBottom: "4px" }}>
                          USN / Student ID
                        </label>
                        <input
                          type="text"
                          value={editRegForm.usn}
                          onChange={(e) => setEditRegForm({ ...editRegForm, usn: e.target.value })}
                          className="input"
                          placeholder="e.g. 1MS22CS001"
                          style={{ width: "100%", background: "#161b18", color: "#f8fafc", border: "1px solid rgba(255,255,255,0.14)", borderRadius: "6px", padding: "8px 12px", fontSize: "0.84rem" }}
                        />
                      </div>

                      <div>
                        <label style={{ display: "block", fontSize: "0.78rem", fontWeight: 600, color: "#cbd5e1", marginBottom: "4px" }}>
                          College / University / Organization
                        </label>
                        <input
                          type="text"
                          value={editRegForm.organization}
                          onChange={(e) => setEditRegForm({ ...editRegForm, organization: e.target.value })}
                          className="input"
                          placeholder="e.g. BMS College of Engineering"
                          style={{ width: "100%", background: "#161b18", color: "#f8fafc", border: "1px solid rgba(255,255,255,0.14)", borderRadius: "6px", padding: "8px 12px", fontSize: "0.84rem" }}
                        />
                      </div>

                      <div>
                        <label style={{ display: "block", fontSize: "0.78rem", fontWeight: 600, color: "#cbd5e1", marginBottom: "4px" }}>
                          Branch / Department
                        </label>
                        <input
                          type="text"
                          value={editRegForm.branch}
                          onChange={(e) => setEditRegForm({ ...editRegForm, branch: e.target.value })}
                          className="input"
                          placeholder="e.g. Computer Science & Engineering"
                          style={{ width: "100%", background: "#161b18", color: "#f8fafc", border: "1px solid rgba(255,255,255,0.14)", borderRadius: "6px", padding: "8px 12px", fontSize: "0.84rem" }}
                        />
                      </div>

                      <div>
                        <label style={{ display: "block", fontSize: "0.78rem", fontWeight: 600, color: "#cbd5e1", marginBottom: "4px" }}>
                          Semester / Year
                        </label>
                        <input
                          type="text"
                          value={editRegForm.semester}
                          onChange={(e) => setEditRegForm({ ...editRegForm, semester: e.target.value })}
                          className="input"
                          placeholder="e.g. 6th Semester / 3rd Year"
                          style={{ width: "100%", background: "#161b18", color: "#f8fafc", border: "1px solid rgba(255,255,255,0.14)", borderRadius: "6px", padding: "8px 12px", fontSize: "0.84rem" }}
                        />
                      </div>

                      <div>
                        <label style={{ display: "block", fontSize: "0.78rem", fontWeight: 600, color: "#cbd5e1", marginBottom: "4px" }}>
                          Participant Role / Category
                        </label>
                        <input
                          type="text"
                          value={editRegForm.participantType}
                          onChange={(e) => setEditRegForm({ ...editRegForm, participantType: e.target.value })}
                          className="input"
                          placeholder="e.g. Undergraduate Student, Working Professional"
                          style={{ width: "100%", background: "#161b18", color: "#f8fafc", border: "1px solid rgba(255,255,255,0.14)", borderRadius: "6px", padding: "8px 12px", fontSize: "0.84rem" }}
                        />
                      </div>

                      <div>
                        <label style={{ display: "block", fontSize: "0.78rem", fontWeight: 600, color: "#cbd5e1", marginBottom: "4px" }}>
                          City
                        </label>
                        <input
                          type="text"
                          value={editRegForm.city}
                          onChange={(e) => setEditRegForm({ ...editRegForm, city: e.target.value })}
                          className="input"
                          placeholder="e.g. Bengaluru"
                          style={{ width: "100%", background: "#161b18", color: "#f8fafc", border: "1px solid rgba(255,255,255,0.14)", borderRadius: "6px", padding: "8px 12px", fontSize: "0.84rem" }}
                        />
                      </div>

                      <div>
                        <label style={{ display: "block", fontSize: "0.78rem", fontWeight: 600, color: "#cbd5e1", marginBottom: "4px" }}>
                          Mentor / Faculty Guide
                        </label>
                        <input
                          type="text"
                          value={editRegForm.mentor}
                          onChange={(e) => setEditRegForm({ ...editRegForm, mentor: e.target.value })}
                          className="input"
                          placeholder="e.g. Dr. Rajesh Kumar"
                          style={{ width: "100%", background: "#161b18", color: "#f8fafc", border: "1px solid rgba(255,255,255,0.14)", borderRadius: "6px", padding: "8px 12px", fontSize: "0.84rem" }}
                        />
                      </div>

                      <div>
                        <label style={{ display: "block", fontSize: "0.78rem", fontWeight: 600, color: "#cbd5e1", marginBottom: "4px" }}>
                          Experience Level
                        </label>
                        <select
                          value={editRegForm.experienceLevel}
                          onChange={(e) => setEditRegForm({ ...editRegForm, experienceLevel: e.target.value })}
                          style={{ width: "100%", background: "#161b18", color: "#f8fafc", border: "1px solid rgba(255,255,255,0.14)", borderRadius: "6px", padding: "8px 12px", fontSize: "0.84rem" }}
                        >
                          <option value="">Select Level</option>
                          <option value="Beginner">Beginner (0-1 yrs)</option>
                          <option value="Intermediate">Intermediate (1-3 yrs)</option>
                          <option value="Advanced">Advanced (3+ yrs)</option>
                          <option value="Expert">Expert / Specialist</option>
                        </select>
                      </div>

                      <div>
                        <label style={{ display: "block", fontSize: "0.78rem", fontWeight: 600, color: "#cbd5e1", marginBottom: "4px" }}>
                          T-Shirt Size
                        </label>
                        <select
                          value={editRegForm.tshirtSize}
                          onChange={(e) => setEditRegForm({ ...editRegForm, tshirtSize: e.target.value })}
                          style={{ width: "100%", background: "#161b18", color: "#f8fafc", border: "1px solid rgba(255,255,255,0.14)", borderRadius: "6px", padding: "8px 12px", fontSize: "0.84rem" }}
                        >
                          <option value="">Select Size</option>
                          <option value="XS">XS</option>
                          <option value="S">S</option>
                          <option value="M">M</option>
                          <option value="L">L</option>
                          <option value="XL">XL</option>
                          <option value="XXL">XXL</option>
                        </select>
                      </div>
                    </div>
                  </div>
                )}

                {/* TAB 2: TEAM & MEMBERS */}
                {editRegActiveTab === "team" && (
                  <div style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
                    <div style={{ display: "flex", alignItems: "center", gap: "10px", padding: "10px 14px", background: "rgba(255,255,255,0.03)", borderRadius: "8px", border: "1px solid rgba(255,255,255,0.08)" }}>
                      <input
                        type="checkbox"
                        id="isTeamRegCheck"
                        checked={editRegForm.isTeam}
                        onChange={(e) => setEditRegForm({ ...editRegForm, isTeam: e.target.checked })}
                        style={{ width: "18px", height: "18px", accentColor: "#b4f046", cursor: "pointer" }}
                      />
                      <label htmlFor="isTeamRegCheck" style={{ cursor: "pointer", fontSize: "0.85rem", fontWeight: 600, color: "#f8fafc" }}>
                        Team Registration (Enable if registering as a team/group)
                      </label>
                    </div>

                    {editRegForm.isTeam && (
                      <div style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
                        <div>
                          <label style={{ display: "block", fontSize: "0.78rem", fontWeight: 600, color: "#cbd5e1", marginBottom: "4px" }}>
                            Team Name *
                          </label>
                          <input
                            type="text"
                            value={editRegForm.teamName}
                            onChange={(e) => setEditRegForm({ ...editRegForm, teamName: e.target.value })}
                            className="input"
                            placeholder="e.g. CyberKnights"
                            style={{ width: "100%", background: "#161b18", color: "#f8fafc", border: "1px solid rgba(255,255,255,0.14)", borderRadius: "6px", padding: "8px 12px", fontSize: "0.84rem" }}
                          />
                        </div>

                        {/* Teammates section */}
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", borderTop: "1px solid rgba(255,255,255,0.08)", paddingTop: "12px" }}>
                          <div>
                            <div style={{ fontSize: "0.85rem", fontWeight: 700, color: "#7dd3fc" }}>
                              Teammates ({editRegForm.teammates.length})
                            </div>
                            <div style={{ fontSize: "0.72rem", color: "#94a3b8" }}>
                              Leader is {editRegForm.fullName || "the primary registrant"}
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={handleAddTeammate}
                            className="btn btn-secondary btn-sm"
                            style={{ padding: "4px 10px", fontSize: "0.78rem", display: "inline-flex", alignItems: "center", gap: "4px" }}
                          >
                            + Add Teammate
                          </button>
                        </div>

                        {editRegForm.teammates.length === 0 ? (
                          <div style={{ textAlign: "center", padding: "1.5rem", background: "rgba(255,255,255,0.02)", borderRadius: "8px", border: "1px dashed rgba(255,255,255,0.12)", color: "#94a3b8", fontSize: "0.8rem" }}>
                            No teammates added yet. Click "+ Add Teammate" to add members.
                          </div>
                        ) : (
                          <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
                            {editRegForm.teammates.map((tm, idx) => (
                              <div
                                key={idx}
                                style={{
                                  background: "rgba(255,255,255,0.03)",
                                  border: "1px solid rgba(255,255,255,0.08)",
                                  borderRadius: "8px",
                                  padding: "12px",
                                  display: "flex",
                                  flexDirection: "column",
                                  gap: "8px",
                                }}
                              >
                                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                                  <span style={{ fontSize: "0.78rem", fontWeight: 700, color: "#b4f046" }}>
                                    Teammate #{idx + 1}
 </span>
                                  <button
                                    type="button"
                                    onClick={() => handleRemoveTeammate(idx)}
                                    className="btn btn-ghost btn-sm"
                                    style={{ color: "#f87171", fontSize: "0.74rem", padding: "2px 8px" }}
                                  >
                                    Remove
                                  </button>
                                </div>

                                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: "8px" }}>
                                  <div>
                                    <input
                                      type="text"
                                      placeholder="Full Name *"
                                      value={tm.name}
                                      onChange={(e) => handleUpdateTeammate(idx, "name", e.target.value)}
                                      style={{ width: "100%", background: "#161b18", color: "#f8fafc", border: "1px solid rgba(255,255,255,0.12)", borderRadius: "6px", padding: "6px 8px", fontSize: "0.78rem" }}
                                    />
                                  </div>
                                  <div>
                                    <input
                                      type="email"
                                      placeholder="Email"
                                      value={tm.email}
                                      onChange={(e) => handleUpdateTeammate(idx, "email", e.target.value)}
                                      style={{ width: "100%", background: "#161b18", color: "#f8fafc", border: "1px solid rgba(255,255,255,0.12)", borderRadius: "6px", padding: "6px 8px", fontSize: "0.78rem" }}
                                    />
                                  </div>
                                  <div>
                                    <input
                                      type="tel"
                                      placeholder="Phone"
                                      value={tm.phone || ""}
                                      onChange={(e) => handleUpdateTeammate(idx, "phone", e.target.value)}
                                      style={{ width: "100%", background: "#161b18", color: "#f8fafc", border: "1px solid rgba(255,255,255,0.12)", borderRadius: "6px", padding: "6px 8px", fontSize: "0.78rem" }}
                                    />
                                  </div>
                                  <div>
                                    <input
                                      type="text"
                                      placeholder="USN / Student ID"
                                      value={tm.usn || ""}
                                      onChange={(e) => handleUpdateTeammate(idx, "usn", e.target.value)}
                                      style={{ width: "100%", background: "#161b18", color: "#f8fafc", border: "1px solid rgba(255,255,255,0.12)", borderRadius: "6px", padding: "6px 8px", fontSize: "0.78rem" }}
                                    />
                                  </div>
                                  <div>
                                    <input
                                      type="text"
                                      placeholder="College / Org"
                                      value={tm.college || ""}
                                      onChange={(e) => handleUpdateTeammate(idx, "college", e.target.value)}
                                      style={{ width: "100%", background: "#161b18", color: "#f8fafc", border: "1px solid rgba(255,255,255,0.12)", borderRadius: "6px", padding: "6px 8px", fontSize: "0.78rem" }}
                                    />
                                  </div>
                                  <div>
                                    <input
                                      type="text"
                                      placeholder="Branch / Dept"
                                      value={tm.branch || ""}
                                      onChange={(e) => handleUpdateTeammate(idx, "branch", e.target.value)}
                                      style={{ width: "100%", background: "#161b18", color: "#f8fafc", border: "1px solid rgba(255,255,255,0.12)", borderRadius: "6px", padding: "6px 8px", fontSize: "0.78rem" }}
                                    />
                                  </div>
                                  <div>
                                    <input
                                      type="text"
                                      placeholder="Semester"
                                      value={tm.semester || ""}
                                      onChange={(e) => handleUpdateTeammate(idx, "semester", e.target.value)}
                                      style={{ width: "100%", background: "#161b18", color: "#f8fafc", border: "1px solid rgba(255,255,255,0.12)", borderRadius: "6px", padding: "6px 8px", fontSize: "0.78rem" }}
                                    />
                                  </div>
                                  <div>
                                    <input
                                      type="text"
                                      placeholder="Role / Skill"
                                      value={tm.role || ""}
                                      onChange={(e) => handleUpdateTeammate(idx, "role", e.target.value)}
                                      style={{ width: "100%", background: "#161b18", color: "#f8fafc", border: "1px solid rgba(255,255,255,0.12)", borderRadius: "6px", padding: "6px 8px", fontSize: "0.78rem" }}
                                    />
                                  </div>
                                  <div>
                                    <input
                                      type="url"
                                      placeholder="GitHub Profile"
                                      value={tm.github || ""}
                                      onChange={(e) => handleUpdateTeammate(idx, "github", e.target.value)}
                                      style={{ width: "100%", background: "#161b18", color: "#f8fafc", border: "1px solid rgba(255,255,255,0.12)", borderRadius: "6px", padding: "6px 8px", fontSize: "0.78rem" }}
                                    />
                                  </div>
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )}

                {/* TAB 3: PROJECT & LINKS */}
                {editRegActiveTab === "project" && (
                  <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
                    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))", gap: "12px" }}>
                      <div>
                        <label style={{ display: "block", fontSize: "0.78rem", fontWeight: 600, color: "#cbd5e1", marginBottom: "4px" }}>
                          Project / Prototype Title
                        </label>
                        <input
                          type="text"
                          value={editRegForm.projectTitle}
                          onChange={(e) => setEditRegForm({ ...editRegForm, projectTitle: e.target.value })}
                          className="input"
                          placeholder="e.g. AI-driven Supply Chain Optimizer"
                          style={{ width: "100%", background: "#161b18", color: "#f8fafc", border: "1px solid rgba(255,255,255,0.14)", borderRadius: "6px", padding: "8px 12px", fontSize: "0.84rem" }}
                        />
                      </div>

                      <div>
                        <label style={{ display: "block", fontSize: "0.78rem", fontWeight: 600, color: "#cbd5e1", marginBottom: "4px" }}>
                          Track Preference
                        </label>
                        <input
                          type="text"
                          value={editRegForm.trackPreference}
                          onChange={(e) => setEditRegForm({ ...editRegForm, trackPreference: e.target.value })}
                          className="input"
                          placeholder="e.g. AI & Machine Learning, Web3"
                          style={{ width: "100%", background: "#161b18", color: "#f8fafc", border: "1px solid rgba(255,255,255,0.14)", borderRadius: "6px", padding: "8px 12px", fontSize: "0.84rem" }}
                        />
                      </div>

                      <div style={{ gridColumn: "1 / -1" }}>
                        <label style={{ display: "block", fontSize: "0.78rem", fontWeight: 600, color: "#cbd5e1", marginBottom: "4px" }}>
 Declared Problem Statement / Challenge
                        </label>
                        <input
                          type="text"
                          value={editRegForm.problemStatement}
                          onChange={(e) => setEditRegForm({ ...editRegForm, problemStatement: e.target.value })}
                          className="input"
                          placeholder="e.g. PS01: Real-Time Disaster Response Coordination or Custom Challenge"
                          style={{ width: "100%", background: "#161b18", color: "#f8fafc", border: "1px solid rgba(255,255,255,0.14)", borderRadius: "6px", padding: "8px 12px", fontSize: "0.84rem" }}
                        />
                      </div>
                    </div>

                    <div>
                      <label style={{ display: "block", fontSize: "0.78rem", fontWeight: 600, color: "#cbd5e1", marginBottom: "4px" }}>
                        Project Synopsis / Pitch
                      </label>
                      <textarea
                        rows={3}
                        value={editRegForm.projectIdea}
                        onChange={(e) => setEditRegForm({ ...editRegForm, projectIdea: e.target.value })}
                        placeholder="Brief overview of the project idea, architecture, or objectives..."
                        style={{ width: "100%", background: "#161b18", color: "#f8fafc", border: "1px solid rgba(255,255,255,0.14)", borderRadius: "6px", padding: "8px 12px", fontSize: "0.84rem" }}
                      />
                    </div>

                    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))", gap: "12px" }}>
                      <div>
                        <label style={{ display: "block", fontSize: "0.78rem", fontWeight: 600, color: "#cbd5e1", marginBottom: "4px" }}>
                          GitHub URL
                        </label>
                        <input
                          type="url"
                          value={editRegForm.githubUrl}
                          onChange={(e) => setEditRegForm({ ...editRegForm, githubUrl: e.target.value })}
                          placeholder="https://github.com/..."
                          style={{ width: "100%", background: "#161b18", color: "#f8fafc", border: "1px solid rgba(255,255,255,0.14)", borderRadius: "6px", padding: "8px 12px", fontSize: "0.84rem" }}
                        />
                      </div>

                      <div>
                        <label style={{ display: "block", fontSize: "0.78rem", fontWeight: 600, color: "#cbd5e1", marginBottom: "4px" }}>
                          LinkedIn URL
                        </label>
                        <input
                          type="url"
                          value={editRegForm.linkedinUrl}
                          onChange={(e) => setEditRegForm({ ...editRegForm, linkedinUrl: e.target.value })}
                          placeholder="https://linkedin.com/in/..."
                          style={{ width: "100%", background: "#161b18", color: "#f8fafc", border: "1px solid rgba(255,255,255,0.14)", borderRadius: "6px", padding: "8px 12px", fontSize: "0.84rem" }}
                        />
                      </div>

                      <div>
                        <label style={{ display: "block", fontSize: "0.78rem", fontWeight: 600, color: "#cbd5e1", marginBottom: "4px" }}>
                          Portfolio / Website URL
                        </label>
                        <input
                          type="url"
                          value={editRegForm.portfolioUrl}
                          onChange={(e) => setEditRegForm({ ...editRegForm, portfolioUrl: e.target.value })}
                          placeholder="https://myportfolio.com"
                          style={{ width: "100%", background: "#161b18", color: "#f8fafc", border: "1px solid rgba(255,255,255,0.14)", borderRadius: "6px", padding: "8px 12px", fontSize: "0.84rem" }}
                        />
                      </div>

                      <div>
                        <label style={{ display: "block", fontSize: "0.78rem", fontWeight: 600, color: "#cbd5e1", marginBottom: "4px" }}>
                          Resume / CV URL
                        </label>
                        <input
                          type="url"
                          value={editRegForm.resumeUrl}
                          onChange={(e) => setEditRegForm({ ...editRegForm, resumeUrl: e.target.value })}
                          placeholder="https://drive.google.com/..."
                          style={{ width: "100%", background: "#161b18", color: "#f8fafc", border: "1px solid rgba(255,255,255,0.14)", borderRadius: "6px", padding: "8px 12px", fontSize: "0.84rem" }}
                        />
                      </div>
                    </div>
                  </div>
                )}

                {/* TAB 4: STATUS & NOTES */}
                {editRegActiveTab === "status" && (
                  <div style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
                    <div>
                      <label style={{ display: "block", fontSize: "0.78rem", fontWeight: 600, color: "#cbd5e1", marginBottom: "6px" }}>
                        Registration Status *
                      </label>
                      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(130px, 1fr))", gap: "8px" }}>
                        {REGISTRATION_STATUSES.map((st) => (
                          <button
                            key={st}
                            type="button"
                            onClick={() => setEditRegForm({ ...editRegForm, status: st })}
                            style={{
                              padding: "10px",
                              borderRadius: "8px",
                              border: editRegForm.status === st
                                ? "2px solid #b4f046"
                                : "1px solid rgba(255,255,255,0.12)",
                              background: editRegForm.status === st
                                ? "rgba(125, 211, 252, 0.2)"
                                : "rgba(255,255,255,0.02)",
                              color: editRegForm.status === st ? "#b4f046" : "#94a3b8",
                              fontWeight: 700,
                              fontSize: "0.8rem",
                              cursor: "pointer",
                              textTransform: "uppercase",
                              transition: "all 0.15s ease",
                            }}
                          >
                            {st}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <label style={{ display: "block", fontSize: "0.78rem", fontWeight: 600, color: "#cbd5e1", marginBottom: "4px" }}>
                        Organizer Internal Notes
                      </label>
                      <textarea
                        rows={4}
                        value={editRegForm.notes}
                        onChange={(e) => setEditRegForm({ ...editRegForm, notes: e.target.value })}
                        placeholder="Private notes regarding eligibility, payment, booth allotment, or check-in verification..."
                        style={{ width: "100%", background: "#161b18", color: "#f8fafc", border: "1px solid rgba(255,255,255,0.14)", borderRadius: "6px", padding: "8px 12px", fontSize: "0.84rem" }}
                      />
                    </div>
                  </div>
                )}
              </div>

              {/* Modal Footer */}
              <div className="gfz-modal-footer">
                <button
                  type="button"
                  disabled={regSaving}
                  onClick={() => setEditRegModalOpen(false)}
                  className="btn btn-secondary"
                  style={{ padding: "8px 16px", fontSize: "0.85rem" }}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={regSaving || isReadOnly}
                  className="btn btn-primary"
                  style={{ padding: "8px 20px", fontSize: "0.85rem", display: "inline-flex", alignItems: "center", gap: "6px" }}
                >
                  {regSaving ? (
                    <>
                      <div className="spinner-border" style={{ width: "14px", height: "14px", border: "2px solid #fff", borderTopColor: "transparent", borderRadius: "50%", animation: "spin 0.8s linear infinite" }} />
                      <span>Saving Changes...</span>
                    </>
                  ) : (
                    <span>Save Registration Details</span>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Professional Dark-Mode Confirmation Modal */}
      {confirmDialog.isOpen && (
        <div
          className="modal-overlay gfz-confirm-overlay"
          style={{ zIndex: 1100 }}
          onClick={() => {
            if (!confirmDialog.isLoading) {
              setConfirmDialog((prev) => ({ ...prev, isOpen: false, error: null }));
            }
          }}
        >
          <div
            className="modal-panel gfz-confirm-panel"
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-labelledby="gfz-confirm-title"
          >
            {/* Header with Icon, Title, Badge & Close Button */}
            <div className="gfz-confirm-header">
              <div
                className={`gfz-confirm-icon-wrap ${
                  confirmDialog.confirmVariant === "danger"
                    ? "gfz-confirm-icon-danger"
                    : confirmDialog.confirmVariant === "warning"
                    ? "gfz-confirm-icon-warning"
                    : "gfz-confirm-icon-primary"
                }`}
              >
                {confirmDialog.confirmVariant === "danger" ? (
                  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <polyline points="3 6 5 6 21 6" />
                    <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
                    <line x1="10" y1="11" x2="10" y2="17" />
                    <line x1="14" y1="11" x2="14" y2="17" />
                  </svg>
                ) : confirmDialog.confirmVariant === "warning" ? (
                  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z" />
                    <line x1="12" y1="9" x2="12" y2="13" />
                    <line x1="12" y1="17" x2="12.01" y2="17" />
                  </svg>
                ) : (
                  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <circle cx="12" cy="12" r="10" />
                    <line x1="12" y1="16" x2="12" y2="12" />
                    <line x1="12" y1="8" x2="12.01" y2="8" />
                  </svg>
                )}
              </div>

              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                  <h3 id="gfz-confirm-title" className="gfz-confirm-title">
                    {confirmDialog.title}
                  </h3>
                  {confirmDialog.badge && (
                    <span
                      className={`gfz-confirm-badge ${
                        confirmDialog.badgeVariant === "danger"
                          ? "gfz-confirm-badge-danger"
                          : confirmDialog.badgeVariant === "warning"
                          ? "gfz-confirm-badge-warning"
                          : "gfz-confirm-badge-info"
                      }`}
                    >
                      {confirmDialog.badge}
 </span>
                  )}
                </div>
                {confirmDialog.subtitle && (
                  <p className="gfz-confirm-subtitle">{confirmDialog.subtitle}</p>
                )}
              </div>

              <button
                type="button"
                className="gfz-confirm-close-btn"
                disabled={confirmDialog.isLoading}
                onClick={() => setConfirmDialog((prev) => ({ ...prev, isOpen: false, error: null }))}
                title="Cancel and close"
                aria-label="Close dialog"
              >
                </button>
            </div>

            {/* Context Details Card */}
            {confirmDialog.details && confirmDialog.details.length > 0 && (
              <div className="gfz-confirm-details-card">
                {confirmDialog.details.map((item, idx) => (
                  <div key={idx} className="gfz-confirm-detail-row">
                    <span className="gfz-confirm-detail-label">{item.label}</span>
                    <span className="gfz-confirm-detail-val" title={item.value}>
                      {item.value}
 </span>
                  </div>
                ))}
              </div>
            )}

            {/* Irreversible Warning Callout */}
            {confirmDialog.warningText && (
              <div
                className={`gfz-confirm-warning-box ${
                  confirmDialog.confirmVariant === "danger"
                    ? "gfz-confirm-warning-box-danger"
                    : "gfz-confirm-warning-box-warning"
                }`}
              >
                <span className="gfz-confirm-warning-icon">
                  {confirmDialog.confirmVariant === "danger" ? "!" : "i"}
 </span>
                <span className="gfz-confirm-warning-text">{confirmDialog.warningText}</span>
              </div>
            )}

            {/* Inline Error Notice */}
            {confirmDialog.error && (
              <div className="gfz-confirm-error-box">
                
                <span style={{ flex: 1 }}>{confirmDialog.error}</span>
              </div>
            )}

            {/* Actions Footer */}
            <div className="gfz-confirm-actions">
              <button
                type="button"
                disabled={confirmDialog.isLoading}
                onClick={() => setConfirmDialog((prev) => ({ ...prev, isOpen: false, error: null }))}
                className="btn btn-secondary gfz-confirm-btn-cancel"
              >
                {confirmDialog.cancelText || "Cancel"}
              </button>

              <button
                type="button"
                disabled={confirmDialog.isLoading}
                onClick={() => confirmDialog.onConfirm()}
                className={`btn ${
                  confirmDialog.confirmVariant === "danger"
                    ? "gfz-confirm-btn-danger"
                    : confirmDialog.confirmVariant === "warning"
                    ? "gfz-confirm-btn-warning"
                    : "btn-primary"
                }`}
              >
                {confirmDialog.isLoading ? (
                  <>
                    <div
                      className="spinner-border"
                      style={{
                        width: "14px",
                        height: "14px",
                        border: "2px solid #fff",
                        borderTopColor: "transparent",
                        borderRadius: "50%",
                        animation: "spin 0.8s linear infinite",
                      }}
                    />
                    <span>Deleting...</span>
                  </>
                ) : (
                  <span>{confirmDialog.confirmText || "Confirm"}</span>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
      {/* =================================================================== */}
      {/* EVALUATION MANAGER MODAL                                            */}
      {/* =================================================================== */}
      {evalModalOpen && selectedEvalEvent && (
        <EvaluationManagerModal
          event={selectedEvalEvent}
          onClose={() => setEvalModalOpen(false)}
          isReadOnly={isReadOnly}
        />
      )}

      {/* Scoped CSS for Admin Event Tabs, Filters, Responsive Cards, Grids and Dialogs */}
      <style>{`
        /* ------------------------------------------------------------------ */
        /* Grids and Responsive Form Layouts                                   */
        /* ------------------------------------------------------------------ */
        .gfz-grid-2 {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 12px;
        }

        .gfz-grid-4 {
          display: grid;
          grid-template-columns: repeat(4, 1fr);
          gap: 10px;
          align-items: center;
        }

        .gfz-schedule-row {
          display: grid;
          grid-template-columns: 140px 1fr 140px 32px;
          gap: 8px;
          align-items: center;
          background: rgba(255, 255, 255, 0.03);
          padding: 8px;
          border-radius: 8px;
        }

        .gfz-prize-row {
          display: grid;
          grid-template-columns: 1fr 140px 32px;
          gap: 8px;
          align-items: center;
          background: rgba(255, 255, 255, 0.03);
          padding: 8px;
          border-radius: 8px;
        }

        /* ------------------------------------------------------------------ */
        /* Main Filter Toolbar                                                */
        /* ------------------------------------------------------------------ */
        .gfz-filter-toolbar {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 12px;
          margin-bottom: 1.5rem;
          flex-wrap: wrap;
        }

        .gfz-filter-left {
          display: flex;
          align-items: center;
          gap: 12px;
          flex-wrap: wrap;
          flex: 1;
        }


        .gfz-filter-selects {
          display: flex;
          align-items: center;
          gap: 8px;
          flex-wrap: wrap;
        }

        /* ------------------------------------------------------------------ */
        /* Custom Field Select Component (Dark-Mode & Responsive)            */
        /* ------------------------------------------------------------------ */
        .gfz-custom-select-wrap {
          position: relative;
          min-width: 175px;
        }

        .gfz-custom-select-trigger {
          width: 100%;
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 8px;
          background: #161b18;
          color: #f1f5f9;
          border: 1px solid rgba(255, 255, 255, 0.12);
          border-radius: 8px;
          padding: 7px 11px;
          font-size: 0.82rem;
          font-weight: 500;
          cursor: pointer;
          transition: all 0.15s ease;
          text-align: left;
          outline: none;
        }

        .gfz-custom-select-trigger:hover {
          border-color: rgba(125, 211, 252, 0.35);
          background: #111613;
        }

        .gfz-custom-select-trigger.open {
          border-color: #b4f046;
          box-shadow: 0 0 0 2px rgba(125, 211, 252, 0.25);
          background: #111613;
        }

        .gfz-custom-select-val {
          display: inline-flex;
          align-items: center;
          gap: 6px;
          min-width: 0;
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
        }

        .gfz-custom-select-icon {
          font-size: 0.95rem;
          line-height: 1;
          flex-shrink: 0;
        }

        .gfz-custom-select-label-full {
          display: inline;
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
        }

        .gfz-custom-select-label-short {
          display: none;
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
        }

        .gfz-custom-select-arrow {
          flex-shrink: 0;
          color: #94a3b8;
          transition: transform 0.2s ease, color 0.15s ease;
        }

        .gfz-custom-select-trigger.open .gfz-custom-select-arrow {
          transform: rotate(180deg);
          color: #b4f046;
        }

        .gfz-custom-select-menu {
          position: absolute;
          top: calc(100% + 5px);
          z-index: 100;
          background: #111613;
          border: 1px solid rgba(125, 211, 252, 0.28);
          border-radius: 12px;
          box-shadow: 0 16px 36px rgba(0, 0, 0, 0.85), 0 0 20px rgba(180, 240, 70, 0.1);
          backdrop-filter: blur(16px);
          -webkit-backdrop-filter: blur(16px);
          padding: 6px;
          min-width: 210px;
          max-height: 280px;
          overflow-y: auto;
          display: flex;
          flex-direction: column;
          gap: 2px;
          animation: gfzDropdownIn 0.15s cubic-bezier(0.16, 1, 0.3, 1);
        }

        @keyframes gfzDropdownIn {
          from {
            opacity: 0;
            transform: translateY(-4px) scale(0.98);
          }
          to {
            opacity: 1;
            transform: translateY(0) scale(1);
          }
        }

        .gfz-custom-select-menu.gfz-align-left {
          left: 0;
          right: auto;
        }

        .gfz-custom-select-menu.gfz-align-right {
          right: 0;
          left: auto;
        }

        .gfz-custom-select-option {
          width: 100%;
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 10px;
          padding: 8px 10px;
          background: transparent;
          border: none;
          border-radius: 8px;
          color: #cbd5e1;
          font-size: 0.82rem;
          font-weight: 500;
          cursor: pointer;
          text-align: left;
          transition: all 0.12s ease;
        }

        .gfz-custom-select-option:hover {
          background: rgba(255, 255, 255, 0.06);
          color: #f8fafc;
        }

        .gfz-custom-select-option.selected {
          background: rgba(125, 211, 252, 0.15);
          color: #b4f046;
          font-weight: 600;
        }

        .gfz-opt-label {
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }


        .gfz-search-wrap {
          display: flex;
          align-items: center;
          min-width: 240px;
        }

        .gfz-search-input {
          width: 100%;
          background: #161b18;
          color: #f1f5f9;
          border: 1px solid rgba(255, 255, 255, 0.12);
          border-radius: 8px;
          padding: 8px 14px;
          font-size: 0.84rem;
          outline: none;
          transition: all 0.15s ease;
        }

        .gfz-search-input:focus {
          border-color: #b4f046;
          box-shadow: 0 0 0 2px rgba(125, 211, 252, 0.2);
        }

        /* ------------------------------------------------------------------ */
        /* Events Grid                                                        */
        /* ------------------------------------------------------------------ */
        .gfz-events-grid {
          display: grid;
          grid-template-columns: repeat(auto-fill, minmax(min(100%, 340px), 1fr));
          gap: 1.25rem;
        }

        /* ------------------------------------------------------------------ */
        /* Modals & Panels                                                    */
        /* ------------------------------------------------------------------ */
        .gfz-modal-panel {
          max-width: 980px;
          width: 95vw;
          max-height: 90vh;
          display: flex;
          flex-direction: column;
          background: #141916;
          background-color: #141916;
          border: 1px solid rgba(255, 255, 255, 0.11);
          border-radius: 16px;
          padding: 1.5rem 1.75rem;
          box-shadow: 0 25px 60px -15px rgba(0, 0, 0, 0.85);
        }

        .gfz-reg-modal-panel {
          max-width: 980px;
        }

        .gfz-modal-header {
          display: flex;
          justify-content: space-between;
          align-items: flex-start;
          gap: 12px;
          border-bottom: 1px solid rgba(255, 255, 255, 0.08);
          padding-bottom: 12px;
          margin-bottom: 12px;
        }

        .gfz-modal-footer {
          display: flex;
          justify-content: space-between;
          align-items: center;
          border-top: 1px solid rgba(255, 255, 255, 0.08);
          padding-top: 14px;
          margin-top: 14px;
          gap: 10px;
        }


        .gfz-admin-tabs-dropdown-bar {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 12px;
          margin-bottom: 14px;
          background: #111613;
          border: 1px solid rgba(255, 255, 255, 0.09);
          padding: 8px 12px;
          border-radius: 10px;
          flex-shrink: 0;
        }

        .gfz-admin-tabs-dropdown-bar .gfz-custom-select-wrap {
          flex: 1;
          min-width: 0;
        }

        .gfz-admin-tabs-dropdown-bar .gfz-custom-select-trigger {
          background: #111613;
          border-color: rgba(125, 211, 252, 0.28);
          font-weight: 600;
          font-size: 0.85rem;
          padding: 7px 12px;
        }

        .gfz-admin-tabs-dropdown-bar .gfz-custom-select-trigger:hover {
          border-color: #b4f046;
          background: #111613;
        }

        .gfz-tab-counter-badge {
          font-size: 0.74rem;
          font-weight: 700;
          color: #b4f046;
          background: rgba(125, 211, 252, 0.16);
          border: 1px solid rgba(125, 211, 252, 0.3);
          padding: 4px 10px;
          border-radius: 9999px;
          white-space: nowrap;
          flex-shrink: 0;
        }

        .gfz-reg-mode-row {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 12px;
          margin-bottom: 0;
        }

        .gfz-form-select {
          width: 100%;
          background: #161b18;
          color: #f1f5f9;
          border: 1px solid rgba(255, 255, 255, 0.12);
          border-radius: 8px;
          padding: 8px 12px;
          font-size: 0.85rem;
          max-width: 100%;
          box-sizing: border-box;
          outline: none;
          cursor: pointer;
          transition: border-color 0.15s ease, box-shadow 0.15s ease;
        }

        .gfz-form-select:focus {
          border-color: #b4f046;
          box-shadow: 0 0 0 2px rgba(180, 240, 70, 0.18);
        }

        .gfz-form-select option {
          background: #161b18;
          color: #f1f5f9;
          padding: 8px 10px;
        }

        .gfz-segmented-tabs {
          display: flex;
          align-items: center;
          gap: 6px;
          background: rgba(22, 27, 24, 0.85);
          border: 1px solid rgba(255, 255, 255, 0.08);
          padding: 4px;
          border-radius: 8px;
        }

        .gfz-seg-btn {
          flex: 1;
          background: transparent;
          border: 1px solid transparent;
          color: #94a3b8;
          font-size: 0.78rem;
          font-weight: 600;
          padding: 6px 12px;
          border-radius: 6px;
          cursor: pointer;
          transition: all 0.15s ease;
          white-space: nowrap;
          text-align: center;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 6px;
        }

        .gfz-seg-btn.active {
          background: rgba(180, 240, 70, 0.16);
          border-color: rgba(180, 240, 70, 0.36);
          color: #b4f046;
          font-weight: 700;
        }

        .gfz-seg-btn:hover:not(.active) {
          color: #f1f5f9;
          background: rgba(255, 255, 255, 0.04);
        }

        .gfz-tab-nav {
          display: flex;
          justify-content: space-between;
          align-items: center;
          gap: 8px;
          margin-top: 12px;
          padding-top: 12px;
          border-top: 1px solid rgba(255, 255, 255, 0.08);
        }

        .gfz-btn-text-short {
          display: none;
        }

        .gfz-btn-text-full {
          display: inline;
        }

        .gfz-whatsapp-preview {
          background: rgba(18, 23, 20, 0.7);
          border: 1px dashed rgba(180, 240, 70, 0.35);
          border-radius: 10px;
          padding: 10px 14px;
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 12px;
          margin-top: 4px;
        }

        .gfz-whatsapp-btn {
          background: #25D366;
          color: #ffffff;
          font-size: 0.75rem;
          font-weight: 700;
          padding: 6px 12px;
          border-radius: 6px;
          white-space: nowrap;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          flex-shrink: 0;
        }

        /* ------------------------------------------------------------------ */
        /* Registrations Modal Elements                                       */
        /* ------------------------------------------------------------------ */
        .gfz-reg-modal-header {
          display: flex;
          justify-content: space-between;
          align-items: center;
          border-bottom: 1px solid rgba(255, 255, 255, 0.08);
          padding-bottom: 12px;
          margin-bottom: 12px;
          gap: 10px;
        }

        .gfz-reg-title-wrap {
          flex: 1;
          min-width: 0;
        }

        .gfz-reg-header-actions {
          display: flex;
          align-items: center;
          gap: 8px;
          flex-shrink: 0;
        }

        .gfz-reg-filter-bar {
          display: flex;
          flex-direction: column;
          gap: 10px;
          margin-bottom: 12px;
        }

        .gfz-reg-filter-top {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 8px;
          flex-wrap: wrap;
        }

        .gfz-reg-pills {
          display: flex;
          align-items: center;
          gap: 6px;
          overflow-x: auto;
          scrollbar-width: none;
          -webkit-overflow-scrolling: touch;
        }

        .gfz-reg-pills::-webkit-scrollbar {
          display: none;
        }

        .gfz-view-switcher {
          display: flex;
          align-items: center;
          gap: 4px;
          background: rgba(255, 255, 255, 0.04);
          padding: 3px;
          border-radius: 8px;
          border: 1px solid rgba(255, 255, 255, 0.08);
        }

        .gfz-reg-search-wrap {
          width: 100%;
        }

        .gfz-reg-content-wrap {
          overflow-y: auto;
          flex: 1;
          min-height: 0;
          border: 1px solid rgba(255, 255, 255, 0.06);
          border-radius: 8px;
        }

        /* Table View */
        .gfz-table-wrap {
          width: 100%;
          overflow-x: auto;
          -webkit-overflow-scrolling: touch;
        }

        .gfz-reg-table {
          width: 100%;
          min-width: 820px;
          border-collapse: collapse;
          font-size: 0.82rem;
          text-align: left;
        }

        .gfz-reg-table thead tr {
          background: rgba(255, 255, 255, 0.04);
          border-bottom: 1px solid rgba(255, 255, 255, 0.08);
          color: #94a3b8;
        }

        .gfz-reg-table th {
          padding: 10px 12px;
          font-weight: 600;
          white-space: nowrap;
        }

        .gfz-reg-table tbody tr {
          border-bottom: 1px solid rgba(255, 255, 255, 0.04);
          cursor: pointer;
          transition: background 0.15s ease;
        }

        .gfz-reg-table tbody tr:hover {
          background: rgba(255, 255, 255, 0.025);
        }

        .gfz-reg-table td {
          padding: 10px 12px;
          vertical-align: middle;
        }

        /* Status Selector */
        .gfz-status-select {
          background: #161b18;
          font-size: 0.74rem;
          font-weight: 700;
          border-radius: 6px;
          padding: 4px 8px;
          border: 1px solid rgba(255, 255, 255, 0.12);
          outline: none;
          cursor: pointer;
        }

        .gfz-status-select[data-status="confirmed"] { color: #b4f046; border-color: rgba(180, 240, 70, 0.3); }
        .gfz-status-select[data-status="waitlisted"] { color: #e7d8a8; border-color: rgba(231, 216, 168, 0.3); }
        .gfz-status-select[data-status="attended"] { color: #b4f046; border-color: rgba(96, 165, 250, 0.3); }
        .gfz-status-select[data-status="rejected"] { color: #f87171; border-color: rgba(248, 113, 113, 0.3); }

        /* Mobile Cards View */
        .gfz-reg-cards-list {
          display: flex;
          flex-direction: column;
          gap: 10px;
          padding: 10px;
        }

        .gfz-reg-card {
          background: rgba(22, 27, 24, 0.72);
          border: 1px solid rgba(255, 255, 255, 0.08);
          border-radius: 10px;
          padding: 12px 14px;
          display: flex;
          flex-direction: column;
          gap: 10px;
          transition: border-color 0.15s ease, background 0.15s ease;
        }

        .gfz-reg-card:hover {
          border-color: rgba(125, 211, 252, 0.25);
          background: rgba(22, 27, 24, 0.88);
        }

        .gfz-reg-card-head {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 8px;
          padding-bottom: 8px;
          border-bottom: 1px solid rgba(255, 255, 255, 0.06);
        }

        .gfz-ref-badge {
          font-family: monospace;
          font-weight: 700;
          color: #b4f046;
          font-size: 0.82rem;
          letter-spacing: 0.02em;
        }

        .gfz-reg-card-body {
          display: flex;
          flex-direction: column;
          gap: 8px;
        }

        .gfz-reg-card-name-row {
          display: flex;
          align-items: baseline;
          gap: 8px;
          flex-wrap: wrap;
        }

        .gfz-reg-name {
          font-size: 0.98rem;
          color: #f8fafc;
          font-weight: 700;
        }

        .gfz-reg-team-name {
          font-size: 0.78rem;
          color: #7dd3fc;
          font-weight: 600;
        }

        .gfz-reg-meta-grid {
          display: grid;
          grid-template-columns: repeat(auto-fill, minmax(200px, 1fr));
          gap: 6px 12px;
          font-size: 0.78rem;
        }

        .gfz-meta-item {
          display: flex;
          align-items: center;
          gap: 6px;
          color: #cbd5e1;
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
        }

        .gfz-meta-label {
          color: #64748b;
          font-weight: 600;
          font-size: 0.72rem;
          text-transform: uppercase;
          letter-spacing: 0.03em;
          flex-shrink: 0;
        }

        .gfz-meta-link {
          color: #b4f046;
          text-decoration: none;
          overflow: hidden;
          text-overflow: ellipsis;
        }

        .gfz-meta-link:hover {
          text-decoration: underline;
        }

        .gfz-reg-card-actions {
          display: flex;
          align-items: center;
          gap: 8px;
          padding-top: 8px;
          border-top: 1px solid rgba(255, 255, 255, 0.06);
        }

        /* ------------------------------------------------------------------ */
        /* RESPONSIVE BREAKPOINTS (Mobile & Tablet)                            */
        /* ------------------------------------------------------------------ */
        @media (max-width: 640px) {
          /* Toolbar on small phones */
          .gfz-filter-toolbar {
            flex-direction: column;
            align-items: stretch;
            gap: 10px;
          }

          .gfz-filter-left {
            flex-direction: column;
            align-items: stretch;
            gap: 8px;
            width: 100%;
          }


          .gfz-filter-selects {
            display: grid;
            grid-template-columns: repeat(auto-fit, minmax(130px, 1fr));
            gap: 8px;
            width: 100%;
          }

          .gfz-custom-select-wrap {
            width: 100%;
            min-width: 0;
          }

          .gfz-custom-select-trigger {
            padding: 8px 10px;
            font-size: 0.8rem;
          }

          .gfz-custom-select-label-full {
            display: none;
          }

          .gfz-custom-select-label-short {
            display: inline;
          }

          .gfz-custom-select-menu {
            max-width: calc(100vw - 28px);
          }

          .gfz-custom-select-menu.gfz-align-right {
            right: 0;
            left: auto;
          }

          .gfz-custom-select-menu.gfz-align-left {
            left: 0;
            right: auto;
          }

          .gfz-custom-select-option {
            padding: 9px 12px;
            font-size: 0.83rem;
          }


          .gfz-search-wrap {
            width: 100%;
            min-width: 0;
          }

          .gfz-search-input {
            width: 100%;
          }

          /* Form Grids collapse to single column */
          .gfz-grid-2 {
            grid-template-columns: 1fr !important;
            gap: 10px !important;
          }

          .gfz-grid-4 {
            grid-template-columns: 1fr 1fr !important;
            gap: 8px !important;
          }

          .gfz-schedule-row {
            grid-template-columns: 1fr 1fr !important;
            gap: 6px !important;
          }

          .gfz-schedule-row input:nth-child(2) {
            grid-column: span 2;
          }

          .gfz-prize-row {
            grid-template-columns: 1fr 110px 28px !important;
            gap: 6px !important;
          }

          /* Modal Panel Mobile Optimization */
          .gfz-modal-panel {
            width: 96vw !important;
            max-height: 94vh !important;
            padding: 1rem 0.85rem !important;
            border-radius: 1rem !important;
          }

          .gfz-modal-header h2 {
            font-size: 1.05rem !important;
          }


          .gfz-admin-tabs-dropdown-bar {
            flex-direction: column;
            align-items: stretch;
            gap: 8px;
          }

          .gfz-tab-counter-badge {
            align-self: flex-start;
          }

          .gfz-reg-mode-row {
            flex-direction: column;
            align-items: stretch;
            gap: 8px;
          }

          .gfz-segmented-tabs {
            width: 100%;
            display: grid;
            grid-template-columns: 1fr 1fr;
            gap: 4px;
          }

          .gfz-seg-btn {
            font-size: 0.74rem;
            padding: 8px 6px;
            white-space: normal;
            line-height: 1.25;
          }

          .gfz-form-select {
            font-size: 0.82rem !important;
            padding: 8px 10px !important;
          }

          .gfz-btn-text-short {
            display: inline !important;
          }

          .gfz-btn-text-full {
            display: none !important;
          }

          .gfz-tab-nav {
            gap: 6px;
          }

          .gfz-tab-nav .btn {
            font-size: 0.76rem !important;
            padding: 6px 10px !important;
          }

          .gfz-whatsapp-preview {
            flex-direction: column;
            align-items: stretch;
            gap: 10px;
          }

          .gfz-whatsapp-btn {
            width: 100%;
            text-align: center;
            justify-content: center;
          }

          /* Reg Modal Header on Mobile */
          .gfz-reg-modal-header {
            flex-direction: column;
            align-items: stretch;
            gap: 10px;
          }

          .gfz-reg-header-actions {
            justify-content: space-between;
            width: 100%;
          }

          .gfz-reg-header-actions .btn {
            flex: 1;
            justify-content: center;
          }

          .gfz-reg-filter-top {
            flex-direction: column;
            align-items: stretch;
            gap: 8px;
          }

          .gfz-reg-pills {
            width: 100%;
          }

          .gfz-reg-pills button {
            flex-shrink: 0;
            white-space: nowrap;
          }

          .gfz-view-switcher {
            width: 100%;
            justify-content: center;
          }

          .gfz-view-switcher button {
            flex: 1;
            text-align: center;
          }

          .gfz-modal-footer {
            flex-direction: column-reverse;
            gap: 8px;
          }

          .gfz-modal-footer .btn {
            width: 100%;
            justify-content: center;
          }
        }

        @media (min-width: 641px) and (max-width: 1024px) {
          /* Tablet optimization */
          .gfz-filter-toolbar {
            flex-wrap: wrap;
          }

          .gfz-filter-left {
            flex: 1 1 100%;
            margin-bottom: 8px;
          }

          .gfz-search-wrap {
            flex: 1 1 100%;
          }

          .gfz-grid-4 {
            grid-template-columns: 1fr 1fr;
          }
        }
        /* ------------------------------------------------------------------ */
        /* Modern Confirmation Modal Styles (Dark-Mode & Responsive)         */
        /* ------------------------------------------------------------------ */
        .gfz-confirm-overlay {
          position: fixed;
          inset: 0;
          z-index: 1100;
          background: rgba(3, 7, 18, 0.82);
          backdrop-filter: blur(12px);
          -webkit-backdrop-filter: blur(12px);
          display: flex;
          align-items: center;
          justify-content: center;
          padding: 16px;
          animation: gfzConfirmIn 0.2s cubic-bezier(0.16, 1, 0.3, 1);
        }

        @keyframes gfzConfirmIn {
          from {
            opacity: 0;
            transform: scale(0.96);
          }
          to {
            opacity: 1;
            transform: scale(1);
          }
        }

        .gfz-confirm-panel {
          width: 100%;
          max-width: 480px;
          background: #111613;
          border: 1px solid rgba(239, 68, 68, 0.35);
          box-shadow: 0 25px 60px -15px rgba(0, 0, 0, 0.9), 0 0 35px -5px rgba(239, 68, 68, 0.16);
          border-radius: 20px;
          padding: 22px 24px;
          color: #f8fafc;
          display: flex;
          flex-direction: column;
          gap: 16px;
        }

        .gfz-confirm-header {
          display: flex;
          align-items: flex-start;
          gap: 14px;
        }

        .gfz-confirm-icon-wrap {
          width: 44px;
          height: 44px;
          border-radius: 12px;
          display: flex;
          align-items: center;
          justify-content: center;
          flex-shrink: 0;
        }

        .gfz-confirm-icon-danger {
          background: rgba(239, 68, 68, 0.12);
          border: 1px solid rgba(239, 68, 68, 0.28);
          color: #f87171;
          box-shadow: 0 0 16px rgba(239, 68, 68, 0.2);
        }

        .gfz-confirm-icon-warning {
          background: rgba(231, 216, 168, 0.12);
          border: 1px solid rgba(231, 216, 168, 0.28);
          color: #e7d8a8;
          box-shadow: 0 0 16px rgba(231, 216, 168, 0.2);
        }

        .gfz-confirm-icon-primary {
          background: rgba(180, 240, 70, 0.1);
          border: 1px solid rgba(125, 211, 252, 0.28);
          color: #b4f046;
          box-shadow: 0 0 16px rgba(125, 211, 252, 0.2);
        }

        .gfz-confirm-title {
          margin: 0;
          font-size: 1.06rem;
          font-weight: 700;
          color: #f8fafc;
          line-height: 1.3;
        }

        .gfz-confirm-subtitle {
          margin: 4px 0 0 0;
          font-size: 0.8rem;
          color: #94a3b8;
          line-height: 1.4;
        }

        .gfz-confirm-badge {
          display: inline-flex;
          align-items: center;
          padding: 2px 7px;
          border-radius: 6px;
          font-size: 0.72rem;
          font-family: monospace;
          font-weight: 700;
          letter-spacing: 0.03em;
        }

        .gfz-confirm-badge-danger {
          background: rgba(239, 68, 68, 0.15);
          color: #fca5a5;
          border: 1px solid rgba(239, 68, 68, 0.3);
        }

        .gfz-confirm-badge-warning {
          background: rgba(231, 216, 168, 0.15);
          color: #e7d8a8;
          border: 1px solid rgba(231, 216, 168, 0.3);
        }

        .gfz-confirm-badge-info {
          background: rgba(180, 240, 70, 0.14);
          color: #7dd3fc;
          border: 1px solid rgba(180, 240, 70, 0.28);
        }

        .gfz-confirm-close-btn {
          background: transparent;
          border: none;
          color: #64748b;
          font-size: 1.15rem;
          cursor: pointer;
          padding: 2px 6px;
          border-radius: 6px;
          line-height: 1;
          transition: all 0.15s ease;
        }

        .gfz-confirm-close-btn:hover {
          color: #f8fafc;
          background: rgba(255, 255, 255, 0.08);
        }

        .gfz-confirm-details-card {
          background: rgba(18, 23, 20, 0.85);
          border: 1px solid rgba(255, 255, 255, 0.08);
          border-radius: 12px;
          padding: 12px 14px;
          display: flex;
          flex-direction: column;
          gap: 7px;
        }

        .gfz-confirm-detail-row {
          display: flex;
          align-items: center;
          justify-content: space-between;
          font-size: 0.8rem;
          gap: 12px;
        }

        .gfz-confirm-detail-label {
          color: #94a3b8;
          font-weight: 500;
          white-space: nowrap;
        }

        .gfz-confirm-detail-val {
          color: #e2e8f0;
          font-weight: 600;
          text-align: right;
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
        }

        .gfz-confirm-warning-box {
          display: flex;
          align-items: flex-start;
          gap: 10px;
          padding: 10px 12px;
          border-radius: 10px;
          font-size: 0.78rem;
          line-height: 1.45;
        }

        .gfz-confirm-warning-box-danger {
          background: rgba(239, 68, 68, 0.09);
          border: 1px solid rgba(239, 68, 68, 0.24);
          color: #fca5a5;
        }

        .gfz-confirm-warning-box-warning {
          background: rgba(231, 216, 168, 0.09);
          border: 1px solid rgba(231, 216, 168, 0.24);
          color: #e7d8a8;
        }

        .gfz-confirm-warning-icon {
          flex-shrink: 0;
          font-size: 0.95rem;
        }

        .gfz-confirm-warning-text {
          flex: 1;
        }

        .gfz-confirm-error-box {
          display: flex;
          align-items: center;
          gap: 8px;
          padding: 10px 12px;
          border-radius: 10px;
          background: rgba(220, 38, 38, 0.18);
          border: 1px solid #ef4444;
          color: #fecaca;
          font-size: 0.8rem;
          font-weight: 500;
        }

        .gfz-confirm-actions {
          display: flex;
          align-items: center;
          justify-content: flex-end;
          gap: 10px;
          margin-top: 4px;
        }

        .gfz-confirm-btn-cancel {
          padding: 8px 16px;
          font-size: 0.84rem;
          border-radius: 8px;
        }

        .gfz-confirm-btn-danger {
          background: linear-gradient(135deg, #ef4444 0%, #dc2626 100%);
          border: 1px solid #f87171;
          color: #ffffff;
          padding: 8px 18px;
          font-size: 0.84rem;
          font-weight: 600;
          border-radius: 8px;
          cursor: pointer;
          display: inline-flex;
          align-items: center;
          gap: 6px;
          box-shadow: 0 4px 14px rgba(239, 68, 68, 0.35);
          transition: all 0.15s ease;
        }

        .gfz-confirm-btn-danger:hover:not(:disabled) {
          background: linear-gradient(135deg, #f87171 0%, #ef4444 100%);
          box-shadow: 0 6px 18px rgba(239, 68, 68, 0.5);
          transform: translateY(-1px);
        }

        .gfz-confirm-btn-warning {
          background: linear-gradient(135deg, #e7d8a8 0%, #e7d8a8 100%);
          border: 1px solid #e7d8a8;
          color: #111613;
          padding: 8px 18px;
          font-size: 0.84rem;
          font-weight: 700;
          border-radius: 8px;
          cursor: pointer;
          display: inline-flex;
          align-items: center;
          gap: 6px;
          box-shadow: 0 4px 14px rgba(231, 216, 168, 0.35);
          transition: all 0.15s ease;
        }

        .gfz-confirm-btn-warning:hover:not(:disabled) {
          background: linear-gradient(135deg, #e7d8a8 0%, #e7d8a8 100%);
          box-shadow: 0 6px 18px rgba(231, 216, 168, 0.5);
          transform: translateY(-1px);
        }

        @media (max-width: 640px) {
          .gfz-confirm-overlay {
            padding: 12px;
            align-items: flex-end;
          }

          .gfz-confirm-panel {
            max-width: 100%;
            border-radius: 20px 20px 14px 14px;
            padding: 18px 16px;
          }

          .gfz-confirm-actions {
            flex-direction: column-reverse;
            gap: 8px;
          }

          .gfz-confirm-actions button {
            width: 100%;
            justify-content: center;
            padding: 10px 14px;
          }
        }
      `}</style>
    </div>
  );
}
