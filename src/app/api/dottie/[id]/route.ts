import { apiRoute, ok } from "@/lib/api";
import { recommendationActionSchema } from "@/lib/validations";
import { readJson } from "@/lib/api";
import { sendFollowUp, scheduleMeetingForLead } from "@/lib/automation/engine";
import { enrichApolloPerson } from "@/lib/providers/apollo";
import { scoreLead } from "@/lib/providers/openai";

export const POST = apiRoute(
  async ({ req, adapter, params, user }) => {
    if (!user) throw new Error("UNAUTHORIZED");
    const { action } = await readJson(req, recommendationActionSchema);
    const recommendation = await adapter.listRecommendations().then((items) => items.find((item) => item.id === params.id));
    if (!recommendation) throw new Error("Recommendation not found.");
    if (action === "dismiss") {
      const updated = await adapter.updateRecommendation(recommendation.id, { status: "dismissed" });
      return ok({ recommendation: updated });
    }
    const type = String(recommendation.action.type || "");
    let result: Record<string, unknown> = {};
    if (type === "send_followup" && recommendation.leadId) {
      result = await sendFollowUp(user.id, recommendation.leadId);
    } else if (type === "schedule_meeting" && recommendation.leadId) {
      result = { meeting: await scheduleMeetingForLead(user.id, recommendation.leadId) };
    } else if (type === "enrich_lead" && recommendation.leadId) {
      const lead = await adapter.getLead(recommendation.leadId);
      if (!lead) throw new Error("Lead not found.");
      const enriched = await enrichApolloPerson({
        name: lead.name, title: lead.title, company: lead.company, email: lead.email,
        phone: lead.phone, location: lead.location, industry: lead.industry,
        linkedinUrl: lead.linkedinUrl, enrichment: lead.enrichment,
      });
      const profile = await adapter.getProfile();
      const scored = await scoreLead({ ...lead, ...enriched }, profile).catch(() => null);
      await adapter.updateLead(lead.id, {
        email: enriched.email, phone: enriched.phone, status: "enriched",
        enrichment: enriched.enrichment, score: scored?.score ?? lead.score, insight: scored?.insight || lead.insight,
      });
      result = { enriched: true };
    } else if (type === "review_campaign") {
      result = { review: recommendation.campaignId || "campaigns" };
    } else {
      result = { acknowledged: true };
    }
    const updated = await adapter.updateRecommendation(recommendation.id, { status: "applied" });
    await adapter.createActivity({
      leadId: recommendation.leadId,
      campaignId: recommendation.campaignId,
      type: "dottie_action",
      summary: `Applied Dottie recommendation: ${recommendation.title}`,
      metadata: recommendation.action,
    });
    return ok({ recommendation: updated, result });
  },
  { methods: ["POST"] },
);
