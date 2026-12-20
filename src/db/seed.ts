import { eq } from "drizzle-orm";
import { db } from "./index";
import { ensureDbReady } from "./bootstrap";
import {
  activities,
  appointments,
  emailDrafts,
  emailTemplates,
  followUpSequences,
  formConfigurations,
  integrationConfigurations,
  leadNotes,
  leads,
  leadSources,
  notifications,
  organizationMembers,
  organizations,
  pipelineStages,
  qualificationResults,
  sequenceEnrollments,
  sequenceSteps,
  tasks,
  userPreferences,
  users,
  workflowExecutionLogs,
  workflows,
} from "./schema";
import { hashPassword } from "@/lib/auth";

export const DEMO_ORG_SLUG = "apex-digital-demo";
export const DEMO_USER_EMAIL = "demo@leadpilot.ai";

export const DEFAULT_PIPELINE_STAGES = [
  { name: "New", slug: "new", color: "#64748B", position: 1, isWon: false, isLost: false },
  { name: "Qualified", slug: "qualified", color: "#6366F1", position: 2, isWon: false, isLost: false },
  { name: "Contacted", slug: "contacted", color: "#3B82F6", position: 3, isWon: false, isLost: false },
  { name: "Interested", slug: "interested", color: "#8B5CF6", position: 4, isWon: false, isLost: false },
  { name: "Meeting Scheduled", slug: "meeting-scheduled", color: "#0EA5E9", position: 5, isWon: false, isLost: false },
  { name: "Proposal Sent", slug: "proposal-sent", color: "#F59E0B", position: 6, isWon: false, isLost: false },
  { name: "Negotiation", slug: "negotiation", color: "#EC4899", position: 7, isWon: false, isLost: false },
  { name: "Won", slug: "won", color: "#10B981", position: 8, isWon: true, isLost: false },
  { name: "Lost", slug: "lost", color: "#EF4444", position: 9, isWon: false, isLost: true },
];

export async function createDefaultOrgResources(organizationId: string) {
  const stages = await db
    .insert(pipelineStages)
    .values(
      DEFAULT_PIPELINE_STAGES.map((s) => ({
        organizationId,
        ...s,
      }))
    )
    .returning();

  const sources = await db
    .insert(leadSources)
    .values([
      { organizationId, name: "Website Form", type: "website_form" },
      { organizationId, name: "n8n Webhook", type: "webhook" },
      { organizationId, name: "CSV Import", type: "csv_import" },
      { organizationId, name: "Google Sheets", type: "google_sheets" },
      { organizationId, name: "Manual Entry", type: "manual" },
    ])
    .returning();

  const templates = await db
    .insert(emailTemplates)
    .values([
      {
        organizationId,
        name: "Initial Inquiry Response",
        category: "initial_inquiry",
        subject: "Re: Your inquiry about {{service}} at {{company}}",
        body: "Hi {{first_name}},\n\nThank you for reaching out regarding {{service}}. Based on your goals for {{company}}, I would love to schedule a brief 20-minute discovery call to walk through how we can help.\n\nWould {{meeting_date}} work for a quick conversation?\n\nBest regards,\n{{sender_name}}",
        isDefault: true,
      },
      {
        organizationId,
        name: "3-Day Follow-up",
        category: "follow_up",
        subject: "Quick follow-up on {{service}} for {{company}}",
        body: "Hi {{first_name}},\n\nWanted to follow up on my previous note about {{service}}. Happy to share a tailored scope and timeline estimate whenever you have a moment.\n\nBest,\n{{sender_name}}",
        isDefault: true,
      },
      {
        organizationId,
        name: "Proposal Follow-up",
        category: "proposal_follow_up",
        subject: "Questions on the {{company}} proposal?",
        body: "Hi {{first_name}},\n\nI'm checking in to see if you or your team had any questions on the proposal we shared for {{service}}. Let me know if you'd like to review any line items together.\n\nBest regards,\n{{sender_name}}",
        isDefault: true,
      },
      {
        organizationId,
        name: "Final Check-in",
        category: "final_follow_up",
        subject: "Should we keep {{company}} on our radar?",
        body: "Hi {{first_name}},\n\nI haven't heard back, so I'll pause my follow-ups for now. Whenever {{company}} is ready to revisit {{service}}, feel free to reply directly.\n\nWarm regards,\n{{sender_name}}",
        isDefault: true,
      },
    ])
    .returning();

  await db.insert(integrationConfigurations).values([
    { organizationId, provider: "gemini", status: process.env.GEMINI_API_KEY ? "connected" : "not_configured", config: { model: "gemini-2.5-flash" } },
    { organizationId, provider: "n8n", status: "not_configured", config: {} },
    { organizationId, provider: "google_sheets", status: "not_configured", config: {} },
    { organizationId, provider: "google_calendar", status: "not_configured", config: {} },
    { organizationId, provider: "resend", status: "not_configured", config: {} },
    { organizationId, provider: "slack", status: "not_configured", config: {} },
    { organizationId, provider: "hubspot", status: "not_configured", config: {} },
  ]);

  return { stages, sources, templates };
}

const FICTIONAL_COMPANIES = [
  ["Northstar Logistics", "SaaS & Logistics"],
  ["Crestview Realty Group", "Real Estate"],
  ["Harborline Health", "Healthcare Tech"],
  ["Bluepeak Architecture", "Architecture & Design"],
  ["Veloce Commerce", "E-commerce"],
  ["Oakridge Financial", "Financial Advisory"],
  ["Summit Home Services", "Home Services"],
  ["Brightpath Consulting", "Management Consulting"],
  ["Cobalt Robotics", "Industrial Automation"],
  ["Meridian Legal", "Legal Services"],
  ["Solstice Renewable", "Clean Energy"],
  ["Kestrel Media", "Marketing Agency"],
];

const FICTIONAL_FIRST_NAMES = [
  "Elena", "Marcus", "Priya", "Daniel", "Sophia", "Liam", "Nadia", "owen",
  "Claire", "Victor", "Hannah", "Lucas", "Amara", "Noah", "Isabel", "Ethan",
];

const FICTIONAL_LAST_NAMES = [
  "Vance", "Chen", "Patel", "Kowalski", "Rivera", "Thorne", "Alvarez", "Brooks",
  "Bennett", "Kim", "Okafor", "Lindqvist", "Morales", "Hayes", "Foster", "Singh",
];

const SERVICES = [
  "AI Lead Automation",
  "Custom CRM Implementation",
  "Revenue Operations",
  "Growth Marketing Retainer",
  "Web Platform Redesign",
];

const BUDGETS = [
  "$1,500 - $3,000",
  "$3,000 - $8,000",
  "$8,000 - $15,000",
  "$15,000 - $35,000",
  "$35,000+",
];

const TIMELINES = ["Immediate (2 weeks)", "Within 1 month", "1-3 months", "3-6 months", "Exploring"];

export async function ensureDemoWorkspace(): Promise<{
  demoOrgId: string;
  demoUserId: string;
}> {
  await ensureDbReady();

  const [existingOrg] = await db
    .select()
    .from(organizations)
    .where(eq(organizations.slug, DEMO_ORG_SLUG))
    .limit(1);

  const [existingUser] = await db
    .select()
    .from(users)
    .where(eq(users.email, DEMO_USER_EMAIL))
    .limit(1);

  if (existingOrg && existingUser) {
    return { demoOrgId: existingOrg.id, demoUserId: existingUser.id };
  }

  return seedDemoWorkspace();
}

export async function seedDemoWorkspace(options?: {
  slug?: string;
  userId?: string;
}): Promise<{
  demoOrgId: string;
  demoUserId: string;
}> {
  await ensureDbReady();

  const targetSlug = options?.slug ?? DEMO_ORG_SLUG;

  // Remove only the targeted demo org if resetting
  await db.delete(organizations).where(eq(organizations.slug, targetSlug));

  const demoPasswordHash = await hashPassword("LeadPilotDemo2026!");

  let demoUser: typeof users.$inferSelect | undefined;
  if (options?.userId) {
    const [found] = await db.select().from(users).where(eq(users.id, options.userId)).limit(1);
    demoUser = found;
  } else if (targetSlug === DEMO_ORG_SLUG) {
    const [found] = await db.select().from(users).where(eq(users.email, DEMO_USER_EMAIL)).limit(1);
    demoUser = found;
  }

  if (!demoUser) {
    const demoEmail =
      targetSlug === DEMO_ORG_SLUG
        ? DEMO_USER_EMAIL
        : `visitor.${targetSlug}@demo.leadpilot.local`;
    [demoUser] = await db
      .insert(users)
      .values({
        email: demoEmail,
        name: "Jordan Mercer (Demo)",
        passwordHash: demoPasswordHash,
        emailVerified: true,
        timezone: "America/New_York",
      })
      .returning();

    await db.insert(userPreferences).values({
      userId: demoUser.id,
      theme: "system",
    });
  }

  const [repOne] = await db
    .insert(users)
    .values({
      email: `alex.demo.${Date.now()}@example.com`,
      name: "Alex Rivera",
      passwordHash: demoPasswordHash,
      emailVerified: true,
    })
    .returning();

  const [repTwo] = await db
    .insert(users)
    .values({
      email: `maya.demo.${Date.now()}@example.com`,
      name: "Maya Lin",
      passwordHash: demoPasswordHash,
      emailVerified: true,
    })
    .returning();

  const [demoOrg] = await db
    .insert(organizations)
    .values({
      name: "Apex Digital Studio (Demo)",
      slug: targetSlug,
      industry: "B2B Software & Revenue Automation",
      website: "https://apex-demo.example.com",
      timezone: "America/New_York",
      isDemo: true,
      onboardingCompleted: true,
      onboardingStep: 5,
      servicesOffered: SERVICES,
      idealCustomer: "B2B agencies, SaaS teams, and service businesses with 10-250 employees",
      typicalBudget: "$5,000 - $25,000",
      qualificationCriteria: "Clear project scope, budget >= $3,000, decision timeline within 90 days",
    })
    .returning();

  await db.insert(organizationMembers).values([
    { organizationId: demoOrg.id, userId: demoUser.id, role: "owner" },
    { organizationId: demoOrg.id, userId: repOne.id, role: "sales_rep" },
    { organizationId: demoOrg.id, userId: repTwo.id, role: "admin" },
  ]);

  const { stages, sources, templates } = await createDefaultOrgResources(demoOrg.id);

  if (targetSlug === DEMO_ORG_SLUG) {
    await db.insert(formConfigurations).values({
      organizationId: demoOrg.id,
      name: "Apex Demo Lead Form",
      slug: "apex-digital-demo",
      headline: "Request a Custom Automation Blueprint",
      description: "Tell us about your lead workflow and we will prepare a tailored plan.",
      services: SERVICES,
    });
  } else {
    await db.insert(formConfigurations).values({
      organizationId: demoOrg.id,
      name: "Apex Demo Lead Form",
      slug: targetSlug,
      headline: "Request a Custom Automation Blueprint",
      description: "Tell us about your lead workflow and we will prepare a tailored plan.",
      services: SERVICES,
    });
  }

  const reps = [demoUser.id, repOne.id, repTwo.id];
  const now = Date.now();
  const createdLeads = [];

  for (let i = 0; i < 72; i++) {
    const first = FICTIONAL_FIRST_NAMES[i % FICTIONAL_FIRST_NAMES.length];
    const capitalizedFirst = first.charAt(0).toUpperCase() + first.slice(1);
    const last = FICTIONAL_LAST_NAMES[(i * 3) % FICTIONAL_LAST_NAMES.length];
    const [company, industry] = FICTIONAL_COMPANIES[i % FICTIONAL_COMPANIES.length];
    const service = SERVICES[i % SERVICES.length];
    const budgetIdx = (i * 2) % BUDGETS.length;
    const budget = BUDGETS[budgetIdx];
    const timeline = TIMELINES[i % TIMELINES.length];
    const source = sources[i % sources.length];
    const stageIndex = i < 8 ? 0 : i < 20 ? 1 : i < 30 ? 2 : i < 40 ? 3 : i < 48 ? 4 : i < 56 ? 5 : i < 61 ? 6 : i < 68 ? 7 : 8;
    const stage = stages[stageIndex];
    const assignedToId = reps[i % reps.length];

    const score = Math.min(
      98,
      Math.max(22, 40 + budgetIdx * 12 + (i % 5) * 4 + (stageIndex >= 4 ? 10 : 0))
    );
    const classification =
      score >= 78 ? "hot" : score >= 55 ? "warm" : score >= 35 ? "cold" : "needs_review";
    const priority = score >= 75 ? "high" : score >= 50 ? "medium" : "low";
    const estimatedValue = [2400, 5500, 12000, 24000, 42000][budgetIdx];
    const daysAgo = i % 29;
    const createdAt = new Date(now - daysAgo * 24 * 60 * 60 * 1000 - (i % 12) * 3600 * 1000);
    const isWon = stage.isWon;
    const isLost = stage.isLost;

    const [lead] = await db
      .insert(leads)
      .values({
        organizationId: demoOrg.id,
        stageId: stage.id,
        assignedToId,
        sourceId: source.id,
        firstName: capitalizedFirst,
        lastName: last,
        email: `${first.toLowerCase()}.${last.toLowerCase()}${i}@example.com`,
        phone: `+1-555-01${String(10 + (i % 89)).padStart(2, "0")}`,
        company: `${company}${i >= 12 ? ` #${Math.floor(i / 12) + 1}` : ""}`,
        website: `https://${company.toLowerCase().replace(/[^a-z0-9]/g, "")}.example.com`,
        jobTitle: i % 3 === 0 ? "VP of Operations" : i % 3 === 1 ? "Head of Growth" : "Founder",
        serviceInterested: service,
        budgetRange: budget,
        estimatedValue,
        timeline,
        message: `We are looking for ${service} for our ${industry} team. Hoping to streamline lead response times and improve conversion within ${timeline.toLowerCase()}.`,
        sourceName: source.name,
        qualificationScore: score,
        classification,
        priority,
        status: isWon ? "won" : isLost ? "lost" : "active",
        consentGiven: true,
        lastContactedAt: stageIndex >= 2 ? new Date(createdAt.getTime() + 4 * 3600 * 1000) : null,
        nextFollowUpAt:
          !isWon && !isLost
            ? new Date(now + ((i % 7) - 2) * 24 * 3600 * 1000)
            : null,
        wonAt: isWon ? new Date(createdAt.getTime() + 7 * 24 * 3600 * 1000) : null,
        lostAt: isLost ? new Date(createdAt.getTime() + 10 * 24 * 3600 * 1000) : null,
        lostReason: isLost ? "Timeline postponed to next quarter" : null,
        createdAt,
        updatedAt: createdAt,
      })
      .returning();

    createdLeads.push(lead);

    if (i < 24) {
      await db.insert(qualificationResults).values({
        organizationId: demoOrg.id,
        leadId: lead.id,
        score,
        classification,
        requirementSummary: `${company} is seeking ${service} with an estimated budget of ${budget} and timeline of ${timeline}.`,
        relevantService: service,
        buyingSignals: [
          `Budget aligned (${budget})`,
          `Clear timeline (${timeline})`,
          "Decision-maker title identified",
        ],
        missingInformation: score < 70 ? ["Current CRM stack details", "Team seat count"] : [],
        recommendedNextAction:
          score >= 75
            ? "Send personalized discovery call invite within 2 hours"
            : "Send tailored case study and qualification questions",
        confidence: 88,
        suggestedFollowUpDraft: `Hi ${capitalizedFirst},\n\nThanks for sharing your goals around ${service} for ${company}. Based on your ${timeline.toLowerCase()} target, I'd love to walk through a tailored implementation plan.\n\nAre you available for a 20-minute call this week?`,
        scoreBreakdown: {
          serviceSuitability: Math.round(score * 0.25),
          purchaseIntent: Math.round(score * 0.25),
          budgetSuitability: Math.round(score * 0.2),
          urgency: Math.round(score * 0.2),
          contactCompleteness: Math.round(score * 0.1),
          explanation: `Scored ${score}/100 based on budget alignment (${budget}), service match (${service}), and urgency (${timeline}).`,
        },
        providerUsed: "demo_seed",
      });
    }
  }

  // Seed notes, tasks, activities, drafts for top leads
  for (let i = 0; i < 8; i++) {
    const lead = createdLeads[i];
    await db.insert(leadNotes).values({
      organizationId: demoOrg.id,
      leadId: lead.id,
      authorId: demoUser.id,
      content: `Initial review completed. High relevance for ${lead.serviceInterested}.`,
    });

    await db.insert(tasks).values({
      organizationId: demoOrg.id,
      leadId: lead.id,
      assignedToId: demoUser.id,
      title: `Follow up with ${lead.firstName} ${lead.lastName}`,
      description: `Review ${lead.serviceInterested} requirements and propose discovery call.`,
      dueAt: new Date(now + (i % 3) * 24 * 3600 * 1000),
      completed: i > 5,
    });

    await db.insert(activities).values({
      organizationId: demoOrg.id,
      leadId: lead.id,
      actorId: demoUser.id,
      type: "qualified",
      title: `Lead qualified (${lead.qualificationScore}/100 — ${lead.classification.toUpperCase()})`,
      description: `Captured from ${lead.sourceName} and scored automatically.`,
    });

    const draftStatus = i < 3 ? "draft" : i < 5 ? "approved" : i < 6 ? "scheduled" : "sent";
    await db.insert(emailDrafts).values({
      organizationId: demoOrg.id,
      leadId: lead.id,
      templateId: templates[0].id,
      createdById: demoUser.id,
      approvedById: draftStatus !== "draft" ? demoUser.id : null,
      subject: `Tailored ${lead.serviceInterested} plan for ${lead.company}`,
      body: `Hi ${lead.firstName},\n\nThank you for reaching out about ${lead.serviceInterested}. We reviewed your notes for ${lead.company} and prepared a brief outline of how we can help hit your ${lead.timeline?.toLowerCase()} goal.\n\nWould you be open to a 20-minute call on Thursday?\n\nBest,\nJordan Mercer`,
      tone: "consultative",
      status: draftStatus,
      approvedAt: draftStatus !== "draft" ? new Date(now - 3600 * 1000) : null,
      scheduledFor: draftStatus === "scheduled" ? new Date(now + 24 * 3600 * 1000) : null,
      sentAt: draftStatus === "sent" ? new Date(now - 7200 * 1000) : null,
      deliveryMode: "simulated",
    });
  }

  // Follow-up sequence
  const [seq] = await db
    .insert(followUpSequences)
    .values({
      organizationId: demoOrg.id,
      name: "Inbound High-Intent 7-Day Sequence",
      description: "Automated draft generation on Day 0, Day 3, and Day 7 with human approval.",
      isActive: true,
    })
    .returning();

  await db.insert(sequenceSteps).values([
    { sequenceId: seq.id, stepOrder: 1, delayDays: 0, templateId: templates[0].id, conditionType: "always" },
    { sequenceId: seq.id, stepOrder: 2, delayDays: 3, templateId: templates[1].id, conditionType: "if_no_reply" },
    { sequenceId: seq.id, stepOrder: 3, delayDays: 7, templateId: templates[3].id, conditionType: "if_no_reply" },
  ]);

  await db.insert(sequenceEnrollments).values([
    {
      organizationId: demoOrg.id,
      sequenceId: seq.id,
      leadId: createdLeads[0].id,
      currentStep: 2,
      status: "active",
      nextRunAt: new Date(now + 2 * 24 * 3600 * 1000),
    },
    {
      organizationId: demoOrg.id,
      sequenceId: seq.id,
      leadId: createdLeads[1].id,
      currentStep: 1,
      status: "active",
      nextRunAt: new Date(now + 24 * 3600 * 1000),
    },
  ]);

  // Workflows
  const [wf1, wf2] = await db
    .insert(workflows)
    .values([
      {
        organizationId: demoOrg.id,
        name: "Hot Lead Instant Draft & Notification",
        description: "When a lead scores >= 75, generate an initial follow-up draft and notify the assigned rep.",
        triggerType: "qualification_completed",
        conditions: [{ field: "qualificationScore", operator: "gte", value: 75 }],
        actions: [
          { type: "generate_follow_up_draft", config: { tone: "consultative" } },
          { type: "create_notification", config: { title: "Hot lead ready for review" } },
        ],
        isActive: true,
      },
      {
        organizationId: demoOrg.id,
        name: "n8n CRM & Slack Sync",
        description: "Forwards qualified leads to authenticated n8n webhook for downstream Slack & Sheets logging.",
        triggerType: "lead_captured",
        conditions: [{ field: "consentGiven", operator: "eq", value: "true" }],
        actions: [{ type: "trigger_n8n_webhook", config: { event: "lead.captured" } }],
        isActive: true,
      },
    ])
    .returning();

  await db.insert(workflowExecutionLogs).values([
    {
      organizationId: demoOrg.id,
      workflowId: wf1.id,
      leadId: createdLeads[0].id,
      status: "simulated",
      details: { action: "generate_follow_up_draft", score: createdLeads[0].qualificationScore },
    },
    {
      organizationId: demoOrg.id,
      workflowId: wf2.id,
      leadId: createdLeads[1].id,
      status: "simulated",
      details: { action: "trigger_n8n_webhook", note: "Simulated in demo mode" },
    },
  ]);

  // Appointments
  await db.insert(appointments).values([
    {
      organizationId: demoOrg.id,
      leadId: createdLeads[0].id,
      hostUserId: demoUser.id,
      title: `Discovery Call — ${createdLeads[0].company}`,
      description: "Discuss AI Lead Automation scope and timeline.",
      startTime: new Date(now + 24 * 3600 * 1000),
      endTime: new Date(now + 24 * 3600 * 1000 + 30 * 60 * 1000),
      timezone: "America/New_York",
      status: "scheduled",
      meetingLink: "https://meet.example.com/demo-discovery-1",
    },
    {
      organizationId: demoOrg.id,
      leadId: createdLeads[2].id,
      hostUserId: repOne.id,
      title: `Architecture Review — ${createdLeads[2].company}`,
      description: "Technical walkthrough of CRM & n8n webhook integration.",
      startTime: new Date(now + 48 * 3600 * 1000),
      endTime: new Date(now + 48 * 3600 * 1000 + 45 * 60 * 1000),
      timezone: "America/New_York",
      status: "scheduled",
      meetingLink: "https://meet.example.com/demo-review-2",
    },
  ]);

  // Notifications
  await db.insert(notifications).values([
    {
      organizationId: demoOrg.id,
      userId: demoUser.id,
      type: "new_qualified_lead",
      title: "Hot lead captured",
      message: `${createdLeads[0].firstName} ${createdLeads[0].lastName} (${createdLeads[0].company}) scored ${createdLeads[0].qualificationScore}/100.`,
      href: `/app/leads/${createdLeads[0].id}`,
      isRead: false,
    },
    {
      organizationId: demoOrg.id,
      userId: demoUser.id,
      type: "draft_awaiting_approval",
      title: "3 follow-up drafts awaiting approval",
      message: "Review and approve AI-generated outreach drafts before sending.",
      href: "/app/inbox",
      isRead: false,
    },
    {
      organizationId: demoOrg.id,
      userId: demoUser.id,
      type: "meeting_scheduled",
      title: "Upcoming discovery call",
      message: `Discovery Call with ${createdLeads[0].company} scheduled for tomorrow.`,
      href: "/app/appointments",
      isRead: true,
    },
  ]);

  return { demoOrgId: demoOrg.id, demoUserId: demoUser.id };
}
