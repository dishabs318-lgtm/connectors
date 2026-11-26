import { apiRoute, ok } from "@/lib/api";
import { getProviderStatuses } from "@/lib/providers/status";

export const GET = apiRoute(
  async ({ adapter }) => ok({ integrations: await getProviderStatuses(adapter) }),
  { methods: ["GET"] },
);
