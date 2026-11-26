import { z } from "zod";
import { apiRoute, ok, readJson } from "@/lib/api";
import { IS_LOCAL_MODE } from "@/lib/config";
import { processReplies, recordReply } from "@/lib/automation/engine";

export const POST = apiRoute(
  async ({ req, user }) => {
    if (!user) throw new Error("UNAUTHORIZED");
    const body = (await readJson(req)) as Record<string, unknown>;
    if (body.action === "simulate") {
      if (!IS_LOCAL_MODE) throw new Error("Reply simulation is only available in local development mode.");
      const input = z.object({ leadId: z.string().min(1), body: z.string().min(1) }).parse(body);
      const lead = await (await import("@/lib/data")).getAdapter().then((adapter) => adapter.getLead(input.leadId));
      return ok(await recordReply({
        userId: user.id,
        leadId: input.leadId,
        fromEmail: lead?.email,
        body: input.body,
        subject: `Re: Quick question about ${lead?.company || "your pipeline"}`,
        gmailMessageId: `simulated-${Date.now()}`,
        gmailThreadId: `simulated-thread-${input.leadId}`,
      }));
    }
    return ok(await processReplies(user.id));
  },
  { methods: ["POST"] },
);
