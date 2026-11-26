import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { createAdapter } from "@/lib/data/adapter";
import { createSupabaseDriver, localDriver } from "@/lib/data/driver";
import { createSupabaseAdminClient } from "@/lib/supabase/clients";
import { getCurrentAuthUser } from "@/lib/auth";
import { IS_LOCAL_MODE } from "@/lib/config";
import { createSignedState } from "@/lib/security";
import { encryptSecret } from "@/lib/security";
import { exchangeGoogleCode, getGoogleProfile, validateGoogleState, GOOGLE_SCOPES } from "@/lib/providers/google";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const fail = (message: string) => NextResponse.redirect(new URL(`/integrations?error=${encodeURIComponent(message)}`, url.origin));
  try {
    const user = await getCurrentAuthUser();
    if (!user) return fail("Please sign in before connecting Google.");
    const store = await cookies();
    const state = store.get("connector_google_state")?.value || null;
    store.delete("connector_google_state");
    if (!(await validateGoogleState(state, user.id))) return fail("Google state validation failed. Try again.");
    const code = url.searchParams.get("code");
    if (!code) return fail(url.searchParams.get("error") || "Google did not return an authorization code.");
    const tokens = await exchangeGoogleCode(code);
    const profile = await getGoogleProfile(tokens.access_token);
    const adapter = IS_LOCAL_MODE
      ? createAdapter(user.id, localDriver, true)
      : createAdapter(user.id, createSupabaseDriver(createSupabaseAdminClient()), false);
    await adapter.upsertIntegration(user.id, "google", {
      email: profile.email || null,
      accessTokenEnc: encryptSecret(tokens.access_token),
      refreshTokenEnc: tokens.refresh_token ? encryptSecret(tokens.refresh_token) : null,
      scopes: tokens.scope || GOOGLE_SCOPES.join(" "),
      expiresAt: tokens.expires_in ? new Date(Date.now() + tokens.expires_in * 1000).toISOString() : null,
      status: "connected",
      lastError: null,
      updatedAt: new Date().toISOString(),
    });
    await adapter.createActivity({ type: "integration", summary: "Connected Gmail and Google Calendar" });
    await adapter.createNotification({ title: "Google connected", body: "Gmail and Calendar are ready for automated outreach.", type: "success", href: "/integrations" });
    return NextResponse.redirect(new URL("/integrations?connected=google", url.origin));
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Google connection failed.");
  }
}
