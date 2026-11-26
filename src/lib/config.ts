import type { RuntimeMode } from "./types";

export const APP_NAME = "Connector";
export const AGENT_NAME = "Dottie";

export const NAV_ITEMS = [
  { href: "/dashboard", label: "Dashboard", group: "Workspace" },
  { href: "/leads", label: "Leads", group: "Workspace" },
  { href: "/campaigns", label: "Campaigns", group: "Workspace" },
  { href: "/replies", label: "AI Replies", group: "Engage" },
  { href: "/meetings", label: "Meetings", group: "Engage" },
  { href: "/dottie", label: "Dottie", group: "Intelligence" },
  { href: "/analytics", label: "Analytics", group: "Intelligence" },
  { href: "/reports", label: "Reports", group: "Intelligence" },
  { href: "/integrations", label: "Integrations", group: "Settings" },
  { href: "/settings", label: "Settings", group: "Settings" },
] as const;

export const LEAD_STATUSES = [
  "new",
  "enriched",
  "contacted",
  "replied",
  "meeting",
  "qualified",
  "customer",
  "disqualified",
] as const;

export const CAMPAIGN_STATUSES = ["draft", "active", "paused", "completed"] as const;

export function detectRuntimeMode(): RuntimeMode {
  const explicit = (process.env.DATA_MODE || "").toLowerCase();
  if (explicit === "local" || explicit === "supabase") return explicit;
  return process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
    ? "supabase"
    : "local";
}

export const RUNTIME_MODE = detectRuntimeMode();
export const IS_LOCAL_MODE = RUNTIME_MODE === "local";
