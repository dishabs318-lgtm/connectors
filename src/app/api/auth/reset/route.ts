import { z } from "zod";
import { apiRoute, ok, readJson } from "@/lib/api";
import { RUNTIME_MODE } from "@/lib/config";
import { createLocalPasswordReset, resetLocalPassword } from "@/lib/auth/local";
import { createSupabaseServerClient } from "@/lib/supabase/clients";

const requestSchema = z.object({ email: z.string().email() });
const confirmSchema = z.object({ token: z.string().min(1), password: z.string().min(8) });

export const POST = apiRoute(
  async ({ req }) => {
    const body = (await readJson(req)) as Record<string, unknown>;
    if (body.token) {
      const { token, password } = confirmSchema.parse(body);
      if (RUNTIME_MODE !== "local") throw new Error("Use the reset link sent to your email.");
      await resetLocalPassword(token, password);
      return ok({ reset: true });
    }
    const { email } = requestSchema.parse(body);
    if (RUNTIME_MODE === "local") {
      const token = await createLocalPasswordReset(email);
      return ok({ sent: true, devToken: token, message: token ? "Local reset token generated." : "If the account exists, a reset link was created." });
    }
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${process.env.NEXT_PUBLIC_APP_URL || ""}/auth/update-password`,
    });
    if (error) throw new Error(error.message);
    return ok({ sent: true });
  },
  { requireAuth: false, methods: ["POST"], rateLimit: { limit: 8, windowMs: 15 * 60000 } },
);
