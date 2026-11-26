import { z } from "zod";
import { apiRoute, ok, readJson } from "@/lib/api";
import type { Campaign } from "@/lib/types";

const schema = z.object({ status: z.enum(["draft", "active", "paused", "completed"]) });

export const POST = apiRoute(
  async ({ req, adapter, params }) => {
    const { status } = await readJson(req, schema);
    const campaign = await adapter.getCampaign(params.id);
    if (!campaign) throw new Error("Campaign not found.");
    if (status === "active" && !campaign.steps.length) throw new Error("Add at least one email step before activating.");
    const updated = await adapter.setCampaignStatus(params.id, status as Campaign["status"]);
    await adapter.createActivity({ campaignId: params.id, type: "campaign", summary: `Campaign set to ${status}` });
    return ok({ campaign: updated });
  },
  { methods: ["POST"] },
);
