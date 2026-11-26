import { z } from "zod";
import { apiRoute, ok, readJson } from "@/lib/api";
import { RUNTIME_MODE } from "@/lib/config";
import { authenticateLocalUser } from "@/lib/auth/local";
import { createSupabaseServerClient } from "@/lib/supabase/clients";

const schema = z.object({ email: z.string().email(), password: z.string().min(1) });

export const POST = apiRoute(
  async ({ req }) => {
    const { email, password } = await readJson(req, schema);
    if (RUNTIME_MODE === "local") {
      const user = await authenticateLocalUser(email, password);
      return ok({ user });
    }
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) throw new Error(error.message);
    return ok({ user: { id: data.user.id, email: data.user.email, fullName: data.user.user_metadata?.full_name || "" } });
  },
  { requireAuth: false, methods: ["POST"], rateLimit: { limit: 15, windowMs: 15 * 60000 } },
);
