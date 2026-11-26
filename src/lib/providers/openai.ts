import { z } from "zod";
import { IS_LOCAL_MODE } from "../config";
import { serverEnv } from "../env";
import { clamp, stripHtml } from "../utils";
import type { Campaign, Lead, Profile, Recommendation } from "../types";
import { ProviderError } from "./apollo";

const sequenceSchema = z.object({
  steps: z.array(z.object({
    subject: z.string().min(1),
    body: z.string().min(1),
    delayDays: z.number().int().min(0).max(60),
  })).min(1).max(8),
  personalizationNote: z.string().optional(),
});
const scoreSchema = z.object({ score: z.number().min(0).max(100), insight: z.string().min(1) });
const replySchema = z.object({
  intent: z.enum(["positive", "negative", "neutral", "question", "out_of_office"]),
  sentiment: z.enum(["positive", "negative", "neutral"]),
  confidence: z.number().min(0).max(1),
  suggestedReply: z.string().min(1),
  meetingIntent: z.boolean(),
});
const dottieSchema = z.object({
  recommendations: z.array(z.object({
    kind: z.string(),
    severity: z.enum(["low", "medium", "high", "critical"]),
    title: z.string().min(1),
    detail: z.string().min(1),
    action: z.record(z.string(), z.unknown()).default({}),
  })).max(12),
});

async function callOpenAiJson<T>(system: string, user: string, schema: z.ZodType<T>): Promise<T> {
  if (!serverEnv.openaiKey) {
    if (IS_LOCAL_MODE) throw new ProviderError("LOCAL_AI", "local_ai");
    throw new ProviderError("OpenAI API key is not configured. Add OPENAI_API_KEY to .env.local.", "openai_not_configured");
  }
  let lastError = "Unknown OpenAI error";
  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      const response = await fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${serverEnv.openaiKey}` },
        body: JSON.stringify({
          model: serverEnv.openaiModel,
          temperature: 0.4,
          response_format: { type: "json_object" },
          messages: [
            { role: "system", content: `${system}\n\nReturn ONLY valid JSON matching the requested shape. No markdown.` },
            { role: "user", content: user },
          ],
        }),
        signal: AbortSignal.timeout(60000),
      });
      if (!response.ok) {
        const detail = await response.text().catch(() => "");
        lastError = `OpenAI request failed (${response.status}). ${detail.slice(0, 240)}`;
        if (response.status < 500) break;
        continue;
      }
      const data = (await response.json()) as { choices?: Array<{ message?: { content?: string } }> };
      const content = data.choices?.[0]?.message?.content || "";
      const cleaned = content.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "").trim();
      const parsed = schema.safeParse(JSON.parse(cleaned));
      if (parsed.success) return parsed.data;
      lastError = `OpenAI returned an unexpected shape: ${parsed.error.issues[0]?.message || "invalid JSON"}`;
    } catch (error) {
      lastError = error instanceof Error ? error.message : "OpenAI request failed";
    }
  }
  throw new ProviderError(lastError, "openai_error");
}

function context(lead: Lead | null, profile: Profile | null) {
  return {
    firstName: lead?.name?.split(" ")[0] || "there",
    company: lead?.company || "your company",
    title: lead?.title || "leader",
    senderName: profile?.fullName || "The Connector team",
    product: profile?.productDescription || "Connector, an AI sales automation platform",
    tone: profile?.tone || "professional",
    insight: lead?.insight || "",
  };
}

function fillTemplate(template: string, vars: Record<string, string>) {
  return template.replace(/\{\{(\w+)\}\}/g, (_, key: string) => vars[key] || `{{${key}}}`);
}

function localSequence(lead: Lead | null, profile: Profile | null, goal: string) {
  const vars = context(lead, profile);
  const steps = [
    {
      subject: fillTemplate(`A quick idea for {{company}}`, vars),
      body: fillTemplate(`Hi {{firstName}},\n\nI noticed {{company}} is focused on {{title}} priorities. {{product}} helps teams book more qualified conversations without adding headcount.\n\nWould it be worth a 15-minute conversation this week?\n\n— {{senderName}}`, vars),
      delayDays: 0,
    },
    {
      subject: fillTemplate(`Re: {{company}}`, vars),
      body: fillTemplate(`Hi {{firstName}},\n\nFollowing up on my note. We helped a similar team shorten follow-up time and surface warm replies automatically.\n\nIf ${goal || "booking more meetings"} is on your roadmap, I can share the playbook.\n\n— {{senderName}}`, vars),
      delayDays: 3,
    },
    {
      subject: fillTemplate(`Should I close the loop?`, vars),
      body: fillTemplate(`Hi {{firstName}},\n\nI don't want to clutter your inbox, so I'll close the loop here. If pipeline generation becomes a priority, I'm easy to find.\n\n— {{senderName}}`, vars),
      delayDays: 7,
    },
  ];
  return { steps, personalizationNote: "Generated locally from lead role and profile context." };
}

export async function generateSequence(input: {
  lead?: Lead | null;
  profile: Profile | null;
  campaign?: Campaign | null;
  goal?: string;
  count?: number;
}) {
  const vars = context(input.lead || null, input.profile);
  const system =
    "You are a world-class B2B sales copywriter. Write concise, specific, human outbound emails. Never use hype, never claim facts you do not know, and always include a clear low-friction call to action. Use the placeholders {{firstName}}, {{company}}, {{senderName}}, {{product}} where appropriate. Vary subjects and avoid spam words.";
  const user = JSON.stringify({
    tone: vars.tone,
    product: vars.product,
    goal: input.goal || input.campaign?.goal || "Book a discovery meeting",
    lead: {
      name: input.lead?.name,
      title: input.lead?.title,
      company: input.lead?.company,
      industry: input.lead?.industry,
      score: input.lead?.score,
      insight: input.lead?.insight,
    },
    steps: input.count || input.campaign?.steps.length || 3,
    outputShape: { steps: [{ subject: "string", body: "string", delayDays: "number" }], personalizationNote: "string" },
  });
  if (!serverEnv.openaiKey && IS_LOCAL_MODE) return localSequence(input.lead || null, input.profile, input.goal || "");
  const result = await callOpenAiJson(system, user, sequenceSchema);
  return {
    steps: result.steps.map((step, index) => ({
      subject: fillTemplate(step.subject, vars),
      body: fillTemplate(step.body, vars),
      delayDays: step.delayDays ?? index * 3,
    })).slice(0, 8),
    personalizationNote: result.personalizationNote || "Generated with OpenAI.",
  };
}

export async function scoreLead(lead: Lead, profile: Profile | null) {
  const system = "You are a B2B lead qualification analyst. Score fit from 0-100 using role relevance, company fit, signal strength and contactability. Be conservative and explain briefly.";
  const user = JSON.stringify({
    icp: profile?.icp || {},
    product: profile?.productDescription || "",
    lead: { name: lead.name, title: lead.title, company: lead.company, industry: lead.industry, location: lead.location, enrichment: lead.enrichment },
    outputShape: { score: "number", insight: "string" },
  });
  if (!serverEnv.openaiKey && IS_LOCAL_MODE) {
    const icpTitles = (profile?.icp?.titles || []) as string[];
    const title = (lead.title || "").toLowerCase();
    const match = icpTitles.some((item) => title.includes(item.toLowerCase().split(" ")[0]));
    const score = clamp((match ? 72 : 48) + (lead.email ? 12 : 0) + (lead.phone ? 8 : 0) + ((lead.score || 0) % 10), 1, 99);
    return { score, insight: match ? "Strong title match with your ICP and reachable contact data." : "Partial ICP fit; verify role and company size before outreach." };
  }
  return callOpenAiJson(system, user, scoreSchema);
}

export async function classifyReply(body: string, lead: Lead | null) {
  const clean = stripHtml(body).slice(0, 6000);
  const system = "You classify inbound sales replies. Detect meeting intent precisely. Suggest one short, friendly, specific reply that advances the conversation. Never invent availability or facts.";
  const user = JSON.stringify({
    lead: { name: lead?.name, company: lead?.company },
    reply: clean,
    outputShape: { intent: "positive|negative|neutral|question|out_of_office", sentiment: "positive|negative|neutral", confidence: 0, suggestedReply: "string", meetingIntent: "boolean" },
  });
  if (!serverEnv.openaiKey && IS_LOCAL_MODE) {
    const lower = clean.toLowerCase();
    const positive = /(interested|sounds good|let's|lets|book|schedule|meeting|call|available|tuesday|thursday|next week|send.*invite)/.test(lower);
    const negative = /(not interested|no thanks|not a fit|remove me|stop|unsubscribe|not evaluating|no budget)/.test(lower);
    const ooo = /(out of office|vacation|away until|automatic reply)/.test(lower);
    const intent = ooo ? "out_of_office" : positive ? "positive" : negative ? "negative" : /\?/.test(clean) ? "question" : "neutral";
    return {
      intent,
      sentiment: intent === "positive" ? "positive" : intent === "negative" ? "negative" : "neutral",
      confidence: ooo || positive || negative ? 0.88 : 0.62,
      suggestedReply: intent === "positive"
        ? `Great to hear, ${lead?.name?.split(" ")[0] || "there"} — I'll send over a few times that work and a short agenda.`
        : intent === "negative"
          ? "Thanks for the clarity — I'll close the loop and check back at a better time."
          : `Thanks for the note, ${lead?.name?.split(" ")[0] || "there"} — quick question so I can point you in the right direction: what is the priority right now?`,
      meetingIntent: positive && /(meeting|call|schedule|book|tuesday|thursday|next week)/.test(lower),
    };
  }
  return callOpenAiJson(system, user, replySchema);
}

export async function generateReplyDraft(reply: string, lead: Lead | null, profile: Profile | null) {
  const analysis = await classifyReply(reply, lead);
  if (!serverEnv.openaiKey && IS_LOCAL_MODE) return analysis.suggestedReply;
  const vars = context(lead, profile);
  const system = "Write a concise, thoughtful sales reply. Be specific, avoid pressure, and never fabricate facts or calendar availability.";
  const user = JSON.stringify({ tone: vars.tone, lead: { name: lead?.name, company: lead?.company }, inbound: stripHtml(reply).slice(0, 4000), intent: analysis.intent, outputShape: { text: "string" } });
  const schema = z.object({ text: z.string().min(1) });
  const result = await callOpenAiJson(system, user, schema);
  return result.text;
}

export interface DottieInput {
  profile: Profile | null;
  leads: Lead[];
  campaigns: Campaign[];
  enrollments: Array<{ leadId: string; status: string; lastError: string | null }>;
  replies: Array<{ leadId: string | null; aiIntent: string | null; meetingIntent: boolean; body: string }>;
  meetings: Array<{ leadId: string | null; startAt: string }>;
}

function localDottie(input: DottieInput): Array<z.infer<typeof dottieSchema.shape.recommendations.element>> {
  const recommendations: Array<z.infer<typeof dottieSchema.shape.recommendations.element>> = [];
  const now = Date.now();
  for (const lead of input.leads) {
    const daysSince = lead.lastContactedAt ? (now - new Date(lead.lastContactedAt).getTime()) / 86400000 : 30;
    if (["new", "enriched", "contacted"].includes(lead.status) && daysSince >= 7) {
      recommendations.push({
        kind: "cold_lead",
        severity: daysSince >= 14 ? "high" : "medium",
        title: `${lead.name} is going cold`,
        detail: `No engagement for ${Math.round(daysSince)} days. Send a short follow-up or move them to nurture.`,
        action: { type: "send_followup", leadId: lead.id },
      });
    }
  }
  for (const reply of input.replies) {
    if (reply.meetingIntent && reply.leadId) {
      const lead = input.leads.find((item) => item.id === reply.leadId);
      recommendations.push({
        kind: "meeting",
        severity: "critical",
        title: `Book the meeting with ${lead?.name || "this lead"}`,
        detail: "A positive reply included meeting intent. Schedule now while interest is high.",
        action: { type: "schedule_meeting", leadId: reply.leadId },
      });
    }
  }
  for (const campaign of input.campaigns) {
    const count = input.enrollments.filter((enrollment) => enrollment.lastError).length;
    if (count > 0) {
      recommendations.push({
        kind: "campaign",
        severity: "high",
        title: `${campaign.name} has delivery errors`,
        detail: `${count} enrollment(s) failed. Reconnect Gmail or retry the affected sends.`,
        action: { type: "review_campaign", campaignId: campaign.id },
      });
    }
  }
  if (!recommendations.length) {
    recommendations.push({
      kind: "pipeline",
      severity: "low",
      title: "Pipeline looks healthy",
      detail: "No urgent gaps detected. Keep campaigns active and watch new replies as they arrive.",
      action: { type: "open_dashboard" },
    });
  }
  return recommendations.slice(0, 8);
}

export async function analyzePipeline(input: DottieInput) {
  if (!serverEnv.openaiKey && IS_LOCAL_MODE) return localDottie(input);
  const system =
    "You are Dottie, an AI sales agent. Analyze the pipeline snapshot and return the highest-leverage actions. Detect cold leads, positive replies that need meetings, stalled campaigns, delivery errors, and scoring gaps. Actions must be one of: send_followup, schedule_meeting, review_campaign, enrich_lead, open_dashboard. Include concrete leadId/campaignId from the data when relevant.";
  const user = JSON.stringify({
    icp: input.profile?.icp || {},
    leads: input.leads.map((lead) => ({ id: lead.id, name: lead.name, status: lead.status, score: lead.score, lastContactedAt: lead.lastContactedAt, email: lead.email })),
    campaigns: input.campaigns.map((campaign) => ({ id: campaign.id, name: campaign.name, status: campaign.status })),
    enrollments: input.enrollments,
    replies: input.replies.map((reply) => ({ leadId: reply.leadId, intent: reply.aiIntent, meetingIntent: reply.meetingIntent, body: stripHtml(reply.body).slice(0, 300) })),
    meetings: input.meetings,
    outputShape: { recommendations: [{ kind: "string", severity: "low|medium|high|critical", title: "string", detail: "string", action: "object" }] },
  });
  const result = await callOpenAiJson(system, user, dottieSchema);
  return result.recommendations.map((item) => ({
    ...item,
    action: { ...item.action, type: String(item.action.type || "open_dashboard") },
  }));
}

export function isAiConfigured() {
  return Boolean(serverEnv.openaiKey);
}
