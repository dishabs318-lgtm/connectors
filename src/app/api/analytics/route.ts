import { apiRoute, ok } from "@/lib/api";

export const GET = apiRoute(
  async ({ adapter }) => ok(await adapter.getAnalytics()),
  { methods: ["GET"] },
);
