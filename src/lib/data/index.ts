import "server-only";
import { RUNTIME_MODE } from "../config";
import { getCurrentAuthUser } from "../auth";
import { createSupabaseAdminClient, createSupabaseServerClient } from "../supabase/clients";
import { createAdapter, type Adapter } from "./adapter";
import { createSupabaseDriver, localDriver } from "./driver";
import { ensureLocalSeed } from "../local/seed";

export async function getAdapter(): Promise<Adapter> {
  const user = await getCurrentAuthUser();
  if (RUNTIME_MODE === "local") {
    ensureLocalSeed();
    return createAdapter(user?.id || null, localDriver, true);
  }
  const supabase = await createSupabaseServerClient();
  return createAdapter(user?.id || null, createSupabaseDriver(supabase), false);
}

export async function getAdminAdapter(): Promise<Adapter> {
  if (RUNTIME_MODE === "local") {
    ensureLocalSeed();
    return createAdapter(null, localDriver, true);
  }
  return createAdapter(null, createSupabaseDriver(createSupabaseAdminClient()), false);
}
