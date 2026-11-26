import { apiRoute, ok } from "@/lib/api";
import { IS_LOCAL_MODE } from "@/lib/config";
import { decryptSecret } from "@/lib/security";

export const POST = apiRoute(
  async ({ adapter, user }) => {
    if (!user) throw new Error("UNAUTHORIZED");
    const integration = await adapter.getIntegration(user.id, "google");
    if (integration?.accessTokenEnc) {
      const token = decryptSecret(integration.accessTokenEnc);
      if (token) {
        await fetch(`https://oauth2.googleapis.com/revoke?token=${encodeURIComponent(token)}`, { method: "POST" }).catch(() => undefined);
      }
    }
    await adapter.deleteIntegration(user.id, "google");
    if (IS_LOCAL_MODE) await adapter.deleteIntegration(user.id, "local_mail");
    await adapter.createActivity({ type: "integration", summary: "Disconnected Gmail and Google Calendar" });
    return ok({ disconnected: true });
  },
  { methods: ["POST"] },
);
