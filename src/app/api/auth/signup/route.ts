import { NextResponse } from "next/server";
import { z } from "zod";
import { apiRoute, ok, readJson } from "@/lib/api";
import { RUNTIME_MODE } from "@/lib/config";
import { createLocalUser } from "@/lib/auth/local";
import { createSupabaseServerClient } from "@/lib/supabase/clients";

const schema = z.object({
  email: z.string().email(),
  password: z.string().min(8, "Use at least 8 characters."),
  fullName: z.string().min(1).max(120),
});

export const POST = apiRoute(
  async ({ req }) => {
    const { email, password, fullName } = await readJson(req, schema);
    if (RUNTIME_MODE === "local") {
      const user = await createLocalUser(email, password, fullName);
      return ok({ user, redirect: "/onboarding" });
    }
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: { data: { full_name: fullName }, emailRedirectTo: `${process.env.NEXT_PUBLIC_APP_URL || ""}/auth/callback` },
    });
    if (error) throw new Error(error.message);
    if (!data.session) return ok({ needsConfirmation: true, message: "Check your inbox to confirm your email." });
    return ok({ user: { id: data.user!.id, email: data.user!.email, fullName }, redirect: "/onboarding" });
  },
  { requireAuth: false, methods: ["POST"], rateLimit: { limit: 12, windowMs: 15 * 60000 } },
);
