import { z } from "zod";

export const profileSchema = z.object({
  fullName: z.string().min(1).max(120),
  company: z.string().max(120).default(""),
  role: z.string().max(120).default(""),
  timezone: z.string().min(1).default("UTC"),
  tone: z.enum(["professional", "consultative", "direct", "friendly", "executive"]),
  productDescription: z.string().min(10, "Describe your product in at least 10 characters.").max(2000),
  icp: z.object({
    titles: z.array(z.string()).default([]),
    industries: z.array(z.string()).default([]),
    locations: z.array(z.string()).default([]),
    employeeMin: z.number().int().min(0).optional(),
    employeeMax: z.number().int().min(0).optional(),
    keywords: z.string().max(500).optional(),
  }),
  onboardingComplete: z.boolean().optional(),
});

export const leadSearchSchema = z.object({
  titles: z.array(z.string()).default([]),
  locations: z.array(z.string()).default([]),
  industries: z.array(z.string()).default([]),
  keywords: z.string().optional(),
  employeeMin: z.number().int().optional(),
  employeeMax: z.number().int().optional(),
  limit: z.number().int().min(1).max(100).default(10),
  autoScore: z.boolean().default(true),
});

export const leadCreateSchema = z.object({
  name: z.string().min(1).max(160),
  title: z.string().max(160).optional().nullable(),
  company: z.string().max(160).optional().nullable(),
  email: z.union([z.string().email(), z.literal("")]).optional().nullable(),
  phone: z.string().max(60).optional().nullable(),
  linkedinUrl: z.string().max(300).optional().nullable(),
  location: z.string().max(160).optional().nullable(),
  industry: z.string().max(160).optional().nullable(),
  status: z.string().optional(),
  score: z.number().int().min(0).max(100).optional().nullable(),
});

export const campaignStepSchema = z.object({
  id: z.string().optional(),
  stepOrder: z.number().int().min(0).optional(),
  subject: z.string().min(1).max(200),
  body: z.string().min(1).max(8000),
  delayDays: z.number().int().min(0).max(60).default(0),
  channel: z.string().default("email"),
});

export const campaignSchema = z.object({
  name: z.string().min(1).max(160),
  description: z.string().max(1000).default(""),
  goal: z.string().max(500).default(""),
  status: z.enum(["draft", "active", "paused"]).default("draft"),
  settings: z.record(z.string(), z.unknown()).default({}),
  steps: z.array(campaignStepSchema).min(1, "Add at least one email step.").max(8),
});

export const generateCampaignSchema = z.object({
  leadId: z.string().optional(),
  goal: z.string().max(500).optional(),
  count: z.number().int().min(1).max(8).default(3),
  tone: z.string().optional(),
});

export const meetingSchema = z.object({
  leadId: z.string().optional().nullable(),
  title: z.string().min(1).max(200),
  startAt: z.string().datetime(),
  endAt: z.string().datetime(),
  attendeeEmail: z.string().email(),
  autoSlot: z.boolean().default(false),
});

export const replyActionSchema = z.object({
  action: z.enum(["send", "schedule", "dismiss", "mark_processed"]),
  body: z.string().max(8000).optional(),
  leadId: z.string().optional(),
});

export const recommendationActionSchema = z.object({
  action: z.enum(["apply", "dismiss"]),
});
