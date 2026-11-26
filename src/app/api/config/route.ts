import { NextResponse } from "next/server";
import { APP_NAME, AGENT_NAME, IS_LOCAL_MODE, RUNTIME_MODE } from "@/lib/config";
import { serverEnv } from "@/lib/env";

export function GET() {
  return NextResponse.json({
    name: APP_NAME,
    agent: AGENT_NAME,
    mode: RUNTIME_MODE,
    isLocal: IS_LOCAL_MODE,
    capabilities: {
      apollo: Boolean(serverEnv.apolloKey) || IS_LOCAL_MODE,
      openai: Boolean(serverEnv.openaiKey) || IS_LOCAL_MODE,
      google: Boolean(serverEnv.googleClientId && serverEnv.googleClientSecret) || IS_LOCAL_MODE,
    },
  });
}
