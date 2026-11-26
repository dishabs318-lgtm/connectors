import { NextResponse, type NextRequest } from "next/server";
import { runAutomation } from "@/lib/automation/engine";
import { IS_LOCAL_MODE } from "@/lib/config";
import { serverEnv } from "@/lib/env";
import { safeCompare } from "@/lib/security";
import { safeError } from "@/lib/utils";

async function handle(request: NextRequest) {
  const header = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
  const query = request.nextUrl.searchParams.get("secret");
  const provided = header || query || "";
  if (!serverEnv.cronSecret && !IS_LOCAL_MODE) {
    return NextResponse.json({ error: "CRON_SECRET is not configured." }, { status: 503 });
  }
  if (serverEnv.cronSecret && !safeCompare(provided, serverEnv.cronSecret)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  try {
    const result = await runAutomation();
    return NextResponse.json(result);
  } catch (error) {
    console.error("[cron] automation failed:", error);
    return NextResponse.json({ error: safeError(error) }, { status: 500 });
  }
}

export const GET = handle;
export const POST = handle;
