import { apiRoute, ok, readJson } from "@/lib/api";
import { runDottie } from "@/lib/automation/engine";

export const GET = apiRoute(
  async ({ adapter }) => ok({ recommendations: await adapter.listRecommendations() }),
  { methods: ["GET"] },
);

export const POST = apiRoute(
  async ({ req, user }) => {
    if (!user) throw new Error("UNAUTHORIZED");
    const body = (await readJson(req)) as Record<string, unknown>;
    if (body.action !== "analyze") throw new Error("Unsupported action.");
    return ok(await runDottie(user.id));
  },
  { methods: ["POST"] },
);
