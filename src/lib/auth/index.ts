import "server-only";
import { RUNTIME_MODE } from "../config";
import { createSupabaseServerClient } from "../supabase/clients";
import { getLocalSessionUser } from "./local";
import type { AuthUser } from "../types";

export async function getCurrentAuthUser(): Promise<AuthUser | null> {
  if (RUNTIME_MODE === "local") return getLocalSessionUser();
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) return null;
  return {
    id: data.user.id,
    email: data.user.email ?? null,
    fullName: (data.user.user_metadata?.full_name as string) || undefined,
  };
}

export async function requireAuthUser(): Promise<AuthUser> {
  const user = await getCurrentAuthUser();
  if (!user) throw new Error("UNAUTHORIZED");
  return user;
}
