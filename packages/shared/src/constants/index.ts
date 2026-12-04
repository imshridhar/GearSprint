/**
 * Generate a short readable collision-resistant reference ID (e.g. GFZ-K92X-4821)
 */
export function generateReferenceId(prefix = "GFZ"): string {
  const timePart = Date.now().toString(36).slice(-4).toUpperCase();
  const randPart = Math.floor(1000 + Math.random() * 9000).toString();
  return `${prefix}-${timePart}-${randPart}`;
}

// ---------------------------------------------------------------------------
// Events & Hackathons Constants
// ---------------------------------------------------------------------------

export const EVENT_TYPES = [
  "hackathon",
  "workshop",
  "meetup",
  "conference",
  "webinar",
  "coding_contest",
] as const;

export type EventType = (typeof EVENT_TYPES)[number];

export const EVENT_HOSTING_TYPES = [
  "hosted_by",
  "organized_by",
  "powered_by",
  "collaboration",
  "partner_event",
] as const;

export type EventHostingType = (typeof EVENT_HOSTING_TYPES)[number];

export const EVENT_MODES = ["online", "in_person", "hybrid"] as const;
export type EventMode = (typeof EVENT_MODES)[number];

export const EVENT_STATUSES = [
  "draft",
  "upcoming",
  "live",
  "completed",
  "cancelled",
] as const;
export type EventStatus = (typeof EVENT_STATUSES)[number];

export const REGISTRATION_STATUSES = [
  "confirmed",
  "pending",
  "waitlisted",
  "rejected",
  "attended",
] as const;
export type RegistrationStatus = (typeof REGISTRATION_STATUSES)[number];

export const DEFAULT_HACKATHON_TRACKS = [
  "AI & Autonomous Agentic Systems",
  "Full-Stack Web & Mobile Apps",
  "Web3 & Distributed Architectures",
  "Cloud Infrastructure, APIs & High-Concurrency",
  "Open Innovation & Sustainability",
];

export const DEFAULT_HACKATHON_PROBLEM_STATEMENTS = [
  "PS01: Real-Time Disaster Response Coordination & Geospatial Dispatch Platform",
  "PS02: Decentralized Patient Health Records on Zero-Knowledge Verification",
  "PS03: High-Concurrency Real-Time Fraud & Anomaly Detection Pipeline",
  "PS04: Precision Agriculture Supply Chain & Predictive Analytics Platform",
  "PS05: Open Innovation / Frontier Deep-Tech Self-Proposed Challenge",
];

export const DEFAULT_FORM_CONFIG = {
  fullName: { enabled: true, required: true, label: "Full Name", placeholder: "Enter Full Name" },
  usn: { enabled: true, required: true, label: "USN / Roll Number / Student ID", placeholder: "Enter USN / Roll Number / Student ID" },
  email: { enabled: true, required: true, label: "Email Address", placeholder: "Enter Email Address" },
  phone: { enabled: true, required: true, label: "Phone / WhatsApp", placeholder: "Enter Phone / WhatsApp Number" },
  organization: { enabled: true, required: true, label: "College / University / Company", placeholder: "Enter College / University / Organization Name" },
  branch: { enabled: true, required: false, label: "Branch / Department", placeholder: "Enter Branch / Department" },
  semester: { enabled: true, required: false, label: "Semester / Year", placeholder: "Enter Semester / Academic Year" },
  participantType: {
    enabled: true,
    required: true,
    label: "Participant Role",
    options: ["Student", "Working Professional", "Researcher / Freelancer", "Startup Founder"],
  },
  city: { enabled: true, required: false, label: "City & Region", placeholder: "Enter City & State" },
  teamRegistration: {
    enabled: true,
    allowSolo: true,
    minTeamSize: 2,
    maxTeamSize: 4,
    requireTeamName: true,
    collectTeammateEmail: true,
    collectTeammateUsn: true,
    collectTeammatePhone: true,
    collectTeammateBranch: true,
    collectTeammateSemester: false,
    collectTeammateCollege: false,
    collectTeammateGithub: true,
  },
  projectTitle: { enabled: true, required: false, label: "Project / Prototype Title", placeholder: "Enter Project / Prototype Title" },
  problemStatement: {
    enabled: false,
    required: false,
    label: "Declared Problem Statement / Challenge",
    placeholder: "Select or declare your problem statement...",
    options: [],
  },
  projectIdea: {
    enabled: true,
    required: false,
    label: "Project Synopsis / Pitch (Optional)",
    placeholder: "Enter brief project pitch / problem statement & planned stack...",
  },
  trackPreference: {
    enabled: false,
    required: false,
    label: "Preferred Track / Theme",
    options: [],
  },
  githubUrl: { enabled: true, required: false, label: "GitHub Profile URL", placeholder: "Enter GitHub Profile URL" },
  linkedinUrl: { enabled: true, required: false, label: "LinkedIn Profile URL", placeholder: "Enter LinkedIn Profile URL" },
  portfolioUrl: { enabled: false, required: false, label: "Portfolio / Website URL", placeholder: "Enter Portfolio Website URL" },
  resumeUrl: { enabled: false, required: false, label: "Resume / CV Link (Google Drive / Notion)", placeholder: "Enter Resume / CV Link" },
  experienceLevel: {
    enabled: true,
    required: false,
    label: "Experience Level",
    options: ["Beginner (0-1 yrs)", "Intermediate (1-3 yrs)", "Advanced / Professional (3+ yrs)"],
  },
  tshirtSize: {
    enabled: false,
    required: false,
    label: "T-Shirt Size (for offline swag)",
    options: ["S", "M", "L", "XL", "XXL"],
  },
  mentor: {
    enabled: false,
    required: false,
    label: "Mentor / Faculty Guide / Advisor",
    placeholder: "Enter Mentor / Faculty Guide Name",
  },
  whatsappGroup: {
    enabled: false,
    url: "",
    title: "Join Official WhatsApp Group",
    message: "Connect with fellow participants, mentors, organizers, and get live event announcements.",
  },
  customFields: [] as Array<{
    id: string;
    label: string;
    type: "text" | "textarea" | "select" | "checkbox";
    required: boolean;
    placeholder?: string;
    options?: string[];
  }>,
};

// ---------------------------------------------------------------------------
// Hackathon & Event Evaluation Constants & Presets
// ---------------------------------------------------------------------------

export type EvaluationCriterion = {
  id: string;
  name: string;
  maxMarks: number;
  description: string;
};

export const DEFAULT_EVALUATION_CRITERIA: EvaluationCriterion[] = [
  {
    id: "crit-1",
    name: "Innovation & Problem Solving",
    maxMarks: 25,
    description: "Originality of the idea, creative problem framing, and unique value proposition.",
  },
  {
    id: "crit-2",
    name: "Technical Execution & Architecture",
    maxMarks: 30,
    description: "Complexity, engineering depth, prototype functionality, and code robustness.",
  },
  {
    id: "crit-3",
    name: "UI / UX & Usability Design",
    maxMarks: 20,
    description: "Intuitive interface, seamless interaction, visual polish, and user experience.",
  },
  {
    id: "crit-4",
    name: "Practical Viability & Impact",
    maxMarks: 15,
    description: "Real-world scalability, market potential, feasibility, and societal utility.",
  },
  {
    id: "crit-5",
    name: "Pitch, Presentation & Q&A",
    maxMarks: 10,
    description: "Clarity of demonstration, articulate storytelling, and handling jury inquiries.",
  },
];

/**
 * Generate a clean, memorable temporary evaluator passcode (e.g. EVAL-8B2X-492)
 */
export function generateEvaluatorCode(prefix = "EVAL"): string {
  const chars = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ"; // exclude 0, 1, O, I to prevent human confusion
  let randomPart = "";
  for (let i = 0; i < 4; i++) {
    randomPart += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  const suffix = Math.floor(100 + Math.random() * 900).toString();
  return `${prefix}-${randomPart}-${suffix}`;
}

// ---------------------------------------------------------------------------
// Co-Host & Partnership Inquiry Constants
// ---------------------------------------------------------------------------

export const COHOST_INQUIRY_STATUSES = [
  "new",
  "reviewing",
  "contacted",
  "approved",
  "archived",
] as const;

export type CoHostInquiryStatus = (typeof COHOST_INQUIRY_STATUSES)[number];

export const COHOST_PARTNERSHIP_TYPES = [
  "co_host",
  "sponsor",
  "campus_partner",
  "community_partner",
] as const;

export type CoHostPartnershipType = (typeof COHOST_PARTNERSHIP_TYPES)[number];

export const COHOST_EVENT_MODES = [
  "online",
  "in_person",
  "hybrid",
  "undecided",
] as const;

export type CoHostEventMode = (typeof COHOST_EVENT_MODES)[number];
