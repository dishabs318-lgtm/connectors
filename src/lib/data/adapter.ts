import { ensureLocalSeed } from "../local/seed";
import { localDriver, type DataDriver } from "./driver";
import type {
  Activity,
  Analytics,
  Campaign,
  CampaignStep,
  EmailLog,
  Enrollment,
  IntegrationRecord,
  Lead,
  LeadFilters,
  Meeting,
  Notification,
  Profile,
  Recommendation,
  Report,
  Reply,
  StoredFile,
  Task,
} from "../types";
import { uid, parseJson } from "../utils";

const eq = (col: string, value: unknown) => ({ col, op: "eq" as const, value });
const now = () => new Date().toISOString();

export interface Adapter {
  userId: string | null;
  getProfile(): Promise<Profile | null>;
  upsertProfile(patch: Partial<Profile>): Promise<Profile>;
  listLeads(filters?: LeadFilters): Promise<Lead[]>;
  getLead(id: string): Promise<Lead | null>;
  createLead(input: Partial<Lead>): Promise<Lead>;
  createLeads(inputs: Array<Partial<Lead>>): Promise<Lead[]>;
  updateLead(id: string, patch: Partial<Lead>): Promise<Lead | null>;
  deleteLeads(ids: string[]): Promise<number>;
  listCampaigns(): Promise<Campaign[]>;
  getCampaign(id: string): Promise<Campaign | null>;
  createCampaign(input: Omit<Partial<Campaign>, "steps"> & { steps?: Array<Partial<CampaignStep>> }): Promise<Campaign>;
  updateCampaign(id: string, patch: Omit<Partial<Campaign>, "steps"> & { steps?: Array<Partial<CampaignStep>> }): Promise<Campaign | null>;
  deleteCampaign(id: string): Promise<number>;
  setCampaignStatus(id: string, status: Campaign["status"]): Promise<Campaign | null>;
  enrollLeads(campaignId: string, leadIds: string[]): Promise<number>;
  listEnrollments(campaignId?: string): Promise<Enrollment[]>;
  getEnrollment(id: string): Promise<Enrollment | null>;
  updateEnrollment(id: string, patch: Partial<Enrollment>): Promise<Enrollment | null>;
  listEmails(options?: { leadId?: string; campaignId?: string; limit?: number }): Promise<EmailLog[]>;
  logEmail(input: Partial<EmailLog>): Promise<EmailLog>;
  updateEmail(id: string, patch: Partial<EmailLog>): Promise<EmailLog | null>;
  listReplies(): Promise<Reply[]>;
  getReply(id: string): Promise<Reply | null>;
  createReply(input: Partial<Reply>): Promise<Reply>;
  updateReply(id: string, patch: Partial<Reply>): Promise<Reply | null>;
  listTasks(): Promise<Task[]>;
  createTask(input: Partial<Task>): Promise<Task>;
  updateTask(id: string, patch: Partial<Task>): Promise<Task | null>;
  listRecommendations(): Promise<Recommendation[]>;
  createRecommendation(input: Partial<Recommendation>): Promise<Recommendation>;
  updateRecommendation(id: string, patch: Partial<Recommendation>): Promise<Recommendation | null>;
  listMeetings(): Promise<Meeting[]>;
  createMeeting(input: Partial<Meeting>): Promise<Meeting>;
  updateMeeting(id: string, patch: Partial<Meeting>): Promise<Meeting | null>;
  listNotifications(): Promise<Notification[]>;
  createNotification(input: Partial<Notification>): Promise<Notification>;
  updateNotification(id: string, patch: Partial<Notification>): Promise<Notification | null>;
  listActivities(limit?: number): Promise<Activity[]>;
  createActivity(input: Partial<Activity>): Promise<Activity>;
  listReports(): Promise<Report[]>;
  createReport(input: Partial<Report>): Promise<Report>;
  getReport(id: string): Promise<Report | null>;
  getAnalytics(): Promise<Analytics>;
  listIntegrations(userId?: string): Promise<IntegrationRecord[]>;
  getIntegration(userId: string, provider: string): Promise<IntegrationRecord | null>;
  upsertIntegration(userId: string, provider: string, patch: Partial<IntegrationRecord>): Promise<IntegrationRecord>;
  deleteIntegration(userId: string, provider: string): Promise<number>;
  listFiles(leadId?: string): Promise<StoredFile[]>;
  addFile(input: Partial<StoredFile>): Promise<StoredFile>;
  deleteFile(id: string): Promise<number>;
  getDueEnrollments(userId?: string, at?: string | number): Promise<Enrollment[]>;
  listUsersWithIntegration(provider: string): Promise<string[]>;
  findLeadByEmail(userId: string, email: string): Promise<Lead | null>;
  findEnrollmentByThread(userId: string, threadId: string): Promise<Enrollment | null>;
  listRepliesForProcessing(userId: string): Promise<Reply[]>;
}

export function createAdapter(userId: string | null, driver: DataDriver = localDriver, isLocal = false): Adapter {
  if (isLocal) ensureLocalSeed();
  const own = userId ? [eq("userId", userId)] : [];
  const scope = (extra: Record<string, unknown> = {}) => ({ ...extra, ...(userId ? { userId } : {}) });
  const filters = (extra: Array<{ col: string; op: "eq" | "in" | "lte" | "gte" | "neq" | "isNull" | "notNull"; value?: unknown }> = []) => [...extra, ...own];

  async function hydrateCampaigns(rows: Campaign[]): Promise<Campaign[]> {
    if (!rows.length) return [];
    const steps = await driver.select<CampaignStep>("campaign_steps", {
      filters: filters([{ col: "campaignId", op: "in", value: rows.map((r) => r.id) }]),
      orderBy: [{ col: "stepOrder" }],
    });
    const enrollments = await driver.select<Enrollment>("campaign_enrollments", {
      filters: filters([{ col: "campaignId", op: "in", value: rows.map((r) => r.id) }]),
    });
    return rows.map((campaign) => ({
      ...campaign,
      steps: steps.filter((s) => s.campaignId === campaign.id),
      enrolledCount: enrollments.filter((e) => e.campaignId === campaign.id).length,
      activeCount: enrollments.filter((e) => e.campaignId === campaign.id && e.status === "active").length,
    }));
  }

  function hydrateLeads(rows: Lead[]): Lead[] {
    return rows.map((row) => ({ ...row, enrichment: parseJson(row.enrichment, {}) as Record<string, unknown> }));
  }

  return {
    userId,

    async getProfile() {
      if (!userId) return null;
      return (await driver.select<Profile>("profiles", { filters: [eq("id", userId)], limit: 1 }))[0] || null;
    },

    async upsertProfile(patch) {
      if (!userId) throw new Error("UNAUTHORIZED");
      const existing = await this.getProfile();
      const record = {
        ...(existing || {}),
        ...patch,
        id: userId,
        email: patch.email ?? existing?.email ?? null,
        createdAt: existing?.createdAt ?? now(),
        updatedAt: now(),
      };
      const [row] = existing
        ? await driver.update<Profile>("profiles", [eq("id", userId)], record)
        : await driver.insert<Profile>("profiles", [record]);
      return row;
    },

    async listLeads(filtersInput = {}) {
      const query: Array<{ col: string; op: "eq" | "in" | "lte" | "gte" | "neq" | "isNull" | "notNull"; value?: unknown }> = [];
      if (filtersInput.status) query.push(eq("status", filtersInput.status));
      if (filtersInput.source) query.push(eq("source", filtersInput.source));
      if (filtersInput.minScore) query.push({ col: "score", op: "gte", value: filtersInput.minScore });
      const rows = await driver.select<Lead>("leads", {
        filters: filters(query),
        orderBy: [{ col: "createdAt", ascending: false }],
        limit: filtersInput.limit || 500,
      });
      let result = hydrateLeads(rows);
      if (filtersInput.search) {
        const needle = filtersInput.search.toLowerCase();
        result = result.filter((lead) =>
          [lead.name, lead.company, lead.title, lead.email, lead.industry, lead.location]
            .some((value) => String(value || "").toLowerCase().includes(needle)),
        );
      }
      return result;
    },

    async getLead(id) {
      if (!userId) return null;
      const [row] = await driver.select<Lead>("leads", { filters: filters([eq("id", id)]), limit: 1 });
      return row ? hydrateLeads([row])[0] : null;
    },

    async createLead(input) {
      if (!userId) throw new Error("UNAUTHORIZED");
      const timestamp = now();
      const [row] = await driver.insert<Lead>("leads", [
        {
          ...scope({
            name: "Unnamed lead",
            title: null,
            company: null,
            email: null,
            phone: null,
            linkedinUrl: null,
            location: null,
            industry: null,
            source: "manual",
            provider: "manual",
            status: "new",
            score: null,
            insight: null,
            enrichment: {},
            lastContactedAt: null,
          }),
          ...input,
          userId,
          createdAt: timestamp,
          updatedAt: timestamp,
        },
      ]);
      return hydrateLeads([row])[0];
    },

    async createLeads(inputs) {
      if (!userId) throw new Error("UNAUTHORIZED");
      if (!inputs.length) return [];
      const timestamp = now();
      const rows = await driver.insert<Lead>(
        "leads",
        inputs.map((input) => ({
          name: "Unnamed lead",
          title: null,
          company: null,
          email: null,
          phone: null,
          linkedinUrl: null,
          location: null,
          industry: null,
          source: "manual",
          provider: "manual",
          status: "new",
          score: null,
          insight: null,
          enrichment: {},
          lastContactedAt: null,
          ...input,
          userId,
          createdAt: timestamp,
          updatedAt: timestamp,
        })),
      );
      return hydrateLeads(rows);
    },

    async updateLead(id, patch) {
      const [row] = await driver.update<Lead>("leads", filters([eq("id", id)]), { ...patch, updatedAt: now() });
      return row ? hydrateLeads([row])[0] : null;
    },

    async deleteLeads(ids) {
      if (!ids.length) return 0;
      return driver.delete("leads", filters([{ col: "id", op: "in", value: ids }]));
    },

    async listCampaigns() {
      return hydrateCampaigns(await driver.select<Campaign>("campaigns", {
        filters: own,
        orderBy: [{ col: "createdAt", ascending: false }],
      }));
    },

    async getCampaign(id) {
      const [row] = await driver.select<Campaign>("campaigns", { filters: filters([eq("id", id)]), limit: 1 });
      return row ? (await hydrateCampaigns([row]))[0] : null;
    },

    async createCampaign(input) {
      if (!userId) throw new Error("UNAUTHORIZED");
      const timestamp = now();
      const id = input.id || uid();
      const { steps: _steps, ...campaignInput } = input;
      const [campaign] = await driver.insert<Campaign>("campaigns", [
        {
          name: "Untitled campaign",
          description: "",
          goal: "",
          status: "draft",
          settings: {},
          ...campaignInput,
          id,
          userId,
          createdAt: timestamp,
          updatedAt: timestamp,
        },
      ]);
      if (input.steps?.length) {
        await driver.insert("campaign_steps", input.steps.map((step, index) => ({
          id: uid(),
          campaignId: id,
          userId,
          stepOrder: step.stepOrder ?? index,
          subject: step.subject || "",
          body: step.body || "",
          delayDays: step.delayDays ?? index * 3,
          channel: step.channel || "email",
          createdAt: timestamp,
        })));
      }
      return (await this.getCampaign(id))!;
    },

    async updateCampaign(id, patch) {
      const { steps, ...campaignPatch } = patch;
      const rows = await driver.update<Campaign>("campaigns", filters([eq("id", id)]), { ...campaignPatch, updatedAt: now() });
      if (!rows.length) return null;
      if (steps) {
        await driver.delete("campaign_steps", filters([eq("campaignId", id)]));
        if (steps.length) {
          await driver.insert("campaign_steps", steps.map((step, index) => ({
            id: step.id || uid(),
            campaignId: id,
            userId,
            stepOrder: step.stepOrder ?? index,
            subject: step.subject || "",
            body: step.body || "",
            delayDays: step.delayDays ?? index * 3,
            channel: step.channel || "email",
            createdAt: now(),
          })));
        }
      }
      return (await this.getCampaign(id))!;
    },

    async deleteCampaign(id) {
      await driver.delete("campaign_enrollments", filters([eq("campaignId", id)]));
      await driver.delete("campaign_steps", filters([eq("campaignId", id)]));
      return driver.delete("campaigns", filters([eq("id", id)]));
    },

    async setCampaignStatus(id, status) {
      return this.updateCampaign(id, { status });
    },

    async enrollLeads(campaignId, leadIds) {
      if (!userId || !leadIds.length) return 0;
      const existing = await driver.select<Enrollment>("campaign_enrollments", {
        filters: filters([{ col: "campaignId", op: "eq", value: campaignId }, { col: "leadId", op: "in", value: leadIds }]),
      });
      const duplicateIds = new Set(existing.map((item) => item.leadId));
      const toInsert = leadIds.filter((leadId) => !duplicateIds.has(leadId));
      if (!toInsert.length) return 0;
      const rows = await driver.insert<Enrollment>("campaign_enrollments", toInsert.map((leadId) => ({
        id: uid(),
        campaignId,
        leadId,
        status: "active",
        currentStep: 0,
        nextSendAt: now(),
        gmailThreadId: null,
        lastError: null,
        createdAt: now(),
        updatedAt: now(),
        ...scope(),
      })));
      return rows.length;
    },

    async listEnrollments(campaignId) {
      const rows = await driver.select<Enrollment>("campaign_enrollments", {
        filters: filters(campaignId ? [eq("campaignId", campaignId)] : []),
        orderBy: [{ col: "createdAt", ascending: false }],
        limit: 1000,
      });
      if (!rows.length) return rows;
      const [leads, campaigns] = await Promise.all([
        driver.select<Lead>("leads", { filters: filters([{ col: "id", op: "in", value: rows.map((r) => r.leadId) }]) }),
        driver.select<Campaign>("campaigns", { filters: filters([{ col: "id", op: "in", value: rows.map((r) => r.campaignId) }]) }),
      ]);
      return rows.map((row) => ({
        ...row,
        lead: leads.find((lead) => lead.id === row.leadId),
        campaign: campaigns.find((campaign) => campaign.id === row.campaignId),
      }));
    },

    async getEnrollment(id) {
      const [row] = await driver.select<Enrollment>("campaign_enrollments", { filters: filters([eq("id", id)]), limit: 1 });
      return row || null;
    },

    async updateEnrollment(id, patch) {
      const [row] = await driver.update<Enrollment>("campaign_enrollments", filters([eq("id", id)]), { ...patch, updatedAt: now() });
      return row || null;
    },

    async listEmails(options = {}) {
      const extra = [];
      if (options.leadId) extra.push(eq("leadId", options.leadId));
      if (options.campaignId) extra.push(eq("campaignId", options.campaignId));
      return driver.select<EmailLog>("emails", {
        filters: filters(extra),
        orderBy: [{ col: "sentAt", ascending: false }],
        limit: options.limit || 200,
      });
    },

    async logEmail(input) {
      if (!userId) throw new Error("UNAUTHORIZED");
      const [row] = await driver.insert<EmailLog>("emails", [{
        leadId: null,
        campaignId: null,
        enrollmentId: null,
        direction: "outbound",
        fromEmail: null,
        toEmail: null,
        subject: null,
        body: null,
        gmailMessageId: null,
        gmailThreadId: null,
        provider: "gmail",
        status: "sent",
        error: null,
        sentAt: now(),
        createdAt: now(),
        ...input,
        userId,
      }]);
      return row;
    },

    async updateEmail(id, patch) {
      const [row] = await driver.update<EmailLog>("emails", filters([eq("id", id)]), patch);
      return row || null;
    },

    async listReplies() {
      const rows = await driver.select<Reply>("inbound_replies", {
        filters: own,
        orderBy: [{ col: "receivedAt", ascending: false }],
        limit: 300,
      });
      if (!rows.length) return rows;
      const leads = await driver.select<Lead>("leads", { filters: filters([{ col: "id", op: "in", value: rows.map((r) => r.leadId).filter(Boolean) }]) });
      return rows.map((row) => ({ ...row, lead: leads.find((lead) => lead.id === row.leadId) || null }));
    },

    async getReply(id) {
      const [row] = await driver.select<Reply>("inbound_replies", { filters: filters([eq("id", id)]), limit: 1 });
      return row || null;
    },

    async createReply(input) {
      if (!userId) throw new Error("UNAUTHORIZED");
      const [row] = await driver.insert<Reply>("inbound_replies", [{
        leadId: null,
        emailId: null,
        gmailMessageId: null,
        gmailThreadId: null,
        fromEmail: null,
        subject: null,
        body: "",
        receivedAt: now(),
        aiIntent: null,
        sentiment: null,
        confidence: null,
        suggestedReply: null,
        meetingIntent: false,
        processed: false,
        createdAt: now(),
        ...input,
        userId,
      }]);
      return row;
    },

    async updateReply(id, patch) {
      const [row] = await driver.update<Reply>("inbound_replies", filters([eq("id", id)]), patch);
      return row || null;
    },

    async listTasks() {
      return driver.select<Task>("tasks", { filters: own, orderBy: [{ col: "dueAt" }], limit: 300 });
    },

    async createTask(input) {
      if (!userId) throw new Error("UNAUTHORIZED");
      const [row] = await driver.insert<Task>("tasks", [{
        leadId: null,
        title: "New task",
        description: "",
        dueAt: null,
        status: "pending",
        source: "manual",
        metadata: {},
        createdAt: now(),
        ...input,
        userId,
      }]);
      return row;
    },

    async updateTask(id, patch) {
      const [row] = await driver.update<Task>("tasks", filters([eq("id", id)]), patch);
      return row || null;
    },

    async listRecommendations() {
      const rows = await driver.select<Recommendation>("ai_recommendations", {
        filters: filters([{ col: "status", op: "neq", value: "dismissed" }]),
        orderBy: [{ col: "createdAt", ascending: false }],
        limit: 200,
      });
      if (!rows.length) return rows;
      const [leads, campaigns] = await Promise.all([
        driver.select<Lead>("leads", { filters: filters([{ col: "id", op: "in", value: rows.map((r) => r.leadId).filter(Boolean) }]) }),
        driver.select<Campaign>("campaigns", { filters: filters([{ col: "id", op: "in", value: rows.map((r) => r.campaignId).filter(Boolean) }]) }),
      ]);
      return rows.map((row) => ({
        ...row,
        lead: leads.find((lead) => lead.id === row.leadId) || null,
        campaign: campaigns.find((campaign) => campaign.id === row.campaignId) || null,
      }));
    },

    async createRecommendation(input) {
      if (!userId) throw new Error("UNAUTHORIZED");
      const [row] = await driver.insert<Recommendation>("ai_recommendations", [{
        leadId: null,
        campaignId: null,
        kind: "insight",
        severity: "medium",
        title: "New recommendation",
        detail: "",
        action: {},
        status: "pending",
        createdAt: now(),
        ...input,
        userId,
      }]);
      return row;
    },

    async updateRecommendation(id, patch) {
      const [row] = await driver.update<Recommendation>("ai_recommendations", filters([eq("id", id)]), patch);
      return row || null;
    },

    async listMeetings() {
      const rows = await driver.select<Meeting>("meetings", {
        filters: own,
        orderBy: [{ col: "startAt", ascending: false }],
        limit: 300,
      });
      if (!rows.length) return rows;
      const leads = await driver.select<Lead>("leads", { filters: filters([{ col: "id", op: "in", value: rows.map((r) => r.leadId).filter(Boolean) }]) });
      return rows.map((row) => ({ ...row, lead: leads.find((lead) => lead.id === row.leadId) || null }));
    },

    async createMeeting(input) {
      if (!userId) throw new Error("UNAUTHORIZED");
      const [row] = await driver.insert<Meeting>("meetings", [{
        leadId: null,
        title: "Meeting",
        startAt: now(),
        endAt: new Date(Date.now() + 30 * 60000).toISOString(),
        attendeeEmail: "",
        googleEventId: null,
        meetLink: null,
        status: "scheduled",
        source: "manual",
        createdAt: now(),
        ...input,
        userId,
      }]);
      return row;
    },

    async updateMeeting(id, patch) {
      const [row] = await driver.update<Meeting>("meetings", filters([eq("id", id)]), patch);
      return row || null;
    },

    async listNotifications() {
      return driver.select<Notification>("notifications", {
        filters: own,
        orderBy: [{ col: "createdAt", ascending: false }],
        limit: 200,
      });
    },

    async createNotification(input) {
      if (!userId) throw new Error("UNAUTHORIZED");
      const [row] = await driver.insert<Notification>("notifications", [{
        title: "Notification",
        body: "",
        type: "info",
        href: null,
        read: false,
        createdAt: now(),
        ...input,
        userId,
      }]);
      return row;
    },

    async updateNotification(id, patch) {
      const [row] = await driver.update<Notification>("notifications", filters([eq("id", id)]), patch);
      return row || null;
    },

    async listActivities(limit = 100) {
      return driver.select<Activity>("activities", {
        filters: own,
        orderBy: [{ col: "createdAt", ascending: false }],
        limit,
      });
    },

    async createActivity(input) {
      if (!userId) throw new Error("UNAUTHORIZED");
      const [row] = await driver.insert<Activity>("activities", [{
        leadId: null,
        campaignId: null,
        type: "activity",
        summary: "Activity recorded",
        metadata: {},
        createdAt: now(),
        ...input,
        userId,
      }]);
      return row;
    },

    async listReports() {
      return driver.select<Report>("reports", { filters: own, orderBy: [{ col: "createdAt", ascending: false }], limit: 200 });
    },

    async createReport(input) {
      if (!userId) throw new Error("UNAUTHORIZED");
      const [row] = await driver.insert<Report>("reports", [{
        name: "Report",
        type: "custom",
        filters: {},
        content: {},
        createdAt: now(),
        ...input,
        userId,
      }]);
      return row;
    },

    async getReport(id) {
      const [row] = await driver.select<Report>("reports", { filters: filters([eq("id", id)]), limit: 1 });
      return row || null;
    },

    async getAnalytics() {
      const [leads, campaigns, enrollments, emails, replies, meetings, activities] = await Promise.all([
        driver.select<Lead>("leads", { filters: own, limit: 10000 }),
        driver.select<Campaign>("campaigns", { filters: own, limit: 10000 }),
        driver.select<Enrollment>("campaign_enrollments", { filters: own, limit: 10000 }),
        driver.select<EmailLog>("emails", { filters: filters([eq("direction", "outbound")]), limit: 10000 }),
        driver.select<Reply>("inbound_replies", { filters: own, limit: 10000 }),
        driver.select<Meeting>("meetings", { filters: own, limit: 10000 }),
        driver.select<Activity>("activities", { filters: own, limit: 10 }),
      ]);
      const days = Array.from({ length: 14 }, (_, index) => {
        const date = new Date();
        date.setUTCDate(date.getUTCDate() - (13 - index));
        return date.toISOString().slice(0, 10);
      });
      const trend = days.map((date) => ({
        date,
        emails: emails.filter((email) => String(email.sentAt).slice(0, 10) === date).length,
        replies: replies.filter((reply) => String(reply.receivedAt).slice(0, 10) === date).length,
        meetings: meetings.filter((meeting) => String(meeting.startAt).slice(0, 10) === date).length,
      }));
      const stageCounts = new Map<string, number>();
      for (const lead of leads) stageCounts.set(lead.status, (stageCounts.get(lead.status) || 0) + 1);
      const sourceCounts = new Map<string, number>();
      for (const lead of leads) sourceCounts.set(lead.source, (sourceCounts.get(lead.source) || 0) + 1);
      const scored = leads.filter((lead) => typeof lead.score === "number");
      const positive = replies.filter((reply) => reply.aiIntent === "positive").length;
      return {
        totals: {
          leads: leads.length,
          activeCampaigns: campaigns.filter((campaign) => campaign.status === "active").length,
          emailsSent: emails.length,
          replies: replies.length,
          meetings: meetings.length,
          replyRate: emails.length ? Math.round((replies.length / emails.length) * 1000) / 10 : 0,
          positiveReplyRate: replies.length ? Math.round((positive / replies.length) * 1000) / 10 : 0,
          avgLeadScore: scored.length ? Math.round(scored.reduce((sum, lead) => sum + (lead.score || 0), 0) / scored.length) : 0,
        },
        trend,
        funnel: ["new", "enriched", "contacted", "replied", "meeting", "qualified"].map((stage) => ({ stage, count: stageCounts.get(stage) || 0 })),
        campaigns: campaigns.map((campaign) => ({
          id: campaign.id,
          name: campaign.name,
          status: campaign.status,
          enrolled: enrollments.filter((enrollment) => enrollment.campaignId === campaign.id).length,
          sent: emails.filter((email) => email.campaignId === campaign.id).length,
          replies: replies.filter((reply) => {
            const lead = leads.find((item) => item.id === reply.leadId);
            return enrollments.some((enrollment) => enrollment.campaignId === campaign.id && enrollment.leadId === lead?.id);
          }).length,
        })),
        sources: [...sourceCounts.entries()].map(([name, count]) => ({ name, count })),
        recentActivity: activities,
      };
    },

    async listIntegrations(targetUserId) {
      if (!targetUserId && !userId) return [];
      return driver.select<IntegrationRecord>("integrations", {
        filters: [{ col: "userId", op: "eq", value: targetUserId || userId }],
        limit: 20,
      });
    },

    async getIntegration(targetUserId, provider) {
      const [row] = await driver.select<IntegrationRecord>("integrations", {
        filters: [{ col: "userId", op: "eq", value: targetUserId }, eq("provider", provider)],
        limit: 1,
      });
      return row || null;
    },

    async upsertIntegration(targetUserId, provider, patch) {
      const existing = await this.getIntegration(targetUserId, provider);
      const timestamp = now();
      if (existing) {
        const [row] = await driver.update<IntegrationRecord>("integrations", [
          { col: "userId", op: "eq", value: targetUserId },
          eq("provider", provider),
        ], { ...patch, updatedAt: timestamp });
        return row;
      }
      const [row] = await driver.insert<IntegrationRecord>("integrations", [{
        userId: targetUserId,
        provider,
        email: null,
        accessTokenEnc: null,
        refreshTokenEnc: null,
        scopes: null,
        expiresAt: null,
        status: "disconnected",
        lastError: null,
        updatedAt: timestamp,
        ...patch,
      }]);
      return row;
    },

    async deleteIntegration(targetUserId, provider) {
      return driver.delete("integrations", [
        { col: "userId", op: "eq", value: targetUserId },
        eq("provider", provider),
      ]);
    },

    async listFiles(leadId) {
      return driver.select<StoredFile>("files", {
        filters: filters(leadId ? [eq("leadId", leadId)] : []),
        orderBy: [{ col: "createdAt", ascending: false }],
        limit: 100,
      });
    },

    async addFile(input) {
      if (!userId) throw new Error("UNAUTHORIZED");
      const [row] = await driver.insert<StoredFile>("files", [{
        leadId: null,
        name: "file",
        path: "",
        mimeType: null,
        size: 0,
        createdAt: now(),
        ...input,
        userId,
      }]);
      return row;
    },

    async deleteFile(id) {
      return driver.delete("files", filters([eq("id", id)]));
    },

    async getDueEnrollments(targetUserId, at) {
      const value = typeof at === "number" ? at : at ? new Date(at).getTime() : Date.now();
      const dueValue = isLocal ? value : new Date(value).toISOString();
      const campaignRows = await driver.select<Campaign>("campaigns", { filters: targetUserId ? [{ col: "userId", op: "eq", value: targetUserId }] : [], limit: 10000 });
      const activeIds = campaignRows.filter((campaign) => campaign.status === "active").map((campaign) => campaign.id);
      if (!activeIds.length) return [];
      return driver.select<Enrollment>("campaign_enrollments", {
        filters: [
          { col: "status", op: "eq", value: "active" },
          { col: "campaignId", op: "in", value: activeIds },
          { col: "nextSendAt", op: "lte", value: dueValue },
          ...(targetUserId ? [{ col: "userId", op: "eq" as const, value: targetUserId }] : []),
        ],
        orderBy: [{ col: "nextSendAt" }],
        limit: 200,
      });
    },

    async listUsersWithIntegration(provider) {
      const rows = await driver.select<IntegrationRecord>("integrations", {
        filters: [{ col: "provider", op: "eq", value: provider }, { col: "status", op: "eq", value: "connected" }],
        limit: 10000,
      });
      return [...new Set(rows.map((row) => row.userId))];
    },

    async findLeadByEmail(targetUserId, email) {
      const [row] = await driver.select<Lead>("leads", {
        filters: [{ col: "userId", op: "eq", value: targetUserId }, { col: "email", op: "eq", value: email }],
        limit: 1,
      });
      return row || null;
    },

    async findEnrollmentByThread(targetUserId, threadId) {
      const [row] = await driver.select<Enrollment>("campaign_enrollments", {
        filters: [{ col: "userId", op: "eq", value: targetUserId }, { col: "gmailThreadId", op: "eq", value: threadId }],
        limit: 1,
      });
      return row || null;
    },

    async listRepliesForProcessing(targetUserId) {
      return driver.select<Reply>("inbound_replies", {
        filters: [{ col: "userId", op: "eq", value: targetUserId }, { col: "processed", op: "eq", value: false }],
        orderBy: [{ col: "receivedAt" }],
        limit: 100,
      });
    },
  };
}
