import { apiRoute, ok } from "@/lib/api";
import { IS_LOCAL_MODE, RUNTIME_MODE } from "@/lib/config";
import { getProviderStatuses } from "@/lib/providers/status";

export const GET = apiRoute(
  async ({ user, adapter }) => {
    const [profile, integrations] = await Promise.all([adapter.getProfile(), getProviderStatuses(adapter)]);
    return ok({
      user,
      profile,
      mode: RUNTIME_MODE,
      isLocal: IS_LOCAL_MODE,
      integrations,
      demo: IS_LOCAL_MODE ? { email: "demo@connector.local", password: "demo1234" } : null,
    });
  },
  { requireAuth: false },
);
