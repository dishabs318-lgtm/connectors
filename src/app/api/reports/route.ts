import { apiRoute, ok, readJson } from "@/lib/api";
import { z } from "zod";

const schema = z.object({
  name: z.string().min(1).max(160),
  type: z.enum(["pipeline", "campaign", "activity", "custom"]).default("custom"),
  filters: z.record(z.string(), z.unknown()).default({}),
});

export const GET = apiRoute(
  async ({ adapter }) => ok({ reports: await adapter.listReports() }),
  { methods: ["GET"] },
);

export const POST = apiRoute(
  async ({ req, adapter }) => {
    const input = await readJson(req, schema);
    const analytics = await adapter.getAnalytics();
    const rows = input.type === "campaign"
      ? analytics.campaigns.map((item) => ({ Campaign: item.name, Status: item.status, Enrolled: item.enrolled, Sent: item.sent, Replies: item.replies }))
      : input.type === "activity"
        ? analytics.recentActivity.map((item) => ({ Date: item.createdAt, Type: item.type, Summary: item.summary }))
        : analytics.funnel.map((item) => ({ Stage: item.stage, Leads: item.count }));
    const report = await adapter.createReport({
      name: input.name,
      type: input.type,
      filters: input.filters,
      content: { rows, analytics, generatedAt: new Date().toISOString() },
    });
    await adapter.createActivity({ type: "report", summary: `Generated report "${report.name}"` });
    return ok({ report, rows });
  },
  { methods: ["POST"] },
);
