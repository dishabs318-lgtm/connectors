import { apiRoute, ok, readJson } from "@/lib/api";
import { campaignSchema } from "@/lib/validations";

export const GET = apiRoute(
  async ({ adapter, params }) => {
    const campaign = await adapter.getCampaign(params.id);
    if (!campaign) throw new Error("Campaign not found.");
    const [enrollments, emails] = await Promise.all([
      adapter.listEnrollments(campaign.id),
      adapter.listEmails({ campaignId: campaign.id, limit: 500 }),
    ]);
    return ok({ campaign, enrollments, emails });
  },
  { methods: ["GET"] },
);

export const PATCH = apiRoute(
  async ({ req, adapter, params }) => {
    const patch = await readJson(req, campaignSchema.partial());
    const campaign = await adapter.updateCampaign(params.id, patch);
    if (!campaign) throw new Error("Campaign not found.");
    return ok({ campaign });
  },
  { methods: ["PATCH"] },
);

export const DELETE = apiRoute(
  async ({ adapter, params }) => {
    const removed = await adapter.deleteCampaign(params.id);
    if (!removed) throw new Error("Campaign not found.");
    return ok({ removed });
  },
  { methods: ["DELETE"] },
);
