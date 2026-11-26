import { z } from "zod";
import { apiRoute, ok, readJson } from "@/lib/api";
import { replyActionSchema } from "@/lib/validations";
import { sendGmail } from "@/lib/providers/google";
import { scheduleMeetingFromReply } from "@/lib/automation/engine";

const scheduleSchema = z.object({ leadId: z.string().min(1) });

export const POST = apiRoute(
  async ({ req, adapter, params, user }) => {
    if (!user) throw new Error("UNAUTHORIZED");
    const reply = await adapter.getReply(params.id);
    if (!reply) throw new Error("Reply not found.");
    const body = (await readJson(req)) as Record<string, unknown>;

    if (body.action === "schedule") {
      const { leadId } = scheduleSchema.parse(body);
      const meeting = await scheduleMeetingFromReply(user.id, leadId, reply.id);
      await adapter.updateReply(reply.id, { processed: true });
      return ok({ meeting });
    }

    const input = await readJson(req, replyActionSchema);
    if (input.action === "dismiss") {
      await adapter.updateReply(reply.id, { processed: true });
      return ok({ processed: true });
    }
    if (input.action === "mark_processed") {
      await adapter.updateReply(reply.id, { processed: true });
      return ok({ processed: true });
    }
    if (input.action === "send") {
      if (!input.body?.trim()) throw new Error("Write a reply before sending.");
      const lead = reply.leadId ? await adapter.getLead(reply.leadId) : null;
      const to = reply.fromEmail || lead?.email;
      if (!to) throw new Error("No recipient address is available for this reply.");
      const profile = await adapter.getProfile();
      const subject = reply.subject?.startsWith("Re:") ? reply.subject : `Re: ${reply.subject || "Your message"}`;
      const result = await sendGmail(adapter, user.id, {
        to,
        subject,
        body: input.body,
        threadId: reply.gmailThreadId,
        from: profile?.email,
      });
      await adapter.logEmail({
        leadId: lead?.id || null,
        direction: "outbound",
        fromEmail: result.from,
        toEmail: to,
        subject,
        body: input.body,
        gmailMessageId: result.id,
        gmailThreadId: result.threadId,
        provider: result.provider,
      });
      await adapter.updateReply(reply.id, { processed: true });
      await adapter.createActivity({ leadId: lead?.id || null, type: "reply", summary: `Sent reply to ${lead?.name || to}` });
      return ok({ sent: true, provider: result.provider });
    }
    throw new Error("Unsupported action.");
  },
  { methods: ["POST"] },
);
