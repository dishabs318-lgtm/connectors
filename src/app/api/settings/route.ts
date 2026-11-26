import { apiRoute, ok, readJson } from "@/lib/api";
import { profileSchema } from "@/lib/validations";

export const GET = apiRoute(
  async ({ adapter }) => ok({ profile: await adapter.getProfile() }),
  { methods: ["GET"] },
);

export const PATCH = apiRoute(
  async ({ req, adapter, user }) => {
    const input = await readJson(req, profileSchema.partial());
    const profile = await adapter.upsertProfile({ ...input, email: user?.email });
    await adapter.createActivity({ type: "settings", summary: "Updated workspace settings" });
    return ok({ profile });
  },
  { methods: ["PATCH"] },
);
