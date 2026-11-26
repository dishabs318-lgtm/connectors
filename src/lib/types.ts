export type RuntimeMode = "supabase" | "local";
export type ProviderMode = "live" | "local" | "unconfigured";

export interface Icp {
  titles?: string[];
  industries?: string[];
  locations?: string[];
  employeeMin?: number;
  employeeMax?: number;
  keywords?: string;
  [key: string]: unknown;
}

export interface AuthUser {
  id: string;
  email: string | null;
  fullName?: string;
}

export interface Profile {
  id: string;
  email: string | null;
  fullName: string;
  company: string;
  role: string;
  timezone: string;
  icp: Icp;
  tone: string;
  productDescription: string;
  onboardingComplete: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface Lead {
  id: string;
  userId: string;
  name: string;
  title: string | null;
  company: string | null;
  email: string | null;
  phone: string | null;
  linkedinUrl: string | null;
  location: string | null;
  industry: string | null;
  source: string;
  provider: string;
  status: string;
  score: number | null;
  insight: string | null;
  enrichment: Record<string, unknown>;
  lastContactedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CampaignStep {
  id: string;
  campaignId: string;
  stepOrder: number;
  subject: string;
  body: string;
  delayDays: number;
  channel: string;
}

export interface Campaign {
  id: string;
  userId: string;
  name: string;
  description: string;
  goal: string;
  status: "draft" | "active" | "paused" | "completed";
  settings: Record<string, unknown>;
  steps: CampaignStep[];
  enrolledCount: number;
  activeCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface Enrollment {
  id: string;
  campaignId: string;
  leadId: string;
  status: string;
  currentStep: number;
  nextSendAt: string;
  gmailThreadId: string | null;
  lastError: string | null;
  createdAt: string;
  updatedAt: string;
  lead?: Lead;
  campaign?: Campaign;
}

export interface EmailLog {
  id: string;
  userId: string;
  leadId: string | null;
  campaignId: string | null;
  enrollmentId: string | null;
  direction: "outbound" | "inbound";
  fromEmail: string | null;
  toEmail: string | null;
  subject: string | null;
  body: string | null;
  gmailMessageId: string | null;
  gmailThreadId: string | null;
  provider: string;
  status: string;
  error: string | null;
  sentAt: string;
}

export interface Reply {
  id: string;
  userId: string;
  leadId: string | null;
  emailId: string | null;
  gmailMessageId: string | null;
  gmailThreadId: string | null;
  fromEmail: string | null;
  subject: string | null;
  body: string;
  receivedAt: string;
  aiIntent: string | null;
  sentiment: string | null;
  confidence: number | null;
  suggestedReply: string | null;
  meetingIntent: boolean;
  processed: boolean;
  lead?: Lead | null;
}

export interface Task {
  id: string;
  userId: string;
  leadId: string | null;
  title: string;
  description: string;
  dueAt: string | null;
  status: string;
  source: string;
  metadata: Record<string, unknown>;
  createdAt: string;
}

export interface Notification {
  id: string;
  userId: string;
  title: string;
  body: string;
  type: string;
  href: string | null;
  read: boolean;
  createdAt: string;
}

export interface Meeting {
  id: string;
  userId: string;
  leadId: string | null;
  title: string;
  startAt: string;
  endAt: string;
  attendeeEmail: string;
  googleEventId: string | null;
  meetLink: string | null;
  status: string;
  source: string;
  createdAt: string;
  lead?: Lead | null;
}

export interface IntegrationRecord {
  id: string;
  userId: string;
  provider: string;
  email: string | null;
  accessTokenEnc: string | null;
  refreshTokenEnc: string | null;
  scopes: string | null;
  expiresAt: string | null;
  status: string;
  lastError: string | null;
  updatedAt: string;
}

export interface IntegrationStatus {
  provider: "google" | "apollo" | "openai";
  connected: boolean;
  email?: string | null;
  scopes?: string[];
  expiresAt?: string | null;
  lastError?: string | null;
  configured: boolean;
  mode: ProviderMode;
}

export interface Recommendation {
  id: string;
  userId: string;
  leadId: string | null;
  campaignId: string | null;
  kind: string;
  severity: "low" | "medium" | "high" | "critical";
  title: string;
  detail: string;
  action: Record<string, unknown>;
  status: "pending" | "dismissed" | "applied";
  createdAt: string;
  lead?: Lead | null;
  campaign?: Campaign | null;
}

export interface StoredFile {
  id: string;
  userId: string;
  leadId: string | null;
  name: string;
  path: string;
  mimeType: string | null;
  size: number;
  createdAt: string;
}

export interface Activity {
  id: string;
  userId: string;
  leadId: string | null;
  campaignId: string | null;
  type: string;
  summary: string;
  metadata: Record<string, unknown>;
  createdAt: string;
}

export interface Report {
  id: string;
  userId: string;
  name: string;
  type: string;
  filters: Record<string, unknown>;
  content: Record<string, unknown>;
  createdAt: string;
}

export interface Analytics {
  totals: {
    leads: number;
    activeCampaigns: number;
    emailsSent: number;
    replies: number;
    meetings: number;
    replyRate: number;
    positiveReplyRate: number;
    avgLeadScore: number;
  };
  trend: Array<{ date: string; emails: number; replies: number; meetings: number }>;
  funnel: Array<{ stage: string; count: number }>;
  campaigns: Array<{ id: string; name: string; sent: number; replies: number; enrolled: number; status: string }>;
  sources: Array<{ name: string; count: number }>;
  recentActivity: Activity[];
}

export interface LeadFilters {
  search?: string;
  status?: string;
  source?: string;
  minScore?: number;
  limit?: number;
}

export type FilterOp = "eq" | "neq" | "in" | "lte" | "gte" | "isNull" | "notNull";
export interface QueryFilter {
  col: string;
  op: FilterOp;
  value?: unknown;
}
