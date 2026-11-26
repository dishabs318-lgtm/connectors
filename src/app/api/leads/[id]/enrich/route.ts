import { apiRoute, ok } from "@/lib/api";
import { enrichApolloPerson } from "@/lib/providers/apollo";
import { scoreLead } from "@/lib/providers/openai";

export const POST = apiRoute(
  async ({ adapter, params }) => {
    const lead = await adapter.getLead(params.id);
    if (!lead) throw new Error("Lead not found.");
    const enriched = await enrichApolloPerson({
      name: lead.name,
      title: lead.title,
      company: lead.company,
      email: lead.email,
      phone: lead.phone,
      location: lead.location,
      industry: lead.industry,
      linkedinUrl: lead.linkedinUrl,
      enrichment: lead.enrichment,
    });
    const profile = await adapter.getProfile();
    let score: number | null = null;
    let insight = "Contact data enriched with Apollo.";
    try {
      const result = await scoreLead({ ...lead, ...enriched }, profile);
      score = result.score;
      insight = result.insight;
    } catch {
      insight = "Contact data enriched. AI scoring is unavailable right now.";
    }
    const updated = await adapter.updateLead(lead.id, {
      email: enriched.email,
      phone: enriched.phone,
      location: enriched.location,
      linkedinUrl: enriched.linkedinUrl,
      status: "enriched",
      enrichment: enriched.enrichment,
      score,
      insight,
    });
    await adapter.createActivity({ leadId: lead.id, type: "enrich", summary: `Enriched ${lead.name}'s contact data` });
    return ok({ lead: updated });
  },
  { methods: ["POST"], rateLimit: { limit: 30, windowMs: 60000 } },
);
