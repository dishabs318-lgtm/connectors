import { redirect } from "next/navigation";
import { AppShell } from "@/components/app/app-shell";
import { getCurrentAuthUser } from "@/lib/auth";
import { getAdapter } from "@/lib/data";
import { RUNTIME_MODE } from "@/lib/config";
import { getProviderStatuses } from "@/lib/providers/status";

export const dynamic = "force-dynamic";

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const user = await getCurrentAuthUser();
  if (!user) redirect("/login");
  const adapter = await getAdapter();
  const profile = await adapter.getProfile();
  if (!profile?.onboardingComplete) redirect("/onboarding");
  const integrations = await getProviderStatuses(adapter);
  return (
    <AppShell user={user} profile={profile} mode={RUNTIME_MODE} integrations={integrations}>
      {children}
    </AppShell>
  );
}
