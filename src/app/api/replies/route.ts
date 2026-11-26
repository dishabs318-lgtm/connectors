import { apiRoute, ok } from "@/lib/api";

export const GET = apiRoute(
  async ({ adapter }) => ok({ replies: await adapter.listReplies() }),
  { methods: ["GET"] },
);
