import { z } from "zod";
import { apiRoute, ok, readJson } from "@/lib/api";

const schema = z.object({ leadIds: z.array(z.string()).min(1) });

export const POST = apiRoute(
  async ({ req, adapter, params }) => {
    const { leadIds } = await readJson(req, schema);
    const campaign = await adapter.getCampaign(params.id);
    if (!campaign) throw new Error("Campaign not found.");
    const enrolled = await adapter.enrollLeads(campaign.id, leadIds);
    await adapter.createActivity({ campaignId: campaign.id, type: "enrollment", summary: `Enrolled ${enrolled} leads in "${campaign.name}"` });
    return ok({ enrolled });
  },
  { methods: ["POST"] },
);
