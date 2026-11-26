import { IS_LOCAL_MODE } from "../config";
import { serverEnv } from "../env";
import type { Adapter } from "../data/adapter";
import type { IntegrationStatus } from "../types";

export async function getProviderStatuses(adapter: Adapter): Promise<IntegrationStatus[]> {
  const integrations = await adapter.listIntegrations();
  const google = integrations.find((item) => item.provider === "google" && item.status === "connected");
  const localMail = integrations.find((item) => item.provider === "local_mail" && item.status === "connected");
  const googleConnected = Boolean(google || (IS_LOCAL_MODE && localMail));
  const scopes = google?.scopes?.split(",").filter(Boolean) || (IS_LOCAL_MODE ? ["local_outbox"] : []);
  return [
    {
      provider: "google",
      connected: googleConnected,
      email: google?.email || localMail?.email || null,
      scopes,
      expiresAt: google?.expiresAt || null,
      lastError: google?.lastError || null,
      configured: Boolean(serverEnv.googleClientId && serverEnv.googleClientSecret),
      mode: google ? "live" : googleConnected ? "local" : IS_LOCAL_MODE ? "local" : "unconfigured",
    },
    {
      provider: "apollo",
      connected: Boolean(serverEnv.apolloKey) || IS_LOCAL_MODE,
      configured: Boolean(serverEnv.apolloKey),
      mode: serverEnv.apolloKey ? "live" : IS_LOCAL_MODE ? "local" : "unconfigured",
    },
    {
      provider: "openai",
      connected: Boolean(serverEnv.openaiKey) || IS_LOCAL_MODE,
      configured: Boolean(serverEnv.openaiKey),
      mode: serverEnv.openaiKey ? "live" : IS_LOCAL_MODE ? "local" : "unconfigured",
    },
  ];
}
