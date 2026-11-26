import { apiRoute, ok, readJson } from "@/lib/api";
import { profileSchema } from "@/lib/validations";

export const POST = apiRoute(
  async ({ req, adapter, user }) => {
    if (!user) throw new Error("UNAUTHORIZED");
    const input = await readJson(req, profileSchema);
    const profile = await adapter.upsertProfile({
      ...input,
      email: user.email,
      onboardingComplete: input.onboardingComplete ?? true,
    });
    await adapter.createActivity({ type: "onboarding", summary: "Completed workspace onboarding" });
    await adapter.createNotification({
      title: "Workspace ready",
      body: "Connector is configured with your ICP and sales context. Find your first leads to get started.",
      type: "success",
      href: "/leads",
    });
    return ok({ profile });
  },
  { methods: ["POST"] },
);
