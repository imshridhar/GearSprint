import { z } from "zod";
import {
  EVENT_TYPES,
  EVENT_HOSTING_TYPES,
  EVENT_MODES,
  EVENT_STATUSES,
  REGISTRATION_STATUSES,
  DEFAULT_FORM_CONFIG,
  DEFAULT_EVALUATION_CRITERIA,
  COHOST_INQUIRY_STATUSES,
  COHOST_PARTNERSHIP_TYPES,
  COHOST_EVENT_MODES,
} from "../constants/index.js";

export const pushSubscriptionKeysSchema = z.object({
  p256dh: z.string().min(1),
  auth: z.string().min(1),
});

export const pushSubscriptionInputSchema = z.object({
  endpoint: z.string().url("Invalid push endpoint URL"),
  keys: pushSubscriptionKeysSchema,
  userAgent: z.string().optional().default(""),
});

export type PushSubscriptionInput = z.infer<typeof pushSubscriptionInputSchema>;

export const adminLoginSchema = z.object({
  email: z.string().email("Invalid email"),
  password: z.string().min(6, "Password must be at least 6 characters"),
  otp: z.string().length(6, "OTP must be exactly 6 digits").optional(),
});

export type AdminLoginInput = z.infer<typeof adminLoginSchema>;

export const adminCreateSchema = z.object({
  name: z.string().min(2, "Name must be at least 2 characters").max(100),
  email: z.string().email("Invalid email address"),
  password: z.string().min(8, "Password must be at least 8 characters"),
  role: z.enum(["superadmin", "admin"]).default("admin"),
  permission: z.enum(["read", "write"]).default("write"),
  status: z.enum(["active", "inactive"]).default("active"),
});

export type AdminCreateInput = z.infer<typeof adminCreateSchema>;

export const adminUpdateSchema = z.object({
  name: z.string().min(2).max(100).optional(),
  password: z.string().min(8).optional(),
  role: z.enum(["superadmin", "admin"]).optional(),
  permission: z.enum(["read", "write"]).optional(),
  status: z.enum(["active", "inactive"]).optional(),
});

export type AdminUpdateInput = z.infer<typeof adminUpdateSchema>;

// ---------------------------------------------------------------------------
// Events & Hackathons Validation Schemas
// ---------------------------------------------------------------------------

export const eventFormFieldConfigSchema = z.object({
  enabled: z.boolean().default(true),
  required: z.boolean().default(false),
  label: z.string().optional(),
  placeholder: z.string().optional(),
});

export const eventFormConfigSchema = z.object({
  fullName: eventFormFieldConfigSchema.extend({
    enabled: z.boolean().default(true),
    required: z.boolean().default(true),
  }).default({ enabled: true, required: true, label: "Full Name" }),
  usn: eventFormFieldConfigSchema.default({ enabled: true, required: true, label: "USN / Roll Number / Student ID" }),
  email: eventFormFieldConfigSchema.extend({
    enabled: z.boolean().default(true),
    required: z.boolean().default(true),
  }).default({ enabled: true, required: true, label: "Email Address" }),
  phone: eventFormFieldConfigSchema.default({ enabled: true, required: true, label: "Phone / WhatsApp" }),
  organization: eventFormFieldConfigSchema.default({ enabled: true, required: true, label: "College / University / Company" }),
  branch: eventFormFieldConfigSchema.default({ enabled: true, required: false, label: "Branch / Department" }),
  semester: eventFormFieldConfigSchema.default({ enabled: true, required: false, label: "Semester / Year" }),
  participantType: eventFormFieldConfigSchema.extend({
    options: z.array(z.string()).default(["Student", "Working Professional", "Researcher / Freelancer", "Startup Founder"]),
  }).default({ enabled: true, required: true, label: "Participant Role", options: ["Student", "Working Professional", "Researcher / Freelancer", "Startup Founder"] }),
  city: eventFormFieldConfigSchema.default({ enabled: true, required: false, label: "City & Region" }),
  teamRegistration: z.object({
    enabled: z.boolean().default(true),
    allowSolo: z.boolean().default(true),
    minTeamSize: z.number().int().min(1).max(10).default(2),
    maxTeamSize: z.number().int().min(1).max(20).default(4),
    requireTeamName: z.boolean().default(true),
    collectTeammateEmail: z.boolean().default(true),
    collectTeammateUsn: z.boolean().default(true),
    collectTeammatePhone: z.boolean().default(true),
    collectTeammateBranch: z.boolean().default(true),
    collectTeammateSemester: z.boolean().default(false),
    collectTeammateCollege: z.boolean().default(false),
    collectTeammateGithub: z.boolean().default(true),
  }).default({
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
  }),
  projectTitle: eventFormFieldConfigSchema.default({ enabled: true, required: false, label: "Project Title" }),
  problemStatement: eventFormFieldConfigSchema.extend({
    options: z.array(z.string()).default([]),
  }).default({ enabled: false, required: false, label: "Declared Problem Statement / Challenge", options: [] }),
  projectIdea: eventFormFieldConfigSchema.default({ enabled: true, required: false, label: "Project Synopsis / Pitch" }),
  trackPreference: eventFormFieldConfigSchema.extend({
    options: z.array(z.string()).default([]),
  }).default({ enabled: false, required: false, label: "Preferred Track / Theme", options: [] }),
  githubUrl: eventFormFieldConfigSchema.default({ enabled: true, required: false, label: "GitHub Profile URL" }),
  linkedinUrl: eventFormFieldConfigSchema.default({ enabled: true, required: false, label: "LinkedIn Profile URL" }),
  portfolioUrl: eventFormFieldConfigSchema.default({ enabled: false, required: false, label: "Portfolio URL" }),
  resumeUrl: eventFormFieldConfigSchema.default({ enabled: false, required: false, label: "Resume / CV Link" }),
  experienceLevel: eventFormFieldConfigSchema.extend({
    options: z.array(z.string()).default(["Beginner (0-1 yrs)", "Intermediate (1-3 yrs)", "Advanced / Professional (3+ yrs)"]),
  }).default({ enabled: true, required: false, label: "Experience Level", options: ["Beginner (0-1 yrs)", "Intermediate (1-3 yrs)", "Advanced / Professional (3+ yrs)"] }),
  tshirtSize: eventFormFieldConfigSchema.extend({
    options: z.array(z.string()).default(["S", "M", "L", "XL", "XXL"]),
  }).default({ enabled: false, required: false, label: "T-Shirt Size", options: ["S", "M", "L", "XL", "XXL"] }),
  mentor: eventFormFieldConfigSchema.default({
    enabled: false,
    required: false,
    label: "Mentor / Faculty Guide / Advisor",
  }),
  whatsappGroup: z
    .object({
      enabled: z.boolean().default(false),
      url: z.string().optional().default(""),
      title: z.string().optional().default("Join Official WhatsApp Group"),
      message: z
        .string()
        .optional()
        .default(
          "Connect with fellow participants, mentors, organizers, and get live event announcements.",
        ),
    })
    .default({
      enabled: false,
      url: "",
      title: "Join Official WhatsApp Group",
      message:
        "Connect with fellow participants, mentors, organizers, and get live event announcements.",
    }),
  customFields: z.array(
    z.object({
      id: z.string(),
      label: z.string().min(1),
      type: z.enum(["text", "textarea", "select", "checkbox"]).default("text"),
      required: z.boolean().default(false),
      placeholder: z.string().optional(),
      options: z.array(z.string()).optional(),
    }),
  ).default([]),
});

export type EventFormConfigInput = z.infer<typeof eventFormConfigSchema>;

export const eventScheduleItemSchema = z.object({
  time: z.string(),
  title: z.string(),
  speaker: z.string().optional().default(""),
  description: z.string().optional().default(""),
});

export const eventPrizeItemSchema = z.object({
  title: z.string(),
  amount: z.string(),
  description: z.string().optional().default(""),
  icon: z.string().optional().default("trophy"),
});

export const eventFaqItemSchema = z.object({
  question: z.string(),
  answer: z.string(),
});

export const eventWinnerItemSchema = z.object({
  rank: z.string().default("1st Place (Grand Champion)"),
  teamName: z.string().min(1, "Winner team name is required"),
  projectTitle: z.string().optional().default(""),
  projectDescription: z.string().optional().default(""),
  prizeWon: z.string().optional().default(""),
  members: z.string().optional().default(""),
  images: z.array(z.string()).default([]),
  demoUrl: z.string().optional().default(""),
  githubUrl: z.string().optional().default(""),
  badge: z.string().optional().default("Grand Champion"),
});

export type EventWinnerItem = z.infer<typeof eventWinnerItemSchema>;

export const eventCreateSchema = z.object({
  title: z.string().min(3, "Title must be at least 3 characters").max(160),
  slug: z.string().min(2).max(160).optional(),
  tagline: z.string().max(250).optional().default(""),
  description: z.string().min(10, "Description must be at least 10 characters"),
  eventType: z.enum(EVENT_TYPES).default("hackathon"),
  hostingType: z.enum(EVENT_HOSTING_TYPES).default("hosted_by"),
  partnerName: z.string().max(120).optional().default(""),
  partnerLogo: z.string().optional().default(""),
  partnerWebsite: z.string().optional().default(""),
  coverImage: z.string().optional().default(""),
  mode: z.enum(EVENT_MODES).default("online"),
  venue: z.string().max(200).optional().default("Virtual / Online"),
  startDate: z.string().or(z.date()),
  endDate: z.string().or(z.date()),
  registrationDeadline: z.string().or(z.date()).optional(),
  prizePool: z.string().max(150).optional().default(""),
  maxParticipants: z.number().int().min(0).optional().default(0),
  status: z.enum(EVENT_STATUSES).default("upcoming"),
  isFeatured: z.boolean().optional().default(false),
  isVisible: z.boolean().optional().default(true),
  featuredOrder: z.number().int().optional().default(0),
  registrationType: z.enum(["internal", "external"]).default("internal"),
  externalRegistrationUrl: z.string().url().optional().or(z.literal("")),
  formConfig: eventFormConfigSchema.default(DEFAULT_FORM_CONFIG),
  schedule: z.array(eventScheduleItemSchema).default([]),
  prizes: z.array(eventPrizeItemSchema).default([]),
  winners: z.array(eventWinnerItemSchema).default([]),
  rules: z.array(z.string()).default([]),
  faqs: z.array(eventFaqItemSchema).default([]),
  showProblemStatements: z.boolean().optional().default(true),
  problemStatements: z.array(z.string()).default([]),
});

export type EventCreateInput = z.infer<typeof eventCreateSchema>;
export const eventUpdateSchema = eventCreateSchema.partial();
export type EventUpdateInput = z.infer<typeof eventUpdateSchema>;

export const teammateSchema = z.object({
  name: z.string().min(1, "Teammate name is required"),
  email: z.string().email("Invalid teammate email").optional().or(z.literal("")).default(""),
  usn: z.string().optional().default(""),
  phone: z.string().optional().default(""),
  branch: z.string().optional().default(""),
  semester: z.string().optional().default(""),
  college: z.string().optional().default(""),
  role: z.string().optional().default(""),
  github: z.string().optional().default(""),
});

export const eventRegistrationCreateSchema = z.object({
  eventId: z.string().min(1, "Event ID is required"),
  fullName: z.string().min(2, "Full name must be at least 2 characters").max(100),
  usn: z.string().max(60).optional().default(""),
  email: z.string().email("Invalid email address").optional().or(z.literal("")).default(""),
  phone: z.string().optional().default(""),
  organization: z.string().max(150).optional().default(""),
  branch: z.string().max(100).optional().default(""),
  semester: z.string().max(60).optional().default(""),
  participantType: z.string().max(100).optional().default(""),
  city: z.string().max(100).optional().default(""),
  isTeam: z.boolean().default(false),
  teamName: z.string().max(100).optional().default(""),
  teamSize: z.number().int().min(1).max(20).optional().default(1),
  teammates: z.array(teammateSchema).default([]),
  projectTitle: z.string().max(200).optional().default(""),
  problemStatement: z.string().max(1000).optional().default(""),
  projectIdea: z.string().max(4000).optional().default(""),
  trackPreference: z.string().optional().default(""),
  githubUrl: z.string().optional().default(""),
  linkedinUrl: z.string().optional().default(""),
  portfolioUrl: z.string().optional().default(""),
  resumeUrl: z.string().optional().default(""),
  experienceLevel: z.string().optional().default(""),
  tshirtSize: z.string().optional().default(""),
  mentor: z.string().max(150).optional().default(""),
  customAnswers: z.record(z.any()).optional().default({}),
});

export type EventRegistrationCreateInput = z.infer<typeof eventRegistrationCreateSchema>;

export const eventRegistrationUpdateSchema = z.object({
  fullName: z.string().min(2, "Full name must be at least 2 characters").max(100).optional(),
  usn: z.string().max(60).optional(),
  email: z.string().email("Invalid email address").optional().or(z.literal("")),
  phone: z.string().optional(),
  organization: z.string().max(150).optional(),
  branch: z.string().max(100).optional(),
  semester: z.string().max(60).optional(),
  participantType: z.string().max(100).optional(),
  city: z.string().max(100).optional(),
  isTeam: z.boolean().optional(),
  teamName: z.string().max(100).optional(),
  teamSize: z.number().int().min(1).max(20).optional(),
  teammates: z.array(teammateSchema).optional(),
  projectTitle: z.string().max(200).optional(),
  problemStatement: z.string().max(1000).optional(),
  projectIdea: z.string().max(4000).optional(),
  trackPreference: z.string().optional(),
  githubUrl: z.string().optional(),
  linkedinUrl: z.string().optional(),
  portfolioUrl: z.string().optional(),
  resumeUrl: z.string().optional(),
  experienceLevel: z.string().optional(),
  tshirtSize: z.string().optional(),
  mentor: z.string().max(150).optional(),
  customAnswers: z.record(z.any()).optional(),
  status: z.enum(REGISTRATION_STATUSES).optional(),
  notes: z.string().max(2000).optional(),
  checkInAt: z.date().or(z.string()).optional(),
});

export type EventRegistrationUpdateInput = z.infer<typeof eventRegistrationUpdateSchema>;

// ---------------------------------------------------------------------------
// Evaluation & Evaluator Zod Schemas
// ---------------------------------------------------------------------------

export const evaluationCriterionSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1, "Criterion name is required").max(100),
  maxMarks: z.number().min(1, "Max marks must be at least 1").max(1000),
  description: z.string().optional().default(""),
});

export type EvaluationCriterionInput = z.infer<typeof evaluationCriterionSchema>;

export const eventEvaluationConfigSchema = z.object({
  enabled: z.boolean().default(false),
  publishResults: z.boolean().optional().default(false),
  publishedAt: z.string().or(z.date()).optional(),
  showDetailedScores: z.boolean().optional().default(true),
  publicNotice: z.string().optional().default(""),
  title: z.string().optional().default("Hackathon Evaluation & Scoring"),
  instructions: z.string().optional().default("Rate teams fairly based on the criteria below. Marks are saved in real-time."),
  criteria: z.array(evaluationCriterionSchema).default(DEFAULT_EVALUATION_CRITERIA),
  allowNotes: z.boolean().optional().default(true),
  allowPrizeNomination: z.boolean().optional().default(true),
});

export type EventEvaluationConfigInput = z.infer<typeof eventEvaluationConfigSchema>;

export const evaluatorCreateSchema = z.object({
  name: z.string().min(2, "Evaluator name must be at least 2 characters").max(100),
  role: z.string().optional().default("Judge"),
  organization: z.string().optional().default(""),
  assignedTrack: z.string().optional().default(""),
  durationHours: z.number().min(1).max(720).default(48),
  customCode: z.string().optional(),
  notes: z.string().optional().default(""),
});

export type EvaluatorCreateInput = z.infer<typeof evaluatorCreateSchema>;

export const evaluatorUpdateSchema = z.object({
  name: z.string().min(2).max(100).optional(),
  role: z.string().max(100).optional(),
  organization: z.string().max(150).optional(),
  assignedTrack: z.string().optional(),
  status: z.enum(["active", "revoked", "expired"]).optional(),
  expiresAt: z.string().or(z.date()).optional(),
  notes: z.string().max(2000).optional(),
});

export type EvaluatorUpdateInput = z.infer<typeof evaluatorUpdateSchema>;

export const evaluationScoreItemSchema = z.object({
  criterionId: z.string().min(1),
  criterionName: z.string().min(1),
  maxMarks: z.number().min(1),
  score: z.number().min(0),
  feedback: z.string().optional().default(""),
});

export const evaluationSubmissionInputSchema = z.object({
  registrationId: z.string().min(1, "Registration ID is required"),
  scores: z.array(evaluationScoreItemSchema).min(1, "At least one criterion score is required"),
  generalFeedback: z.string().max(3000).optional().default(""),
  recommendForPrize: z.boolean().optional().default(false),
  status: z.enum(["draft", "submitted"]).default("submitted"),
});

export type EvaluationSubmissionInput = z.infer<typeof evaluationSubmissionInputSchema>;

// ---------------------------------------------------------------------------
// Co-Host & Partnership Inquiry Zod Schemas
// ---------------------------------------------------------------------------

export const coHostInquiryCreateSchema = z.object({
  name: z.string().trim().min(2, "Full name must be at least 2 characters").max(120),
  email: z.string().trim().email("Please enter a valid email address").max(180),
  phone: z.string().trim().max(40).optional().default(""),
  organization: z.string().trim().min(2, "Organization or college name is required").max(180),
  roleTitle: z.string().trim().max(120).optional().default(""),
  partnershipType: z.enum(COHOST_PARTNERSHIP_TYPES).default("co_host"),
  eventTitle: z.string().trim().max(180).optional().default(""),
  eventMode: z.enum(COHOST_EVENT_MODES).default("hybrid"),
  expectedParticipants: z.string().trim().max(60).optional().default(""),
  preferredTimeline: z.string().trim().max(120).optional().default(""),
  city: z.string().trim().max(120).optional().default(""),
  websiteUrl: z.string().trim().max(300).optional().default(""),
  message: z.string().trim().min(10, "Please share a few details (at least 10 characters)").max(3000),
});

export type CoHostInquiryCreateInput = z.infer<typeof coHostInquiryCreateSchema>;

export const coHostInquiryUpdateSchema = z.object({
  status: z.enum(COHOST_INQUIRY_STATUSES).optional(),
  adminNotes: z.string().max(3000).optional(),
  assignedTo: z.string().max(120).optional(),
});

export type CoHostInquiryUpdateInput = z.infer<typeof coHostInquiryUpdateSchema>;
