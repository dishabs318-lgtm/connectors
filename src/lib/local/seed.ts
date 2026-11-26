import bcrypt from "bcryptjs";
import { localDb } from "./db";

export const DEMO_USER_ID = "00000000-0000-4000-8000-000000000001";
export const DEMO_EMAIL = "demo@connector.local";
export const DEMO_PASSWORD = "demo1234";

const hour = 3600_000;
const day = 24 * hour;

/** Idempotent development seed. Only used when DATA_MODE=local. */
export function ensureLocalSeed(): void {
  const existing = localDb.select("users", { filters: [{ col: "id", op: "eq", value: DEMO_USER_ID }], limit: 1 })[0];
  const now = Date.now();
  if (!existing) {
    localDb.insert("users", [
      {
        id: DEMO_USER_ID,
        email: DEMO_EMAIL,
        passwordHash: bcrypt.hashSync(DEMO_PASSWORD, 10),
        fullName: "Alex Morgan",
        resetToken: null,
        resetExpires: null,
        createdAt: now - 30 * day,
      },
    ]);
    localDb.insert("profiles", [
      {
        id: DEMO_USER_ID,
        email: DEMO_EMAIL,
        fullName: "Alex Morgan",
        company: "Northstar Labs",
        role: "Head of Sales",
        timezone: "America/New_York",
        icp: {
          titles: ["VP Sales", "Head of Revenue Operations", "Sales Director"],
          industries: ["SaaS", "Fintech"],
          locations: ["United States", "Canada"],
          employeeMin: 20,
          employeeMax: 500,
          keywords: "outbound revenue teams",
        },
        tone: "consultative",
        productDescription: "Connector helps revenue teams turn cold outbound into booked meetings with AI-guided prospecting and follow-up.",
        onboardingComplete: true,
        createdAt: now - 30 * day,
        updatedAt: now - 12 * day,
      },
    ]);
  }

  if (localDb.select("leads", { filters: [{ col: "userId", op: "eq", value: DEMO_USER_ID }], limit: 1 }).length) return;

  const leadRows = [
    ["Maya Chen", "VP Sales", "Lumen Cloud", "maya@lumencloud.io", "San Francisco, CA", "SaaS", "replied", 92],
    ["Daniel Ortiz", "Head of RevOps", "Fold Finance", "daniel@foldfinance.com", "Austin, TX", "Fintech", "meeting", 88],
    ["Priya Raman", "Sales Director", "Atlas Grid", "priya@atlasgrid.com", "New York, NY", "SaaS", "contacted", 81],
    ["James Whitfield", "COO", "Beacon Health", "james@beaconhealth.co", "Boston, MA", "Healthcare", "new", 74],
    ["Sofia Marin", "VP Growth", "Papertrail", "sofia@papertrail.app", "Remote", "SaaS", "enriched", 69],
    ["Noah Kim", "Revenue Lead", "Vertex AI", "noah@vertexai.dev", "Seattle, WA", "AI", "new", 63],
    ["Elena Torres", "Sales Manager", "Brightpath", "elena@brightpath.com", "Chicago, IL", "Education", "new", 58],
    ["Marcus Reed", "Founder", "SproutWorks", "marcus@sproutworks.co", "Denver, CO", "Retail", "disqualified", 41],
  ] as const;

  const leads = leadRows.map((row, index) => ({
    id: `demo-lead-${index + 1}`,
    userId: DEMO_USER_ID,
    name: row[0],
    title: row[1],
    company: row[2],
    email: row[3],
    phone: index < 3 ? `+1 415 555 0${100 + index}` : null,
    linkedinUrl: `https://linkedin.com/in/${row[0].toLowerCase().replace(/\s+/g, "-")}`,
    location: row[4],
    industry: row[5],
    source: index % 3 === 0 ? "apollo" : "manual",
    provider: "local_simulation",
    status: row[6],
    score: row[7],
    insight: index === 0 ? "Opened 3 emails and replied positively. Ready for a discovery call." : null,
    enrichment: { verified: index < 5, source: "local_simulation" },
    lastContactedAt: index < 4 ? new Date(now - (index + 1) * day).toISOString() : null,
    createdAt: new Date(now - (20 - index) * day).toISOString(),
    updatedAt: new Date(now - index * day).toISOString(),
  }));
  localDb.insert("leads", leads);

  localDb.insert("campaigns", [
    {
      id: "demo-campaign-1",
      userId: DEMO_USER_ID,
      name: "Revenue leaders — outbound launch",
      description: "A three-touch sequence for sales leaders at growing SaaS and fintech companies.",
      goal: "Book 5 discovery calls this month",
      status: "active",
      settings: { tone: "consultative", sendingWindow: "09:00-17:00", timezone: "America/New_York" },
      createdAt: new Date(now - 14 * day).toISOString(),
      updatedAt: new Date(now - 2 * day).toISOString(),
    },
    {
      id: "demo-campaign-2",
      userId: DEMO_USER_ID,
      name: "Cold lead reactivation",
      description: "Re-engage prospects who went quiet after the first touch.",
      goal: "Revive stalled conversations",
      status: "paused",
      settings: { tone: "direct" },
      createdAt: new Date(now - 8 * day).toISOString(),
      updatedAt: new Date(now - 4 * day).toISOString(),
    },
  ]);

  localDb.insert("campaign_steps", [
    { id: "demo-step-1", userId: DEMO_USER_ID, campaignId: "demo-campaign-1", stepOrder: 0, subject: "A question about {{company}}'s pipeline", body: "Hi {{firstName}},\n\nI noticed {{company}} is scaling its revenue team. Connector helps teams like yours book more meetings without adding headcount.\n\nWorth a quick look?\n\n— {{senderName}}", delayDays: 0, channel: "email", createdAt: now - 14 * day },
    { id: "demo-step-2", userId: DEMO_USER_ID, campaignId: "demo-campaign-1", stepOrder: 1, subject: "Following up", body: "Hi {{firstName}},\n\nWanted to share how teams at {{company}}-sized businesses use Connector to enrich leads and follow up automatically.\n\nOpen to a 15-minute call?\n\n— {{senderName}}", delayDays: 3, channel: "email", createdAt: now - 14 * day },
    { id: "demo-step-3", userId: DEMO_USER_ID, campaignId: "demo-campaign-1", stepOrder: 2, subject: "Should I close the loop?", body: "Hi {{firstName}},\n\nI'll close the loop for now. If inbound pipeline is a priority this quarter, I'd love to reconnect.\n\n— {{senderName}}", delayDays: 7, channel: "email", createdAt: now - 14 * day },
    { id: "demo-step-4", userId: DEMO_USER_ID, campaignId: "demo-campaign-2", stepOrder: 0, subject: "Still on my radar", body: "Hi {{firstName}},\n\nCircling back on {{company}}. Is now a better time?\n\n— {{senderName}}", delayDays: 0, channel: "email", createdAt: now - 8 * day },
  ]);

  localDb.insert("campaign_enrollments", [
    { id: "demo-enroll-1", userId: DEMO_USER_ID, campaignId: "demo-campaign-1", leadId: "demo-lead-1", status: "replied", currentStep: 1, nextSendAt: now + 2 * day, gmailThreadId: "demo-thread-1", lastError: null, createdAt: now - 10 * day, updatedAt: now - 2 * day },
    { id: "demo-enroll-2", userId: DEMO_USER_ID, campaignId: "demo-campaign-1", leadId: "demo-lead-2", status: "completed", currentStep: 2, nextSendAt: now + 5 * day, gmailThreadId: "demo-thread-2", lastError: null, createdAt: now - 12 * day, updatedAt: now - day },
    { id: "demo-enroll-3", userId: DEMO_USER_ID, campaignId: "demo-campaign-1", leadId: "demo-lead-3", status: "active", currentStep: 1, nextSendAt: now + 6 * hour, gmailThreadId: null, lastError: null, createdAt: now - 3 * day, updatedAt: now - 3 * day },
    { id: "demo-enroll-4", userId: DEMO_USER_ID, campaignId: "demo-campaign-1", leadId: "demo-lead-5", status: "active", currentStep: 0, nextSendAt: now - 2 * hour, gmailThreadId: null, lastError: null, createdAt: now - 2 * day, updatedAt: now - 2 * day },
    { id: "demo-enroll-5", userId: DEMO_USER_ID, campaignId: "demo-campaign-2", leadId: "demo-lead-7", status: "paused", currentStep: 0, nextSendAt: now + day, gmailThreadId: null, lastError: null, createdAt: now - 6 * day, updatedAt: now - 4 * day },
  ]);

  localDb.insert("emails", [
    { id: "demo-email-1", userId: DEMO_USER_ID, leadId: "demo-lead-1", campaignId: "demo-campaign-1", enrollmentId: "demo-enroll-1", direction: "outbound", fromEmail: DEMO_EMAIL, toEmail: "maya@lumencloud.io", subject: "A question about Lumen Cloud's pipeline", body: "Hi Maya,\n\nI noticed Lumen Cloud is scaling its revenue team...", gmailMessageId: "demo-msg-1", gmailThreadId: "demo-thread-1", provider: "local_simulation", status: "sent", error: null, sentAt: new Date(now - 3 * day).toISOString(), createdAt: new Date(now - 3 * day).toISOString() },
    { id: "demo-email-2", userId: DEMO_USER_ID, leadId: "demo-lead-2", campaignId: "demo-campaign-1", enrollmentId: "demo-enroll-2", direction: "outbound", fromEmail: DEMO_EMAIL, toEmail: "daniel@foldfinance.com", subject: "Following up", body: "Hi Daniel,\n\nWanted to share how teams at Fold Finance use Connector...", gmailMessageId: "demo-msg-2", gmailThreadId: "demo-thread-2", provider: "local_simulation", status: "sent", error: null, sentAt: new Date(now - 5 * day).toISOString(), createdAt: new Date(now - 5 * day).toISOString() },
  ]);

  localDb.insert("inbound_replies", [
    { id: "demo-reply-1", userId: DEMO_USER_ID, leadId: "demo-lead-1", emailId: "demo-email-1", gmailMessageId: "demo-reply-msg-1", gmailThreadId: "demo-thread-1", fromEmail: "maya@lumencloud.io", subject: "Re: A question about Lumen Cloud's pipeline", body: "Hi Alex, this is interesting. I have 20 minutes Thursday afternoon if you want to walk me through it.", receivedAt: new Date(now - 2 * day).toISOString(), aiIntent: "positive", sentiment: "positive", confidence: 0.94, suggestedReply: "Thursday at 2:00 PM works well — I'll send an invite now.", meetingIntent: true, processed: true, createdAt: new Date(now - 2 * day).toISOString() },
    { id: "demo-reply-2", userId: DEMO_USER_ID, leadId: "demo-lead-4", emailId: null, gmailMessageId: "demo-reply-msg-2", gmailThreadId: null, fromEmail: "james@beaconhealth.co", subject: "Re: Quick question", body: "Thanks for reaching out, but we are not evaluating new tools this quarter.", receivedAt: new Date(now - 4 * hour).toISOString(), aiIntent: "negative", sentiment: "negative", confidence: 0.91, suggestedReply: "Understood — I'll check back next quarter.", meetingIntent: false, processed: false, createdAt: new Date(now - 4 * hour).toISOString() },
  ]);

  localDb.insert("meetings", [
    { id: "demo-meeting-1", userId: DEMO_USER_ID, leadId: "demo-lead-2", title: "Discovery call — Fold Finance", startAt: new Date(now + 2 * day).toISOString(), endAt: new Date(now + 2 * day + 30 * 60000).toISOString(), attendeeEmail: "daniel@foldfinance.com", googleEventId: null, meetLink: null, status: "scheduled", source: "local_simulation", createdAt: new Date(now - day).toISOString() },
  ]);

  localDb.insert("ai_recommendations", [
    { id: "demo-rec-1", userId: DEMO_USER_ID, leadId: "demo-lead-4", campaignId: null, kind: "cold_lead", severity: "high", title: "James Whitfield is going cold", detail: "No engagement for 18 days. Send a short break-up email or move the lead to nurture.", action: { type: "send_followup", leadId: "demo-lead-4" }, status: "pending", createdAt: new Date(now - 2 * hour).toISOString() },
    { id: "demo-rec-2", userId: DEMO_USER_ID, leadId: "demo-lead-1", campaignId: "demo-campaign-1", kind: "meeting", severity: "critical", title: "Book the meeting with Maya Chen", detail: "Maya replied positively and suggested Thursday. Schedule before the window closes.", action: { type: "schedule_meeting", leadId: "demo-lead-1" }, status: "pending", createdAt: new Date(now - hour).toISOString() },
    { id: "demo-rec-3", userId: DEMO_USER_ID, leadId: null, campaignId: "demo-campaign-1", kind: "campaign", severity: "medium", title: "Step 2 reply rate is below target", detail: "Only 8% of contacts reply after the second touch. Try a shorter subject line.", action: { type: "review_campaign", campaignId: "demo-campaign-1" }, status: "pending", createdAt: new Date(now - 5 * hour).toISOString() },
  ]);

  localDb.insert("notifications", [
    { id: "demo-notif-1", userId: DEMO_USER_ID, title: "New reply from Maya Chen", body: "Positive intent detected — a meeting was suggested.", type: "reply", href: "/replies", read: false, createdAt: new Date(now - 2 * hour).toISOString() },
    { id: "demo-notif-2", userId: DEMO_USER_ID, title: "Dottie found 3 actions for you", body: "One lead is going cold and one is ready to book.", type: "dottie", href: "/dottie", read: false, createdAt: new Date(now - hour).toISOString() },
  ]);

  localDb.insert("activities", [
    { id: "demo-act-1", userId: DEMO_USER_ID, leadId: "demo-lead-1", campaignId: "demo-campaign-1", type: "reply", summary: "Maya Chen replied positively", metadata: {}, createdAt: new Date(now - 2 * hour).toISOString() },
    { id: "demo-act-2", userId: DEMO_USER_ID, leadId: "demo-lead-5", campaignId: "demo-campaign-1", type: "email", summary: "Follow-up due for Sofia Marin", metadata: {}, createdAt: new Date(now - 6 * hour).toISOString() },
    { id: "demo-act-3", userId: DEMO_USER_ID, leadId: null, campaignId: null, type: "dottie", summary: "Dottie analyzed the pipeline", metadata: {}, createdAt: new Date(now - day).toISOString() },
  ]);

  localDb.insert("integrations", [
    { id: "demo-integration-1", userId: DEMO_USER_ID, provider: "local_mail", email: DEMO_EMAIL, accessTokenEnc: null, refreshTokenEnc: null, scopes: "local_outbox", expiresAt: null, status: "connected", lastError: null, updatedAt: new Date(now - day).toISOString() },
  ]);
}
