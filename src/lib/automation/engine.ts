import { RUNTIME_MODE, IS_LOCAL_MODE, AGENT_NAME } from "../config";
import { createAdapter, type Adapter } from "../data/adapter";
import { localDriver } from "../data/driver";
import { createSupabaseAdminClient } from "../supabase/clients";
import { createSupabaseDriver } from "../data/driver";
import {
  classifyReply,
  analyzePipeline,
  generateSequence,
  type DottieInput,
} from "../providers/openai";
import {
  createCalendarEvent,
  extractEmailAddress,
  findFreeSlot,
  listUnreadGmailMessages,
  markGmailRead,
  sendGmail,
} from "../providers/google";
import { uid } from "../utils";

function userAdapter(userId: string): Adapter {
  if (IS_LOCAL_MODE) return createAdapter(userId, localDriver, true);
  return createAdapter(userId, createSupabaseDriver(createSupabaseAdminClient()), false);
}

function render(template: string, values: Record<string, string>): string {
  return template.replace(/\{\{(\w+)\}\}/g, (_, key: string) => values[key] ?? `{{${key}}}`);
}

function templateValues(input: { leadName?: string | null; company?: string | null; senderName?: string; product?: string }) {
  return {
    firstName: (input.leadName || "there").split(/\s+/)[0],
    name: input.leadName || "there",
    company: input.company || "your company",
    senderName: input.senderName || "The Connector team",
    product: input.product || "Connector",
  };
}

export async function runCampaignSending(userId: string) {
  const adapter = userAdapter(userId);
  const profile = await adapter.getProfile();
  const due = await adapter.getDueEnrollments(userId);
  let sent = 0;
  let failed = 0;
  for (const enrollment of due) {
    try {
      const [campaign, lead] = await Promise.all([
        adapter.getCampaign(enrollment.campaignId),
        adapter.getLead(enrollment.leadId),
      ]);
      if (!campaign || !lead || !campaign.steps.length) {
        await adapter.updateEnrollment(enrollment.id, { status: "completed", lastError: "Campaign or lead unavailable" });
        continue;
      }
      if (!lead.email) {
        await adapter.updateEnrollment(enrollment.id, { status: "paused", lastError: "Lead has no email address" });
        continue;
      }
      const step = campaign.steps[enrollment.currentStep];
      if (!step) {
        await adapter.updateEnrollment(enrollment.id, { status: "completed", currentStep: campaign.steps.length, lastError: null });
        continue;
      }
      const values = templateValues({
        leadName: lead.name,
        company: lead.company,
        senderName: profile?.fullName || "The Connector team",
        product: profile?.productDescription || "Connector",
      });
      const result = await sendGmail(adapter, userId, {
        to: lead.email,
        subject: render(step.subject, values),
        body: render(step.body, values),
        threadId: enrollment.gmailThreadId,
        from: profile?.email,
      });
      await adapter.logEmail({
        leadId: lead.id,
        campaignId: campaign.id,
        enrollmentId: enrollment.id,
        direction: "outbound",
        fromEmail: result.from,
        toEmail: lead.email,
        subject: render(step.subject, values),
        body: render(step.body, values),
        gmailMessageId: result.id,
        gmailThreadId: result.threadId,
        provider: result.provider,
        status: "sent",
      });
      await adapter.updateLead(lead.id, { status: lead.status === "new" || lead.status === "enriched" ? "contacted" : lead.status, lastContactedAt: new Date().toISOString() });
      await adapter.createActivity({ leadId: lead.id, campaignId: campaign.id, type: "email", summary: `Sent step ${enrollment.currentStep + 1} of "${campaign.name}" to ${lead.name}`, metadata: { provider: result.provider } });
      const nextStep = campaign.steps[enrollment.currentStep + 1];
      await adapter.updateEnrollment(enrollment.id, {
        currentStep: enrollment.currentStep + 1,
        status: nextStep ? "active" : "completed",
        nextSendAt: nextStep ? new Date(Date.now() + Math.max(0, nextStep.delayDays) * 86400000).toISOString() : new Date().toISOString(),
        gmailThreadId: result.threadId,
        lastError: null,
      });
      sent += 1;
    } catch (error) {
      failed += 1;
      const message = error instanceof Error ? error.message : "Send failed";
      await adapter.updateEnrollment(enrollment.id, { status: "paused", lastError: message.slice(0, 400) });
      await adapter.createNotification({ title: "Campaign send paused", body: message.slice(0, 180), type: "error", href: "/campaigns" });
    }
  }
  return { sent, failed };
}

async function classifySafely(body: string, leadName: string | null) {
  try {
    return await classifyReply(body, leadName ? ({ name: leadName } as never) : null);
  } catch (error) {
    return {
      intent: "neutral",
      sentiment: "neutral",
      confidence: 0.2,
      suggestedReply: "Thanks for the note — I'll follow up shortly.",
      meetingIntent: false,
      classificationError: error instanceof Error ? error.message : "Classification unavailable",
    };
  }
}

export async function recordReply(input: {
  userId: string;
  body: string;
  fromEmail?: string | null;
  subject?: string | null;
  gmailMessageId?: string | null;
  gmailThreadId?: string | null;
  receivedAt?: string;
  leadId?: string | null;
}) {
  const adapter = userAdapter(input.userId);
  const existingReplies = await adapter.listReplies();
  if (input.gmailMessageId && existingReplies.some((reply) => reply.gmailMessageId === input.gmailMessageId)) {
    return { created: false, reason: "duplicate" as const };
  }
  const lead = input.leadId
    ? await adapter.getLead(input.leadId)
    : input.fromEmail
      ? await adapter.findLeadByEmail(input.userId, input.fromEmail.toLowerCase())
      : null;
  const analysis = await classifySafely(input.body, lead?.name || null);
  const reply = await adapter.createReply({
    userId: input.userId,
    leadId: lead?.id || null,
    emailId: null,
    gmailMessageId: input.gmailMessageId || null,
    gmailThreadId: input.gmailThreadId || null,
    fromEmail: input.fromEmail || null,
    subject: input.subject || null,
    body: input.body,
    receivedAt: input.receivedAt || new Date().toISOString(),
    aiIntent: analysis.intent,
    sentiment: analysis.sentiment,
    confidence: analysis.confidence,
    suggestedReply: analysis.suggestedReply,
    meetingIntent: analysis.meetingIntent,
    processed: false,
  });
  if (lead) {
    await adapter.updateLead(lead.id, { status: analysis.intent === "negative" ? lead.status : "replied" });
  }
  if (input.gmailThreadId) {
    const enrollment = await adapter.findEnrollmentByThread(input.userId, input.gmailThreadId);
    if (enrollment && ["active", "paused"].includes(enrollment.status)) {
      await adapter.updateEnrollment(enrollment.id, {
        status: analysis.intent === "negative" ? "completed" : "paused",
        lastError: null,
      });
    }
  }
  await adapter.createNotification({
    title: `New reply${lead ? ` from ${lead.name}` : ""}`,
    body: `${analysis.intent.replace("_", " ")} intent detected${analysis.meetingIntent ? " — meeting requested" : ""}.`,
    type: "reply",
    href: "/replies",
  });
  await adapter.createActivity({
    leadId: lead?.id || null,
    type: "reply",
    summary: `AI classified reply as ${analysis.intent}`,
    metadata: { replyId: reply.id, confidence: analysis.confidence },
  });
  return { created: true, replyId: reply.id, analysis };
}

export async function scheduleMeetingFromReply(userId: string, leadId: string, replyId?: string) {
  const adapter = userAdapter(userId);
  const [lead, profile] = await Promise.all([adapter.getLead(leadId), adapter.getProfile()]);
  if (!lead || !lead.email) throw new Error("This lead needs an email address before scheduling.");
  const slot = await findFreeSlot(adapter, userId, { timezone: profile?.timezone || "UTC", durationMin: 30 });
  const event = await createCalendarEvent(adapter, userId, {
    title: `Discovery call — ${lead.company || lead.name}`,
    startAt: slot.startAt,
    endAt: slot.endAt,
    attendeeEmail: lead.email,
    timezone: profile?.timezone || "UTC",
    description: `Scheduled by ${AGENT_NAME} after a positive reply from ${lead.name}.`,
  });
  const meeting = await adapter.createMeeting({
    leadId: lead.id,
    title: `Discovery call — ${lead.company || lead.name}`,
    startAt: slot.startAt,
    endAt: slot.endAt,
    attendeeEmail: lead.email,
    googleEventId: event.eventId,
    meetLink: event.meetLink,
    status: "scheduled",
    source: event.provider,
  });
  await adapter.updateLead(lead.id, { status: "meeting" });
  if (replyId) await adapter.updateReply(replyId, { processed: true, meetingIntent: true });
  const enrollments = await adapter.listEnrollments();
  for (const enrollment of enrollments.filter((item) => item.leadId === lead.id && item.status === "active")) {
    await adapter.updateEnrollment(enrollment.id, { status: "completed" });
  }
  await adapter.createNotification({
    title: "Meeting scheduled",
    body: `${lead.name} has a discovery call on ${new Date(slot.startAt).toLocaleString()}.`,
    type: "meeting",
    href: "/meetings",
  });
  await adapter.createActivity({ leadId: lead.id, type: "meeting", summary: `Meeting scheduled with ${lead.name}`, metadata: { meetingId: meeting.id } });
  return meeting;
}

export async function scheduleMeetingForLead(userId: string, leadId: string) {
  return scheduleMeetingFromReply(userId, leadId);
}

export async function sendFollowUp(userId: string, leadId: string) {
  const adapter = userAdapter(userId);
  const [lead, profile] = await Promise.all([adapter.getLead(leadId), adapter.getProfile()]);
  if (!lead) throw new Error("Lead not found.");
  if (!lead.email) throw new Error("Add an email address before sending a follow-up.");
  const generated = await generateSequence({ lead, profile, goal: "Re-engage this lead", count: 1 });
  const step = generated.steps[0];
  const values = templateValues({ leadName: lead.name, company: lead.company, senderName: profile?.fullName, product: profile?.productDescription });
  const subject = render(step.subject, values);
  const body = render(step.body, values);
  const result = await sendGmail(adapter, userId, { to: lead.email, subject, body, from: profile?.email });
  await adapter.logEmail({
    leadId: lead.id,
    direction: "outbound",
    fromEmail: result.from,
    toEmail: lead.email,
    subject,
    body,
    gmailMessageId: result.id,
    gmailThreadId: result.threadId,
    provider: result.provider,
  });
  await adapter.updateLead(lead.id, { status: "contacted", lastContactedAt: new Date().toISOString() });
  await adapter.createActivity({ leadId: lead.id, type: "followup", summary: `Sent AI follow-up to ${lead.name}`, metadata: { provider: result.provider } });
  return { sent: true, provider: result.provider };
}

export async function processReplies(userId: string) {
  const adapter = userAdapter(userId);
  const unread = await listUnreadGmailMessages(adapter, userId);
  for (const message of unread) {
    try {
      const result = await recordReply({
        userId,
        body: message.body,
        fromEmail: extractEmailAddress(message.from),
        subject: message.subject,
        gmailMessageId: message.id,
        gmailThreadId: message.threadId,
        receivedAt: message.receivedAt,
      });
      if (result.created && "analysis" in result && result.analysis?.meetingIntent && result.replyId) {
        const leadId = (await adapter.getReply(result.replyId))?.leadId;
        if (leadId) await scheduleMeetingFromReply(userId, leadId, result.replyId);
      }
      await markGmailRead(adapter, userId, message.id);
    } catch (error) {
      await adapter.createNotification({
        title: "Reply processing failed",
        body: error instanceof Error ? error.message.slice(0, 180) : "Unknown error",
        type: "error",
        href: "/replies",
      });
    }
  }

  const pending = await adapter.listRepliesForProcessing(userId);
  for (const reply of pending) {
    if (!reply.leadId || !reply.meetingIntent) continue;
    try {
      await scheduleMeetingFromReply(userId, reply.leadId, reply.id);
    } catch {
      // Leave the reply unprocessed so a human can schedule it manually.
    }
  }
  return { processed: unread.length + pending.length };
}

export async function runDottie(userId: string) {
  const adapter = userAdapter(userId);
  const [profile, leads, campaigns, enrollments, replies, meetings, existing] = await Promise.all([
    adapter.getProfile(),
    adapter.listLeads(),
    adapter.listCampaigns(),
    adapter.listEnrollments(),
    adapter.listReplies(),
    adapter.listMeetings(),
    adapter.listRecommendations(),
  ]);
  const input: DottieInput = {
    profile,
    leads,
    campaigns,
    enrollments: enrollments.map((item) => ({ leadId: item.leadId, status: item.status, lastError: item.lastError })),
    replies: replies.map((item) => ({ leadId: item.leadId, aiIntent: item.aiIntent, meetingIntent: item.meetingIntent, body: item.body })),
    meetings: meetings.map((item) => ({ leadId: item.leadId, startAt: item.startAt })),
  };
  const recommendations = await analyzePipeline(input);
  let created = 0;
  for (const recommendation of recommendations) {
    const duplicate = existing.some(
      (item) => item.kind === recommendation.kind && item.title === recommendation.title && item.status === "pending",
    );
    if (duplicate) continue;
    const action = recommendation.action as Record<string, unknown>;
    await adapter.createRecommendation({
      userId,
      leadId: (action.leadId as string) || null,
      campaignId: (action.campaignId as string) || null,
      kind: recommendation.kind,
      severity: recommendation.severity,
      title: recommendation.title,
      detail: recommendation.detail,
      action,
      status: "pending",
    });
    created += 1;
    if (recommendation.severity === "critical" || recommendation.severity === "high") {
      await adapter.createNotification({
        title: `${AGENT_NAME}: ${recommendation.title}`,
        body: recommendation.detail,
        type: "dottie",
        href: "/dottie",
      });
    }
  }
  if (created) await adapter.createActivity({ type: "dottie", summary: `${AGENT_NAME} analyzed the pipeline`, metadata: { created } });
  return { created };
}

export async function runAutomation() {
  const admin = IS_LOCAL_MODE
    ? createAdapter(null, localDriver, true)
    : createAdapter(null, createSupabaseDriver(createSupabaseAdminClient()), false);
  const googleUsers = await admin.listUsersWithIntegration("google");
  const localUsers = IS_LOCAL_MODE ? await admin.listUsersWithIntegration("local_mail") : [];
  const userIds = [...new Set([...googleUsers, ...localUsers])];
  const results: Array<{ userId: string; sent: number; failed: number; replies: number; dottie: number; error?: string }> = [];
  for (const userId of userIds) {
    try {
      const [sending, replies, dottie] = await Promise.all([
        runCampaignSending(userId),
        processReplies(userId),
        runDottie(userId),
      ]);
      results.push({ userId, ...sending, replies: replies.processed, dottie: dottie.created });
    } catch (error) {
      results.push({ userId, sent: 0, failed: 0, replies: 0, dottie: 0, error: error instanceof Error ? error.message : "Unknown error" });
    }
  }
  return { mode: RUNTIME_MODE, processedAt: new Date().toISOString(), users: results };
}
