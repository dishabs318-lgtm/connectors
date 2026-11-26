import { apiRoute, ok } from "@/lib/api";
import { RUNTIME_MODE } from "@/lib/config";
import { clearLocalSession } from "@/lib/auth/local";
import { createSupabaseServerClient } from "@/lib/supabase/clients";

export const POST = apiRoute(
  async () => {
    if (RUNTIME_MODE === "local") await clearLocalSession();
    else {
      const supabase = await createSupabaseServerClient();
      await supabase.auth.signOut();
    }
    return ok({ signedOut: true });
  },
  { methods: ["POST"] },
);
