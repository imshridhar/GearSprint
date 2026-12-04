/**
 * Mongoose models + connection helpers + Web Push for Events.
 */
import dns from "node:dns";
import mongoose, { Schema, type InferSchemaType, type Model } from "mongoose";
import webpush from "web-push";
import {
  generateReferenceId,
  EVENT_TYPES,
  EVENT_HOSTING_TYPES,
  EVENT_MODES,
  EVENT_STATUSES,
  REGISTRATION_STATUSES,
  DEFAULT_FORM_CONFIG,
  COHOST_INQUIRY_STATUSES,
  COHOST_PARTNERSHIP_TYPES,
  COHOST_EVENT_MODES,
} from "../constants/index.js";

// Prefer IPv4 lookups first to avoid IPv6 timeouts across mobile/broadband ISPs
try {
  dns.setDefaultResultOrder?.("ipv4first");
} catch {
  // Ignore in environments where setDefaultResultOrder is not supported
}

// ---------------------------------------------------------------------------
// Database Connection
// ---------------------------------------------------------------------------

declare global {
  // eslint-disable-next-line no-var
  var _mongooseCached:
    | {
        conn: typeof mongoose | null;
        promise: Promise<typeof mongoose> | null;
      }
    | undefined;
  // eslint-disable-next-line no-var
  var _eventsIndexesSynced: boolean | undefined;
}

let cached = globalThis._mongooseCached;
if (!cached) {
  cached = globalThis._mongooseCached = { conn: null, promise: null };
}

mongoose.connection.on("disconnected", () => {
  if (cached) {
    cached.conn = null;
    cached.promise = null;
  }
});

mongoose.connection.on("close", () => {
  if (cached) {
    cached.conn = null;
    cached.promise = null;
  }
});

mongoose.connection.on("error", (err) => {
  console.warn("[MongoDB connection event error]:", err?.message || err);
  if (cached && mongoose.connection.readyState === 0) {
    cached.conn = null;
    cached.promise = null;
  }
});

export async function ensureDatabaseIndexes(): Promise<void> {
  if (globalThis._eventsIndexesSynced || mongoose.connection.readyState !== 1) return;
  globalThis._eventsIndexesSynced = true;
  try {
    await Promise.allSettled([
      Admin.createIndexes(),
      PushSubscription.createIndexes(),
      ActivityLog.createIndexes(),
      Event.createIndexes(),
      EventRegistration.createIndexes(),
      Evaluator.createIndexes(),
      EvaluationSubmission.createIndexes(),
      CoHostInquiry.createIndexes(),
    ]);
  } catch (err) {
    console.warn("[ensureDatabaseIndexes] Warning:", err);
  }
}

export async function connectDB(uri: string): Promise<typeof mongoose> {
  if (cached?.conn && mongoose.connection.readyState === 1) {
    return cached.conn;
  }

  // Only reset stale state if disconnecting or disconnected without an active in-flight promise.
  if (mongoose.connection.readyState === 3) {
    if (cached) {
      cached.conn = null;
      cached.promise = null;
    }
  }

  const dbName = process.env.MONGODB_DB_NAME || "events";
  const isServerless = Boolean(process.env.VERCEL);
  const connectOpts: mongoose.ConnectOptions = {
    bufferCommands: false,
    dbName,
    family: 4,
    maxPoolSize: isServerless ? 5 : 20,
    minPoolSize: isServerless ? 0 : 2,
    maxIdleTimeMS: 120_000,
    heartbeatFrequencyMS: 30_000,
    serverSelectionTimeoutMS: 6_000,
    connectTimeoutMS: 6_000,
    socketTimeoutMS: 20_000,
    autoIndex: false,
  };

  if (!cached || !cached.promise) {
    mongoose.set("strictQuery", true);
    const promise = mongoose
      .connect(uri, connectOpts)
      .then((conn) => {
        if (cached) {
          cached.conn = conn;
        }
        void ensureDatabaseIndexes();
        return conn;
      })
      .catch(async (err) => {
        if (cached) {
          cached.conn = null;
          cached.promise = null;
        }
        try {
          await mongoose.disconnect();
        } catch {
          // ignore cleanup errors
        }
        throw err;
      });

    if (cached) {
      cached.promise = promise;
    }
  }

  try {
    const conn = cached?.promise
      ? await cached.promise
      : await mongoose.connect(uri, connectOpts);
    if (cached) {
      cached.conn = conn;
    }
    return conn;
  } catch (err) {
    if (cached) {
      cached.conn = null;
      cached.promise = null;
    }
    throw err;
  }
}

// ---------------------------------------------------------------------------
// 1. Web Push Subscription Model
// ---------------------------------------------------------------------------

const pushSubscriptionSchemaDef = {
  endpoint: { type: String, required: true, unique: true },
  keys: {
    p256dh: { type: String, required: true },
    auth: { type: String, required: true },
  },
  adminId: { type: Schema.Types.ObjectId, ref: "Admin", index: true },
  userAgent: { type: String, default: "" },
  createdAt: { type: Date, default: Date.now },
};

export const pushSubscriptionSchema = new Schema(pushSubscriptionSchemaDef, {
  toJSON: { versionKey: false },
});

pushSubscriptionSchema.index({ adminId: 1, createdAt: -1 });

export type PushSubscriptionDocument = InferSchemaType<
  typeof pushSubscriptionSchema
>;
export type PushSubscriptionModel = Model<PushSubscriptionDocument>;
export const PushSubscription = (mongoose.models.PushSubscription ??
  mongoose.model(
    "PushSubscription",
    pushSubscriptionSchema,
  )) as PushSubscriptionModel;

// ---------------------------------------------------------------------------
// 2. Admin User Model
// ---------------------------------------------------------------------------

const adminSchema = new Schema(
  {
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      index: true,
    },
    passwordHash: { type: String, required: true },
    name: { type: String, default: "GearSprint Admin" },
    role: { type: String, enum: ["superadmin", "admin", "manager"], default: "admin" },
    permission: { type: String, enum: ["read", "write"], default: "write" },
    status: { type: String, enum: ["active", "inactive"], default: "active" },
    loginOtp: {
      code: { type: String },
      expiresAt: { type: Date },
      attempts: { type: Number, default: 0 },
    },
    createdBy: { type: Schema.Types.ObjectId, ref: "Admin" },
    lastLoginAt: { type: Date },
    failedPasswordAttempts: { type: Number, default: 0 },
    lockoutUntil: { type: Date },
  },
  {
    timestamps: true,
    strict: false,
    toJSON: { versionKey: false },
  },
);

export type AdminDocument = InferSchemaType<typeof adminSchema>;
export type AdminModel = Model<AdminDocument>;

export const Admin = (mongoose.models.Admin ??
  mongoose.model("Admin", adminSchema)) as AdminModel;

// ---------------------------------------------------------------------------
// 3. Activity Audit Log Model
// ---------------------------------------------------------------------------

const activityLogSchema = new Schema(
  {
    action: { type: String, required: true, index: true },
    actor: { type: String, default: "system", index: true },
    entityType: {
      type: String,
      enum: ["event", "admin", "auth", "system"],
      default: "event",
      index: true,
    },
    entityId: { type: String, index: true },
    description: { type: String, default: "" },
    details: { type: Schema.Types.Mixed },
    createdAt: { type: Date, default: Date.now },
  },
  {
    timestamps: true,
    toJSON: { versionKey: false },
  },
);

activityLogSchema.index({ entityType: 1, createdAt: -1 });
activityLogSchema.index({ createdAt: -1 });

export type ActivityLogDocument = InferSchemaType<typeof activityLogSchema>;
export type ActivityLogModel = Model<ActivityLogDocument>;
export const ActivityLog = (mongoose.models.ActivityLog ??
  mongoose.model("ActivityLog", activityLogSchema)) as ActivityLogModel;

export async function logActivity(params: {
  action: string;
  actor?: string;
  entityType?: "event" | "admin" | "auth" | "system";
  entityId?: string | any;
  description?: string;
  details?: any;
}) {
  try {
    await ActivityLog.create({
      action: params.action,
      actor: params.actor ?? "system",
      entityType: params.entityType ?? "event",
      entityId: params.entityId ? String(params.entityId) : undefined,
      description: params.description ?? "",
      details: params.details,
    });
  } catch (e) {
    console.error("[logActivity] Failed:", e);
  }
}

// ---------------------------------------------------------------------------
// 4. VAPID Web Push Notifications Service
// ---------------------------------------------------------------------------

let vapidConfigured = false;

export function ensureVapidConfigured() {
  if (vapidConfigured) return;
  const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  const privateKey = process.env.VAPID_PRIVATE_KEY;
  const subject = process.env.VAPID_SUBJECT ?? "mailto:admin@example.com";

  if (!publicKey || !privateKey) return;
  webpush.setVapidDetails(subject, publicKey, privateKey);
  vapidConfigured = true;
}

/**
 * Send a web push notification to all subscribed admin devices.
 * Automatically prunes expired (410/404) subscriptions.
 */
export async function notifyAdmins(params: {
  title: string;
  body: string;
  url?: string;
  data?: Record<string, any>;
}): Promise<void> {
  try {
    ensureVapidConfigured();
    if (!vapidConfigured) return;

    const subs = await PushSubscription.find({}).lean();
    if (!subs || subs.length === 0) return;

    const payload = JSON.stringify({
      title: params.title,
      body: params.body,
      data: {
        url: params.url ?? "/events",
        ...params.data,
      },
    });

    const BATCH_SIZE = 10;
    for (let i = 0; i < subs.length; i += BATCH_SIZE) {
      const batch = subs.slice(i, i + BATCH_SIZE);
      await Promise.allSettled(
        batch.map(async (sub: any) => {
          try {
            if (!sub.keys?.p256dh || !sub.keys?.auth) return;
            const subscription = {
              endpoint: sub.endpoint,
              keys: { p256dh: sub.keys.p256dh, auth: sub.keys.auth },
            };
            const pushPromise = webpush.sendNotification(subscription, payload);
            const timeoutPromise = new Promise((_, reject) =>
              setTimeout(() => reject(new Error("Push notification timeout")), 2500),
            );
            await Promise.race([pushPromise, timeoutPromise]);
          } catch (err: any) {
            if (err?.statusCode === 410 || err?.statusCode === 404) {
              await PushSubscription.deleteOne({ endpoint: sub.endpoint }).catch(() => {});
            }
          }
        }),
      );
    }
  } catch (e) {
    console.error("[notifyAdmins] Error sending push notification:", e);
  }
}

// ---------------------------------------------------------------------------
// 5. Event & Hackathon Model
// ---------------------------------------------------------------------------

const eventSchema = new Schema(
  {
    title: { type: String, required: true, trim: true },
    slug: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      index: true,
    },
    tagline: { type: String, default: "", trim: true },
    description: { type: String, required: true },
    eventType: {
      type: String,
      enum: EVENT_TYPES,
      default: "hackathon",
      index: true,
    },
    hostingType: {
      type: String,
      enum: EVENT_HOSTING_TYPES,
      default: "hosted_by",
      index: true,
    },
    partnerName: { type: String, default: "", trim: true },
    partnerLogo: { type: String, default: "" },
    partnerWebsite: { type: String, default: "" },
    coverImage: { type: String, default: "" },
    mode: {
      type: String,
      enum: EVENT_MODES,
      default: "online",
      index: true,
    },
    venue: { type: String, default: "Virtual / Online", trim: true },
    startDate: { type: Date, required: true, index: true },
    endDate: { type: Date, required: true },
    registrationDeadline: { type: Date },
    prizePool: { type: String, default: "" },
    maxParticipants: { type: Number, default: 0 },
    registrationCount: { type: Number, default: 0 },
    status: {
      type: String,
      enum: EVENT_STATUSES,
      default: "upcoming",
      index: true,
    },
    isFeatured: { type: Boolean, default: false, index: true },
    isVisible: { type: Boolean, default: true, index: true },
    featuredOrder: { type: Number, default: 0 },
    registrationType: {
      type: String,
      enum: ["internal", "external"],
      default: "internal",
    },
    externalRegistrationUrl: { type: String, default: "" },
    formConfig: {
      type: Schema.Types.Mixed,
      default: () => JSON.parse(JSON.stringify(DEFAULT_FORM_CONFIG)),
    },
    schedule: [
      {
        time: { type: String, required: true },
        title: { type: String, required: true },
        speaker: { type: String, default: "" },
        description: { type: String, default: "" },
      },
    ],
    prizes: [
      {
        title: { type: String, required: true },
        amount: { type: String, required: true },
        description: { type: String, default: "" },
        icon: { type: String, default: "trophy" },
      },
    ],
    winners: [
      {
        rank: { type: String, default: "1st Place (Grand Champion)" },
        teamName: { type: String, required: true },
        projectTitle: { type: String, default: "" },
        projectDescription: { type: String, default: "" },
        prizeWon: { type: String, default: "" },
        members: { type: String, default: "" },
        images: [{ type: String }],
        demoUrl: { type: String, default: "" },
        githubUrl: { type: String, default: "" },
        badge: { type: String, default: "Grand Champion" },
      },
    ],
    rules: [{ type: String }],
    faqs: [
      {
        question: { type: String, required: true },
        answer: { type: String, required: true },
      },
    ],
    showProblemStatements: { type: Boolean, default: true },
    problemStatements: [{ type: String }],
    evaluationConfig: {
      enabled: { type: Boolean, default: false },
      publishResults: { type: Boolean, default: false },
      publishedAt: { type: Date },
      showDetailedScores: { type: Boolean, default: true },
      publicNotice: { type: String, default: "" },
      title: { type: String, default: "Hackathon Evaluation & Scoring" },
      instructions: {
        type: String,
        default: "Rate teams fairly based on the criteria below. Marks are saved in real-time.",
      },
      criteria: [
        {
          id: { type: String, required: true },
          name: { type: String, required: true },
          maxMarks: { type: Number, required: true, default: 20 },
          description: { type: String, default: "" },
        },
      ],
      allowNotes: { type: Boolean, default: true },
      allowPrizeNomination: { type: Boolean, default: true },
    },
  },
  {
    timestamps: true,
    toJSON: { versionKey: false },
  },
);

eventSchema.index({ isVisible: 1, status: 1, isFeatured: -1, startDate: 1 });
eventSchema.index({ status: 1, isFeatured: -1, startDate: 1 });
eventSchema.index({ eventType: 1, status: 1 });
eventSchema.index({ hostingType: 1, status: 1 });
eventSchema.index({ createdAt: -1 });

export type EventDocument = InferSchemaType<typeof eventSchema>;
export type EventModel = Model<EventDocument>;
if (mongoose.models.Event && !mongoose.models.Event.schema.paths.isVisible) {
  delete mongoose.models.Event;
}
export const Event = (mongoose.models.Event ??
  mongoose.model("Event", eventSchema)) as EventModel;

// ---------------------------------------------------------------------------
// 6. Event Registration Model
// ---------------------------------------------------------------------------

const eventRegistrationSchema = new Schema(
  {
    referenceId: {
      type: String,
      unique: true,
      default: () => generateReferenceId("GFZ-EVT"),
      index: true,
    },
    eventId: {
      type: Schema.Types.ObjectId,
      ref: "Event",
      required: true,
      index: true,
    },
    eventSlug: { type: String, required: true, index: true },
    eventTitle: { type: String, required: true },
    status: {
      type: String,
      enum: REGISTRATION_STATUSES,
      default: "confirmed",
      index: true,
    },
    fullName: { type: String, required: true, trim: true },
    usn: { type: String, default: "", trim: true },
    email: { type: String, required: false, default: "", lowercase: true, trim: true, index: true },
    phone: { type: String, default: "", trim: true },
    organization: { type: String, default: "", trim: true },
    branch: { type: String, default: "", trim: true },
    semester: { type: String, default: "", trim: true },
    participantType: { type: String, default: "", trim: true },
    city: { type: String, default: "", trim: true },
    isTeam: { type: Boolean, default: false, index: true },
    teamName: { type: String, default: "", trim: true },
    teamSize: { type: Number, default: 1 },
    teammates: [
      {
        name: { type: String, required: true, trim: true },
        email: { type: String, required: false, default: "", lowercase: true, trim: true },
        usn: { type: String, default: "", trim: true },
        phone: { type: String, default: "", trim: true },
        branch: { type: String, default: "", trim: true },
        semester: { type: String, default: "", trim: true },
        college: { type: String, default: "", trim: true },
        role: { type: String, default: "", trim: true },
        github: { type: String, default: "", trim: true },
      },
    ],
    projectTitle: { type: String, default: "", trim: true },
    problemStatement: { type: String, default: "", trim: true },
    projectIdea: { type: String, default: "" },
    trackPreference: { type: String, default: "" },
    githubUrl: { type: String, default: "", trim: true },
    linkedinUrl: { type: String, default: "", trim: true },
    portfolioUrl: { type: String, default: "", trim: true },
    resumeUrl: { type: String, default: "", trim: true },
    experienceLevel: { type: String, default: "" },
    tshirtSize: { type: String, default: "" },
    mentor: { type: String, default: "", trim: true },
    customAnswers: { type: Schema.Types.Mixed, default: () => ({}) },
    ip: { type: String, default: "" },
    userAgent: { type: String, default: "" },
    checkInAt: { type: Date },
    notes: { type: String, default: "" },
  },
  {
    timestamps: true,
    toJSON: { versionKey: false },
  },
);

eventRegistrationSchema.index({ eventId: 1, email: 1 });
eventRegistrationSchema.index({ eventId: 1, status: 1, createdAt: -1 });
eventRegistrationSchema.index({ createdAt: -1 });

export type EventRegistrationDocument = InferSchemaType<typeof eventRegistrationSchema>;
export type EventRegistrationModel = Model<EventRegistrationDocument>;
export const EventRegistration = (mongoose.models.EventRegistration ??
  mongoose.model("EventRegistration", eventRegistrationSchema)) as EventRegistrationModel;

// ---------------------------------------------------------------------------
// 7. Temporary Evaluator / Judge Access Model
// ---------------------------------------------------------------------------

const evaluatorSchema = new Schema(
  {
    accessCode: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      trim: true,
      index: true,
    },
    eventId: {
      type: Schema.Types.ObjectId,
      ref: "Event",
      required: true,
      index: true,
    },
    eventSlug: { type: String, required: true },
    eventTitle: { type: String, required: true },
    name: { type: String, required: true, trim: true },
    email: { type: String, lowercase: true, trim: true, default: "" },
    emailVerified: { type: Boolean, default: false },
    loginOtp: {
      codeHash: { type: String },
      expiresAt: { type: Date },
      attempts: { type: Number, default: 0 },
    },
    role: { type: String, default: "Judge", trim: true },
    organization: { type: String, default: "", trim: true },
    assignedTrack: { type: String, default: "", trim: true },
    status: {
      type: String,
      enum: ["active", "revoked", "expired"],
      default: "active",
      index: true,
    },
    expiresAt: { type: Date, required: true, index: true },
    lastAccessedAt: { type: Date },
    ip: { type: String, default: "" },
    userAgent: { type: String, default: "" },
    createdBy: { type: Schema.Types.ObjectId, ref: "Admin" },
    notes: { type: String, default: "" },
  },
  {
    timestamps: true,
    toJSON: { versionKey: false },
  },
);

evaluatorSchema.index({ eventId: 1, status: 1 });
evaluatorSchema.index({ accessCode: 1, status: 1 });

export type EvaluatorDocument = InferSchemaType<typeof evaluatorSchema>;
export type EvaluatorModel = Model<EvaluatorDocument>;
if (mongoose.models.Evaluator && !mongoose.models.Evaluator.schema.paths.email) {
  delete mongoose.models.Evaluator;
}
export const Evaluator = (mongoose.models.Evaluator ??
  mongoose.model("Evaluator", evaluatorSchema)) as EvaluatorModel;

// ---------------------------------------------------------------------------
// 8. Evaluation Submission / Scorecard Model
// ---------------------------------------------------------------------------

const evaluationSubmissionSchema = new Schema(
  {
    eventId: {
      type: Schema.Types.ObjectId,
      ref: "Event",
      required: true,
      index: true,
    },
    evaluatorId: {
      type: Schema.Types.ObjectId,
      ref: "Evaluator",
      required: true,
      index: true,
    },
    evaluatorCode: { type: String, required: true, index: true },
    evaluatorName: { type: String, required: true },
    registrationId: {
      type: Schema.Types.ObjectId,
      ref: "EventRegistration",
      required: true,
      index: true,
    },
    teamName: { type: String, default: "" },
    candidateName: { type: String, default: "" },
    referenceId: { type: String, default: "" },
    projectTitle: { type: String, default: "" },
    scores: [
      {
        criterionId: { type: String, required: true },
        criterionName: { type: String, required: true },
        maxMarks: { type: Number, required: true },
        score: { type: Number, required: true, min: 0 },
        feedback: { type: String, default: "" },
      },
    ],
    totalScore: { type: Number, required: true, min: 0 },
    maxPossibleScore: { type: Number, required: true },
    percentage: { type: Number, required: true },
    generalFeedback: { type: String, default: "" },
    recommendForPrize: { type: Boolean, default: false },
    status: {
      type: String,
      enum: ["draft", "submitted"],
      default: "submitted",
      index: true,
    },
    submittedAt: { type: Date, default: Date.now },
  },
  {
    timestamps: true,
    toJSON: { versionKey: false },
  },
);

evaluationSubmissionSchema.index(
  { eventId: 1, registrationId: 1, evaluatorId: 1 },
  { unique: true },
);
evaluationSubmissionSchema.index({ eventId: 1, registrationId: 1 });
evaluationSubmissionSchema.index({ eventId: 1, totalScore: -1 });

export type EvaluationSubmissionDocument = InferSchemaType<typeof evaluationSubmissionSchema>;
export type EvaluationSubmissionModel = Model<EvaluationSubmissionDocument>;
export const EvaluationSubmission = (mongoose.models.EvaluationSubmission ??
  mongoose.model("EvaluationSubmission", evaluationSubmissionSchema)) as EvaluationSubmissionModel;

// ---------------------------------------------------------------------------
// 9. Co-Host & Partnership Inquiry Model
// ---------------------------------------------------------------------------

const coHostInquirySchema = new Schema(
  {
    referenceId: {
      type: String,
      required: true,
      unique: true,
      index: true,
      default: () => generateReferenceId("COH"),
    },
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, lowercase: true, trim: true, index: true },
    phone: { type: String, trim: true, default: "" },
    organization: { type: String, required: true, trim: true },
    roleTitle: { type: String, trim: true, default: "" },
    partnershipType: {
      type: String,
      enum: COHOST_PARTNERSHIP_TYPES,
      default: "co_host",
      index: true,
    },
    eventTitle: { type: String, trim: true, default: "" },
    eventMode: {
      type: String,
      enum: COHOST_EVENT_MODES,
      default: "hybrid",
    },
    expectedParticipants: { type: String, trim: true, default: "" },
    preferredTimeline: { type: String, trim: true, default: "" },
    city: { type: String, trim: true, default: "" },
    websiteUrl: { type: String, trim: true, default: "" },
    message: { type: String, required: true, trim: true },
    status: {
      type: String,
      enum: COHOST_INQUIRY_STATUSES,
      default: "new",
      index: true,
    },
    adminNotes: { type: String, default: "" },
    assignedTo: { type: String, trim: true, default: "" },
    reviewedBy: { type: String, trim: true, default: "" },
    reviewedAt: { type: Date },
    ip: { type: String, default: "" },
    userAgent: { type: String, default: "" },
  },
  {
    timestamps: true,
    toJSON: { versionKey: false },
  },
);

coHostInquirySchema.index({ status: 1, createdAt: -1 });
coHostInquirySchema.index({ createdAt: -1 });

export type CoHostInquiryDocument = InferSchemaType<typeof coHostInquirySchema>;
export type CoHostInquiryModel = Model<CoHostInquiryDocument>;
export const CoHostInquiry = (mongoose.models.CoHostInquiry ??
  mongoose.model("CoHostInquiry", coHostInquirySchema)) as CoHostInquiryModel;

export { mongoose };
