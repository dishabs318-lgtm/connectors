import { apiRoute, ok, readJson } from "@/lib/api";
import { leadCreateSchema } from "@/lib/validations";

export const GET = apiRoute(
  async ({ adapter, params }) => {
    const lead = await adapter.getLead(params.id);
    if (!lead) throw new Error("Lead not found.");
    const [emails, files, activities] = await Promise.all([
      adapter.listEmails({ leadId: lead.id }),
      adapter.listFiles(lead.id),
      adapter.listActivities(100),
    ]);
    return ok({ lead, emails, files, activities: activities.filter((item) => item.leadId === lead.id) });
  },
  { methods: ["GET"] },
);

export const PATCH = apiRoute(
  async ({ req, adapter, params }) => {
    const patch = await readJson(req, leadCreateSchema.partial());
    const lead = await adapter.updateLead(params.id, patch);
    if (!lead) throw new Error("Lead not found.");
    return ok({ lead });
  },
  { methods: ["PATCH"] },
);

export const DELETE = apiRoute(
  async ({ adapter, params }) => {
    const removed = await adapter.deleteLeads([params.id]);
    if (!removed) throw new Error("Lead not found.");
    return ok({ removed });
  },
  { methods: ["DELETE"] },
);
