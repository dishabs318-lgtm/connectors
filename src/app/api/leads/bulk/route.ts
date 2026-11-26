import { z } from "zod";
import { apiRoute, ok, readJson } from "@/lib/api";

const schema = z.object({
  ids: z.array(z.string()).min(1),
  action: z.enum(["delete", "status", "enrich", "score"]),
  status: z.string().optional(),
});

export const POST = apiRoute(
  async ({ req, adapter }) => {
    const { ids, action, status } = await readJson(req, schema);
    if (action === "delete") {
      const removed = await adapter.deleteLeads(ids);
      return ok({ affected: removed });
    }
    if (action === "status") {
      if (!status) throw new Error("Choose a status.");
      let affected = 0;
      for (const id of ids) if (await adapter.updateLead(id, { status })) affected += 1;
      return ok({ affected });
    }
    if (action === "score") {
      const { scoreLead } = await import("@/lib/providers/openai");
      const profile = await adapter.getProfile();
      const leads = await adapter.listLeads();
      let affected = 0;
      for (const lead of leads.filter((item) => ids.includes(item.id))) {
        try {
          const result = await scoreLead(lead, profile);
          await adapter.updateLead(lead.id, { score: result.score, insight: result.insight });
          affected += 1;
        } catch {
          // Keep the existing score when AI scoring is unavailable.
        }
      }
      return ok({ affected });
    }
    const { enrichApolloPerson } = await import("@/lib/providers/apollo");
    const leads = await adapter.listLeads();
    let affected = 0;
    for (const lead of leads.filter((item) => ids.includes(item.id))) {
      try {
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
        await adapter.updateLead(lead.id, {
          ...enriched,
          status: "enriched",
          enrichment: enriched.enrichment,
        });
        affected += 1;
      } catch {
        // Skip leads that cannot be enriched; the UI reports the count.
      }
    }
    return ok({ affected });
  },
  { methods: ["POST"] },
);
