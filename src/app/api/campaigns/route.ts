import { apiRoute, ok, readJson } from "@/lib/api";

// Note: this route also hosts campaign generation under mode="generate".
import { campaignSchema, generateCampaignSchema } from "@/lib/validations";
import { generateSequence } from "@/lib/providers/openai";

export const GET = apiRoute(
  async ({ adapter }) => ok({ campaigns: await adapter.listCampaigns() }),
  { methods: ["GET"] },
);

export const POST = apiRoute(
  async ({ req, adapter }) => {
    const body = (await readJson(req)) as Record<string, unknown>;
    if (body.mode === "generate") {
      const input = await readJson(req, generateCampaignSchema);
      const profile = await adapter.getProfile();
      const lead = input.leadId ? await adapter.getLead(input.leadId) : null;
      const generated = await generateSequence({
        lead,
        profile,
        goal: input.goal,
        count: input.count,
      });
      return ok(generated);
    }
    const input = await readJson(req, campaignSchema);
    const campaign = await adapter.createCampaign(input);
    await adapter.createActivity({ campaignId: campaign.id, type: "campaign", summary: `Created campaign "${campaign.name}"` });
    return ok({ campaign });
  },
  { methods: ["POST"] },
);
