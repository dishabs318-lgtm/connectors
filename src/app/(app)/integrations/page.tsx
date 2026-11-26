"use client";

import { useCallback, useEffect, useState } from "react";
import {
  AlertTriangle, CalendarDays, CheckCircle2, Database, KeyRound, Mail, PlugZap, RefreshCw, Sparkles,
} from "lucide-react";
import { apiFetch, post } from "@/lib/client/api";
import { Badge, Button, Card, SectionHeader, Skeleton } from "@/components/ui/primitives";
import { useToast } from "@/components/ui/toast";
import { badgeTone, CopySnippet } from "@/components/pages/shared";
import type { IntegrationStatus } from "@/lib/types";
import { formatDate, safeError, titleCase } from "@/lib/utils";

const GOOGLE_SNIPPET = `# Google OAuth (Gmail + Calendar, per user)
GOOGLE_CLIENT_ID=
GOOGLE_CLIENT_SECRET=
GOOGLE_REDIRECT_URI=http://localhost:3000/api/integrations/google/callback`;

const AI_DATA_SNIPPET = `# AI + lead data
OPENAI_API_KEY=
OPENAI_MODEL=gpt-4.1-mini
APOLLO_API_KEY=`;

const RUNTIME_SNIPPET = `# Connector runtime
DATA_MODE=local
NEXT_PUBLIC_APP_URL=http://localhost:3000
TOKEN_ENCRYPTION_KEY=replace-with-a-32-byte-base64-secret
LOCAL_JWT_SECRET=replace-with-a-long-random-string`;

export default function IntegrationsPage() {
  const { toast } = useToast();
  const [integrations, setIntegrations] = useState<IntegrationStatus[]>([]);
  const [runtimeLocal, setRuntimeLocal] = useState(false);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [disconnecting, setDisconnecting] = useState(false);

  const load = useCallback(async () => {
    const [data, config] = await Promise.all([
      apiFetch<{ integrations: IntegrationStatus[] }>("/api/integrations"),
      apiFetch<{ isLocal: boolean }>("/api/config").catch(() => ({ isLocal: false })),
    ]);
    setIntegrations(data.integrations);
    setRuntimeLocal(config.isLocal);
  }, []);

  useEffect(() => {
    void load()
      .catch((error) => toast("Could not load integrations", safeError(error), "error"))
      .finally(() => setLoading(false));
  }, [load, toast]);

  const google = integrations.find((item) => item.provider === "google");
  const apollo = integrations.find((item) => item.provider === "apollo");
  const openai = integrations.find((item) => item.provider === "openai");
  const localSimulation = runtimeLocal || integrations.some((item) => item.mode === "local");

  async function refresh() {
    setRefreshing(true);
    try {
      await load();
      toast("Integration status refreshed", undefined, "success");
    } catch (error) {
      toast("Could not refresh integrations", safeError(error), "error");
    } finally {
      setRefreshing(false);
    }
  }

  function connectGoogle() {
    window.location.assign("/api/integrations/google/connect");
  }

  async function disconnectGoogle() {
    setDisconnecting(true);
    try {
      await post("/api/integrations/google/disconnect");
      setIntegrations((current) => current.map((item) => item.provider === "google"
        ? { ...item, connected: false, email: null, scopes: [], expiresAt: null, mode: runtimeLocal ? "local" : "unconfigured" }
        : item));
      toast("Google disconnected", "Gmail and Calendar access has been revoked.", "success");
    } catch (error) {
      toast("Could not disconnect Google", safeError(error), "error");
    } finally {
      setDisconnecting(false);
    }
  }

  function statusCard(item: IntegrationStatus | undefined, loadingCard: boolean) {
    if (loadingCard || !item) {
      return (
        <Card className="p-5">
          <Skeleton className="h-10 w-10 rounded-xl" />
          <Skeleton className="mt-4 h-5 w-1/2" />
          <Skeleton className="mt-3 h-3 w-3/4" />
          <Skeleton className="mt-6 h-9 w-full" />
        </Card>
      );
    }
    return (
      <Card className="flex flex-col p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className={`flex h-10 w-10 items-center justify-center rounded-xl ${item.connected ? "bg-emerald-50 text-emerald-600" : "bg-slate-100 text-slate-500"}`}>
              {item.provider === "google" ? <Mail className="h-5 w-5" /> : item.provider === "apollo" ? <Database className="h-5 w-5" /> : <Sparkles className="h-5 w-5" />}
            </span>
            <div>
              <h3 className="font-semibold text-slate-900">{item.provider === "google" ? "Google Workspace" : titleCase(item.provider)}</h3>
              <p className="text-xs text-slate-500">{item.provider === "google" ? "Gmail + Calendar" : item.provider === "apollo" ? "Lead discovery & enrichment" : "AI replies and scoring"}</p>
            </div>
          </div>
          <div className="flex flex-wrap gap-1.5">
            <Badge tone={item.connected ? "green" : "slate"}>{item.connected ? "Connected" : "Not connected"}</Badge>
            <Badge tone={badgeTone(item.mode)}>{titleCase(item.mode)}</Badge>
          </div>
        </div>

        <div className="mt-4 flex-1 space-y-1.5 rounded-xl border border-slate-100 bg-slate-50/70 p-3 text-xs text-slate-600">
          <p><span className="font-semibold text-slate-700">Environment keys:</span> {item.configured ? "Detected" : "Not configured"}</p>
          {item.email && <p><span className="font-semibold text-slate-700">Account:</span> {item.email}</p>}
          {Boolean(item.scopes?.length) && <p className="break-words"><span className="font-semibold text-slate-700">Scopes:</span> {item.scopes?.join(", ")}</p>}
          {item.expiresAt && <p><span className="font-semibold text-slate-700">Token expires:</span> {formatDate(item.expiresAt, true)}</p>}
          {item.lastError && <p className="text-rose-600"><span className="font-semibold">Last error:</span> {item.lastError}</p>}
        </div>

        <div className="mt-4 flex flex-wrap gap-2">
          {item.provider === "google" ? (
            item.connected ? (
              <Button variant="secondary" size="sm" loading={disconnecting} onClick={() => void disconnectGoogle()}>Disconnect Google</Button>
            ) : (
              <Button size="sm" onClick={connectGoogle}><PlugZap className="h-3.5 w-3.5" /> Connect Gmail & Calendar</Button>
            )
          ) : (
            <Badge tone="slate">Configured in .env.local — no in-app connection</Badge>
          )}
        </div>

        <div className="mt-4">
          <CopySnippet title={item.provider === "google" ? "Google OAuth keys" : "API keys"} code={item.provider === "google" ? GOOGLE_SNIPPET : AI_DATA_SNIPPET} />
        </div>
      </Card>
    );
  }

  return (
    <div>
      <SectionHeader
        title="Integrations"
        description="Connect Google for live mail and calendar, and configure AI and lead providers through environment keys."
        action={<Button variant="secondary" onClick={() => void refresh()} loading={refreshing}><RefreshCw className="h-4 w-4" /> Refresh status</Button>}
      />

      {localSimulation && (
        <div className="mb-5 flex flex-wrap items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" />
          <div>
            <p className="font-semibold">Local simulation mode</p>
            <p className="mt-1 text-xs leading-relaxed text-amber-800">
              Required API keys are not configured, so Connector uses clearly labeled local simulators for Gmail, Calendar, Apollo and OpenAI. No external requests are made. Add the keys below to <code className="rounded bg-amber-100 px-1">.env.local</code> and restart the app to switch to live providers.
            </p>
          </div>
        </div>
      )}

      <div className="grid gap-4 xl:grid-cols-3">
        {statusCard(google, loading)}
        {statusCard(apollo, loading)}
        {statusCard(openai, loading)}
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-[1.3fr_1fr]">
        <Card className="p-5 sm:p-6">
          <div className="mb-4 flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-ink-50 text-ink-600"><KeyRound className="h-5 w-5" /></span>
            <div>
              <h2 className="text-base font-bold text-slate-900">Environment setup</h2>
              <p className="text-xs text-slate-500">Copy these keys into .env.local, then restart Connector.</p>
            </div>
          </div>
          <CopySnippet title="Runtime configuration" code={RUNTIME_SNIPPET} />
          <div className="mt-4 flex items-start gap-2 rounded-xl bg-emerald-50 p-3 text-xs text-emerald-800">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
            <p>Status above is read from the server on every refresh — it reflects the keys actually loaded by the app.</p>
          </div>
        </Card>

        <Card className="p-5 sm:p-6">
          <div className="mb-4 flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600"><CalendarDays className="h-5 w-5" /></span>
            <div>
              <h2 className="text-base font-bold text-slate-900">What connecting unlocks</h2>
              <p className="text-xs text-slate-500">Live provider features after keys are configured.</p>
            </div>
          </div>
          <ul className="space-y-3 text-sm text-slate-600">
            <li className="flex gap-2"><Mail className="mt-0.5 h-4 w-4 shrink-0 text-ink-500" /> Send replies in real Gmail threads and detect new inbound messages.</li>
            <li className="flex gap-2"><CalendarDays className="mt-0.5 h-4 w-4 shrink-0 text-ink-500" /> Create and cancel real Google Calendar events with Meet links.</li>
            <li className="flex gap-2"><Database className="mt-0.5 h-4 w-4 shrink-0 text-ink-500" /> Search and enrich live prospects with Apollo.</li>
            <li className="flex gap-2"><Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-ink-500" /> Generate intent-aware replies and scores with OpenAI.</li>
          </ul>
        </Card>
      </div>
    </div>
  );
}
