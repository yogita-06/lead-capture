import {
  pgTable,
  text,
  integer,
  boolean,
  timestamp,
  jsonb,
  uuid,
  index,
  uniqueIndex,
} from "drizzle-orm/pg-core";

export const ROLE_VALUES = ["owner", "admin", "sales_rep", "viewer"] as const;
export type OrgRole = (typeof ROLE_VALUES)[number];

export const CLASSIFICATION_VALUES = ["hot", "warm", "cold", "needs_review", "invalid"] as const;
export type LeadClassification = (typeof CLASSIFICATION_VALUES)[number];

export const EMAIL_STATUS_VALUES = ["draft", "approved", "scheduled", "sending", "sent", "failed", "cancelled"] as const;
export type EmailDraftStatus = (typeof EMAIL_STATUS_VALUES)[number];

export const users = pgTable(
  "users",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    email: text("email").notNull(),
    name: text("name").notNull(),
    passwordHash: text("password_hash").notNull(),
    emailVerified: boolean("email_verified").notNull().default(false),
    avatarUrl: text("avatar_url"),
    timezone: text("timezone").notNull().default("UTC"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [uniqueIndex("users_email_idx").on(table.email)]
);

export const userPreferences = pgTable("user_preferences", {
  id: uuid("id").defaultRandom().primaryKey(),
  userId: uuid("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  theme: text("theme").notNull().default("system"),
  notificationsEnabled: boolean("notifications_enabled").notNull().default(true),
  emailDigestEnabled: boolean("email_digest_enabled").notNull().default(true),
  defaultView: text("default_view").notNull().default("table"),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const organizations = pgTable(
  "organizations",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    name: text("name").notNull(),
    slug: text("slug").notNull(),
    industry: text("industry"),
    website: text("website"),
    timezone: text("timezone").notNull().default("America/New_York"),
    isDemo: boolean("is_demo").notNull().default(false),
    onboardingCompleted: boolean("onboarding_completed").notNull().default(false),
    onboardingStep: integer("onboarding_step").notNull().default(1),
    brandAccentColor: text("brand_accent_color").notNull().default("#6366F1"),
    brandLogoUrl: text("brand_logo_url"),
    webhookSecretHash: text("webhook_secret_hash"),
    servicesOffered: jsonb("services_offered").$type<string[]>().notNull().default([]),
    idealCustomer: text("ideal_customer"),
    typicalBudget: text("typical_budget"),
    qualificationCriteria: text("qualification_criteria"),
    scoringWeights: jsonb("scoring_weights")
      .$type<{
        serviceSuitability: number;
        purchaseIntent: number;
        budgetSuitability: number;
        urgency: number;
        contactCompleteness: number;
      }>()
      .notNull()
      .default({
        serviceSuitability: 25,
        purchaseIntent: 25,
        budgetSuitability: 20,
        urgency: 20,
        contactCompleteness: 10,
      }),
    followUpSettings: jsonb("follow_up_settings")
      .$type<{
        defaultDelayHours: number;
        requireHumanApproval: boolean;
        dailySendingLimit: number;
        preferredTone: string;
        businessHoursStart: string;
        businessHoursEnd: string;
      }>()
      .notNull()
      .default({
        defaultDelayHours: 24,
        requireHumanApproval: true,
        dailySendingLimit: 50,
        preferredTone: "consultative",
        businessHoursStart: "09:00",
        businessHoursEnd: "17:00",
      }),
    aiProviderConfig: jsonb("ai_provider_config")
      .$type<{
        provider: string;
        model: string;
        dailyRequestCap: number;
      }>()
      .notNull()
      .default({
        provider: "gemini",
        model: "gemini-2.5-flash",
        dailyRequestCap: 500,
      }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [uniqueIndex("organizations_slug_idx").on(table.slug)]
);

export const organizationMembers = pgTable(
  "organization_members",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    organizationId: uuid("organization_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    role: text("role").$type<OrgRole>().notNull().default("sales_rep"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("org_members_org_user_idx").on(table.organizationId, table.userId),
    index("org_members_user_idx").on(table.userId),
  ]
);

export const sessions = pgTable(
  "sessions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    activeOrganizationId: uuid("active_organization_id").references(() => organizations.id, {
      onDelete: "set null",
    }),
    tokenHash: text("token_hash").notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("sessions_user_idx").on(table.userId), uniqueIndex("sessions_token_idx").on(table.tokenHash)]
);

export const invitations = pgTable(
  "invitations",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    organizationId: uuid("organization_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    email: text("email").notNull(),
    role: text("role").$type<OrgRole>().notNull().default("sales_rep"),
    token: text("token").notNull(),
    invitedById: uuid("invited_by_id").references(() => users.id, { onDelete: "set null" }),
    acceptedAt: timestamp("accepted_at", { withTimezone: true }),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("invitations_token_idx").on(table.token),
    index("invitations_org_idx").on(table.organizationId),
  ]
);

export const leadSources = pgTable(
  "lead_sources",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    organizationId: uuid("organization_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    type: text("type").notNull(), // website_form | webhook | csv_import | google_sheets | manual
    isActive: boolean("is_active").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("lead_sources_org_idx").on(table.organizationId)]
);

export const pipelineStages = pgTable(
  "pipeline_stages",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    organizationId: uuid("organization_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    slug: text("slug").notNull(),
    color: text("color").notNull().default("#6366F1"),
    position: integer("position").notNull().default(0),
    isWon: boolean("is_won").notNull().default(false),
    isLost: boolean("is_lost").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("pipeline_stages_org_idx").on(table.organizationId),
    uniqueIndex("pipeline_stages_org_slug_idx").on(table.organizationId, table.slug),
  ]
);

export const leads = pgTable(
  "leads",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    organizationId: uuid("organization_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    stageId: uuid("stage_id").references(() => pipelineStages.id, { onDelete: "set null" }),
    assignedToId: uuid("assigned_to_id").references(() => users.id, { onDelete: "set null" }),
    sourceId: uuid("source_id").references(() => leadSources.id, { onDelete: "set null" }),
    firstName: text("first_name").notNull(),
    lastName: text("last_name").notNull().default(""),
    email: text("email").notNull(),
    phone: text("phone"),
    company: text("company"),
    website: text("website"),
    jobTitle: text("job_title"),
    serviceInterested: text("service_interested"),
    budgetRange: text("budget_range"),
    estimatedValue: integer("estimated_value").notNull().default(0),
    timeline: text("timeline"),
    message: text("message"),
    sourceName: text("source_name").notNull().default("manual"),
    qualificationScore: integer("qualification_score").notNull().default(0),
    classification: text("classification").$type<LeadClassification>().notNull().default("needs_review"),
    priority: text("priority").notNull().default("medium"), // high | medium | low
    status: text("status").notNull().default("active"), // active | archived | won | lost | opted_out
    consentGiven: boolean("consent_given").notNull().default(false),
    optedOut: boolean("opted_out").notNull().default(false),
    lastContactedAt: timestamp("last_contacted_at", { withTimezone: true }),
    nextFollowUpAt: timestamp("next_follow_up_at", { withTimezone: true }),
    wonAt: timestamp("won_at", { withTimezone: true }),
    lostAt: timestamp("lost_at", { withTimezone: true }),
    lostReason: text("lost_reason"),
    idempotencyKey: text("idempotency_key"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("leads_org_idx").on(table.organizationId),
    index("leads_org_email_idx").on(table.organizationId, table.email),
    index("leads_org_stage_idx").on(table.organizationId, table.stageId),
    index("leads_org_score_idx").on(table.organizationId, table.qualificationScore),
    uniqueIndex("leads_org_idempotency_idx").on(table.organizationId, table.idempotencyKey),
  ]
);

export const contacts = pgTable(
  "contacts",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    organizationId: uuid("organization_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    leadId: uuid("lead_id").references(() => leads.id, { onDelete: "set null" }),
    firstName: text("first_name").notNull(),
    lastName: text("last_name").notNull().default(""),
    email: text("email").notNull(),
    phone: text("phone"),
    company: text("company"),
    jobTitle: text("job_title"),
    tags: jsonb("tags").$type<string[]>().notNull().default([]),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("contacts_org_idx").on(table.organizationId)]
);

export const leadStageHistory = pgTable(
  "lead_stage_history",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    organizationId: uuid("organization_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    leadId: uuid("lead_id")
      .notNull()
      .references(() => leads.id, { onDelete: "cascade" }),
    fromStageId: uuid("from_stage_id").references(() => pipelineStages.id, { onDelete: "set null" }),
    toStageId: uuid("to_stage_id").references(() => pipelineStages.id, { onDelete: "set null" }),
    changedById: uuid("changed_by_id").references(() => users.id, { onDelete: "set null" }),
    reason: text("reason"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("lead_stage_history_lead_idx").on(table.leadId)]
);

export const qualificationResults = pgTable(
  "qualification_results",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    organizationId: uuid("organization_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    leadId: uuid("lead_id")
      .notNull()
      .references(() => leads.id, { onDelete: "cascade" }),
    score: integer("score").notNull(),
    classification: text("classification").$type<LeadClassification>().notNull(),
    requirementSummary: text("requirement_summary").notNull(),
    relevantService: text("relevant_service"),
    buyingSignals: jsonb("buying_signals").$type<string[]>().notNull().default([]),
    missingInformation: jsonb("missing_information").$type<string[]>().notNull().default([]),
    recommendedNextAction: text("recommended_next_action").notNull(),
    confidence: integer("confidence").notNull().default(80),
    suggestedFollowUpDraft: text("suggested_follow_up_draft"),
    scoreBreakdown: jsonb("score_breakdown")
      .$type<{
        serviceSuitability: number;
        purchaseIntent: number;
        budgetSuitability: number;
        urgency: number;
        contactCompleteness: number;
        explanation: string;
      }>()
      .notNull(),
    providerUsed: text("provider_used").notNull().default("deterministic"),
    isManualOverride: boolean("is_manual_override").notNull().default(false),
    overrideReason: text("override_reason"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("qualification_results_lead_idx").on(table.leadId)]
);

export const leadNotes = pgTable(
  "lead_notes",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    organizationId: uuid("organization_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    leadId: uuid("lead_id")
      .notNull()
      .references(() => leads.id, { onDelete: "cascade" }),
    authorId: uuid("author_id").references(() => users.id, { onDelete: "set null" }),
    content: text("content").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("lead_notes_lead_idx").on(table.leadId)]
);

export const activities = pgTable(
  "activities",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    organizationId: uuid("organization_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    leadId: uuid("lead_id").references(() => leads.id, { onDelete: "cascade" }),
    actorId: uuid("actor_id").references(() => users.id, { onDelete: "set null" }),
    type: text("type").notNull(), // lead_created | qualified | stage_changed | note_added | draft_generated | email_approved | email_sent | meeting_scheduled | automation_triggered
    title: text("title").notNull(),
    description: text("description"),
    metadata: jsonb("metadata").$type<Record<string, unknown>>().notNull().default({}),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("activities_org_idx").on(table.organizationId, table.createdAt),
    index("activities_lead_idx").on(table.leadId),
  ]
);

export const tasks = pgTable(
  "tasks",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    organizationId: uuid("organization_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    leadId: uuid("lead_id").references(() => leads.id, { onDelete: "cascade" }),
    assignedToId: uuid("assigned_to_id").references(() => users.id, { onDelete: "set null" }),
    title: text("title").notNull(),
    description: text("description"),
    dueAt: timestamp("due_at", { withTimezone: true }),
    completed: boolean("completed").notNull().default(false),
    completedAt: timestamp("completed_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("tasks_org_idx").on(table.organizationId)]
);

export const emailTemplates = pgTable(
  "email_templates",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    organizationId: uuid("organization_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    category: text("category").notNull(), // initial_inquiry | follow_up | meeting_confirmation | proposal_follow_up | re_engagement | final_follow_up
    subject: text("subject").notNull(),
    body: text("body").notNull(),
    isDefault: boolean("is_default").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("email_templates_org_idx").on(table.organizationId)]
);

export const emailDrafts = pgTable(
  "email_drafts",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    organizationId: uuid("organization_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    leadId: uuid("lead_id")
      .notNull()
      .references(() => leads.id, { onDelete: "cascade" }),
    templateId: uuid("template_id").references(() => emailTemplates.id, { onDelete: "set null" }),
    createdById: uuid("created_by_id").references(() => users.id, { onDelete: "set null" }),
    approvedById: uuid("approved_by_id").references(() => users.id, { onDelete: "set null" }),
    subject: text("subject").notNull(),
    body: text("body").notNull(),
    tone: text("tone").notNull().default("consultative"),
    status: text("status").$type<EmailDraftStatus>().notNull().default("draft"),
    scheduledFor: timestamp("scheduled_for", { withTimezone: true }),
    approvedAt: timestamp("approved_at", { withTimezone: true }),
    sentAt: timestamp("sent_at", { withTimezone: true }),
    failureReason: text("failure_reason"),
    deliveryMode: text("delivery_mode").notNull().default("simulated"), // simulated | resend | gmail
    externalMessageId: text("external_message_id"),
    idempotencyKey: text("idempotency_key"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("email_drafts_org_status_idx").on(table.organizationId, table.status),
    index("email_drafts_lead_idx").on(table.leadId),
    uniqueIndex("email_drafts_idempotency_idx").on(table.organizationId, table.idempotencyKey),
  ]
);

export const communications = pgTable(
  "communications",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    organizationId: uuid("organization_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    leadId: uuid("lead_id")
      .notNull()
      .references(() => leads.id, { onDelete: "cascade" }),
    draftId: uuid("draft_id").references(() => emailDrafts.id, { onDelete: "set null" }),
    direction: text("direction").notNull().default("outbound"), // outbound | inbound
    channel: text("channel").notNull().default("email"),
    subject: text("subject"),
    body: text("body").notNull(),
    deliveryStatus: text("delivery_status").notNull().default("simulated"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("communications_lead_idx").on(table.leadId)]
);

export const followUpSequences = pgTable(
  "follow_up_sequences",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    organizationId: uuid("organization_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    description: text("description"),
    isActive: boolean("is_active").notNull().default(true),
    stopConditions: jsonb("stop_conditions")
      .$type<string[]>()
      .notNull()
      .default(["lead_replied", "lead_opted_out", "marked_won", "marked_lost", "meeting_booked"]),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("follow_up_sequences_org_idx").on(table.organizationId)]
);

export const sequenceSteps = pgTable(
  "sequence_steps",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    sequenceId: uuid("sequence_id")
      .notNull()
      .references(() => followUpSequences.id, { onDelete: "cascade" }),
    stepOrder: integer("step_order").notNull(),
    delayDays: integer("delay_days").notNull().default(0),
    templateId: uuid("template_id").references(() => emailTemplates.id, { onDelete: "set null" }),
    channel: text("channel").notNull().default("email_draft"),
    conditionType: text("condition_type").notNull().default("if_no_reply"),
    subjectOverride: text("subject_override"),
    bodyOverride: text("body_override"),
  },
  (table) => [index("sequence_steps_seq_idx").on(table.sequenceId)]
);

export const sequenceEnrollments = pgTable(
  "sequence_enrollments",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    organizationId: uuid("organization_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    sequenceId: uuid("sequence_id")
      .notNull()
      .references(() => followUpSequences.id, { onDelete: "cascade" }),
    leadId: uuid("lead_id")
      .notNull()
      .references(() => leads.id, { onDelete: "cascade" }),
    currentStep: integer("current_step").notNull().default(1),
    status: text("status").notNull().default("active"), // active | paused | completed | stopped
    stopReason: text("stop_reason"),
    nextRunAt: timestamp("next_run_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("sequence_enrollments_org_idx").on(table.organizationId),
    uniqueIndex("sequence_enrollments_seq_lead_idx").on(table.sequenceId, table.leadId),
  ]
);

export const scheduledJobs = pgTable(
  "scheduled_jobs",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    organizationId: uuid("organization_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    jobType: text("job_type").notNull(), // sequence_step | scheduled_email | follow_up_reminder
    payload: jsonb("payload").$type<Record<string, unknown>>().notNull().default({}),
    status: text("status").notNull().default("pending"), // pending | processing | completed | failed | cancelled
    runAt: timestamp("run_at", { withTimezone: true }).notNull(),
    attempts: integer("attempts").notNull().default(0),
    maxAttempts: integer("max_attempts").notNull().default(3),
    lockedAt: timestamp("locked_at", { withTimezone: true }),
    lastError: text("last_error"),
    idempotencyKey: text("idempotency_key").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("scheduled_jobs_status_run_idx").on(table.status, table.runAt),
    uniqueIndex("scheduled_jobs_idempotency_idx").on(table.idempotencyKey),
  ]
);

export const workflows = pgTable(
  "workflows",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    organizationId: uuid("organization_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    description: text("description"),
    triggerType: text("trigger_type").notNull(), // lead_captured | qualification_completed | stage_changed | follow_up_due | meeting_scheduled | lead_assigned
    conditions: jsonb("conditions")
      .$type<Array<{ field: string; operator: string; value: string | number }>>()
      .notNull()
      .default([]),
    actions: jsonb("actions")
      .$type<Array<{ type: string; config: Record<string, unknown> }>>()
      .notNull()
      .default([]),
    isActive: boolean("is_active").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("workflows_org_idx").on(table.organizationId)]
);

export const workflowExecutionLogs = pgTable(
  "workflow_execution_logs",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    organizationId: uuid("organization_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    workflowId: uuid("workflow_id")
      .notNull()
      .references(() => workflows.id, { onDelete: "cascade" }),
    leadId: uuid("lead_id").references(() => leads.id, { onDelete: "set null" }),
    status: text("status").notNull().default("success"), // success | failed | skipped | simulated
    details: jsonb("details").$type<Record<string, unknown>>().notNull().default({}),
    errorMessage: text("error_message"),
    executedAt: timestamp("executed_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("workflow_logs_org_idx").on(table.organizationId, table.executedAt)]
);

export const appointments = pgTable(
  "appointments",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    organizationId: uuid("organization_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    leadId: uuid("lead_id").references(() => leads.id, { onDelete: "set null" }),
    hostUserId: uuid("host_user_id").references(() => users.id, { onDelete: "set null" }),
    title: text("title").notNull(),
    description: text("description"),
    startTime: timestamp("start_time", { withTimezone: true }).notNull(),
    endTime: timestamp("end_time", { withTimezone: true }).notNull(),
    timezone: text("timezone").notNull().default("America/New_York"),
    status: text("status").notNull().default("scheduled"), // scheduled | completed | cancelled
    meetingLink: text("meeting_link"),
    externalEventId: text("external_event_id"),
    idempotencyKey: text("idempotency_key"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("appointments_org_idx").on(table.organizationId, table.startTime),
    uniqueIndex("appointments_idempotency_idx").on(table.organizationId, table.idempotencyKey),
  ]
);

export const integrationConfigurations = pgTable(
  "integration_configurations",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    organizationId: uuid("organization_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    provider: text("provider").notNull(), // gemini | n8n | google_sheets | google_calendar | resend | gmail | hubspot | slack
    status: text("status").notNull().default("not_configured"), // not_configured | connected | error
    config: jsonb("config").$type<Record<string, unknown>>().notNull().default({}),
    lastTestedAt: timestamp("last_tested_at", { withTimezone: true }),
    lastSuccessAt: timestamp("last_success_at", { withTimezone: true }),
    lastError: text("last_error"),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("integrations_org_provider_idx").on(table.organizationId, table.provider),
  ]
);

export const notifications = pgTable(
  "notifications",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    organizationId: uuid("organization_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    userId: uuid("user_id").references(() => users.id, { onDelete: "cascade" }),
    type: text("type").notNull(),
    title: text("title").notNull(),
    message: text("message").notNull(),
    href: text("href"),
    isRead: boolean("is_read").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("notifications_org_idx").on(table.organizationId, table.createdAt)]
);

export const aiConversations = pgTable(
  "ai_conversations",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    organizationId: uuid("organization_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    title: text("title").notNull().default("New Sales Assistant Chat"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("ai_conversations_org_user_idx").on(table.organizationId, table.userId)]
);

export const aiMessages = pgTable(
  "ai_messages",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    conversationId: uuid("conversation_id")
      .notNull()
      .references(() => aiConversations.id, { onDelete: "cascade" }),
    role: text("role").notNull(), // user | assistant
    content: text("content").notNull(),
    references: jsonb("references").$type<Array<{ type: string; id: string; label: string }>>().notNull().default([]),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("ai_messages_conv_idx").on(table.conversationId)]
);

export const aiUsageRecords = pgTable(
  "ai_usage_records",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    organizationId: uuid("organization_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    userId: uuid("user_id").references(() => users.id, { onDelete: "set null" }),
    operation: text("operation").notNull(), // qualify_lead | generate_followup | sales_assistant
    provider: text("provider").notNull(),
    model: text("model").notNull(),
    tokensEstimated: integer("tokens_estimated").notNull().default(0),
    success: boolean("success").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("ai_usage_org_idx").on(table.organizationId, table.createdAt)]
);

export const webhookEvents = pgTable(
  "webhook_events",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    organizationId: uuid("organization_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    source: text("source").notNull(),
    idempotencyKey: text("idempotency_key").notNull(),
    payload: jsonb("payload").$type<Record<string, unknown>>().notNull(),
    status: text("status").notNull().default("processed"), // processed | duplicate | failed
    errorMessage: text("error_message"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("webhook_events_org_idem_idx").on(table.organizationId, table.idempotencyKey),
  ]
);

export const formConfigurations = pgTable(
  "form_configurations",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    organizationId: uuid("organization_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    name: text("name").notNull().default("Website Inquiry Form"),
    slug: text("slug").notNull(),
    headline: text("headline").notNull().default("Tell us about your project"),
    description: text("description").notNull().default("Share your goals and our team will follow up promptly."),
    successMessage: text("success_message").notNull().default("Thank you! Your inquiry has been received and our team will review it shortly."),
    services: jsonb("services").$type<string[]>().notNull().default(["AI Automation", "Web Development", "Consulting", "Growth Marketing"]),
    requireConsent: boolean("require_consent").notNull().default(true),
    isActive: boolean("is_active").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [uniqueIndex("form_configs_slug_idx").on(table.slug)]
);

export const auditLogs = pgTable(
  "audit_logs",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    organizationId: uuid("organization_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    actorId: uuid("actor_id").references(() => users.id, { onDelete: "set null" }),
    action: text("action").notNull(),
    entityType: text("entity_type").notNull(),
    entityId: text("entity_id"),
    metadata: jsonb("metadata").$type<Record<string, unknown>>().notNull().default({}),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("audit_logs_org_idx").on(table.organizationId, table.createdAt)]
);

export const rateLimitBuckets = pgTable("rate_limit_buckets", {
  key: text("key").primaryKey(),
  count: integer("count").notNull().default(1),
  resetAt: timestamp("reset_at", { withTimezone: true }).notNull(),
});
