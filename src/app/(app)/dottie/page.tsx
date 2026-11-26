"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Activity, ArrowRight, Bot, Check, CheckCircle2, Lightbulb, RefreshCw, ShieldCheck, Sparkles, X, Zap } from "lucide-react";
import { apiFetch, post } from "@/lib/client/api";
import { Badge, Button, Card, EmptyState, SectionHeader, Skeleton } from "@/components/ui/primitives";
import { useToast } from "@/components/ui/toast";
import { badgeTone } from "@/components/pages/shared";
import type { Recommendation } from "@/lib/types";
import { formatRelative, safeError, titleCase } from "@/lib/utils";
import { cn } from "@/lib/utils";

type Severity = "critical" | "high" | "medium" | "low";
type RecAction = "apply" | "dismiss";
type Filter = "pending" | "all" | "handled";

const SEVERITIES: Severity[] = ["critical", "high", "medium", "low"];

const SEVERITY_STYLE: Record<Severity, { dot: string; label: string }> = {
  critical: { dot: "bg-rose-500", label: "Critical" },
  high: { dot: "bg-amber-500", label: "High impact" },
  medium: { dot: "bg-sky-500", label: "Medium" },
  low: { dot: "bg-slate-400", label: "Low" },
};

export default function DottiePage() {
  const { toast } = useToast();
  const [recommendations, setRecommendations] = useState<Recommendation[]>([]);
  const [loading, setLoading] = useState(true);
  const [analyzing, setAnalyzing] = useState(false);
  const [busy, setBusy] = useState<{ id: string; action: RecAction } | null>(null);
  const [filter, setFilter] = useState<Filter>("pending");

  const load = useCallback(async () => {
    const result = await apiFetch<{ recommendations: Recommendation[] }>("/api/dottie");
    setRecommendations(result.recommendations);
  }, []);

  useEffect(() => {
    void load()
      .catch((error) => toast("Could not load recommendations", safeError(error), "error"))
      .finally(() => setLoading(false));
  }, [load, toast]);

  const pendingCount = recommendations.filter((item) => item.status === "pending").length;

  const grouped = useMemo(() => {
    const visible = recommendations.filter((item) => {
      if (filter === "pending") return item.status === "pending";
      if (filter === "handled") return item.status !== "pending";
      return true;
    });
    return SEVERITIES
      .map((severity) => ({ severity, items: visible.filter((item) => item.severity === severity) }))
      .filter((group) => group.items.length > 0);
  }, [recommendations, filter]);

  async function runAnalysis() {
    setAnalyzing(true);
    try {
      const result = await post<{ created?: number }>("/api/dottie", { action: "analyze" });
      toast("Analysis complete", result.created ? `${result.created} new recommendation(s) created.` : "Your pipeline is up to date.", "success");
      setFilter("pending");
      await load();
    } catch (error) {
      toast("Analysis failed", safeError(error), "error");
    } finally {
      setAnalyzing(false);
    }
  }

  async function act(recommendation: Recommendation, action: RecAction) {
    setBusy({ id: recommendation.id, action });
    try {
      const result = await post<{ recommendation: Recommendation }>(`/api/dottie/${recommendation.id}`, { action });
      setRecommendations((current) => current.map((item) => item.id === result.recommendation.id ? result.recommendation : item));
      toast(
        action === "apply" ? "Recommendation applied" : "Recommendation dismissed",
        action === "apply" ? recommendation.title : undefined,
        "success",
      );
    } catch (error) {
      toast("Action failed", safeError(error), "error");
    } finally {
      setBusy(null);
    }
  }

  return (
    <div>
      <SectionHeader
        title="Dottie"
        description="Your AI sales agent watches the pipeline and recommends the next best action."
        action={<Button onClick={() => void runAnalysis()} loading={analyzing}><Sparkles className="h-4 w-4" /> Run analysis</Button>}
      />

      <Card className="mb-5 overflow-hidden border-indigo-100 bg-gradient-to-br from-indigo-50 via-white to-violet-50">
        <div className="grid gap-5 p-5 sm:p-6 lg:grid-cols-[1fr_1.2fr] lg:items-center">
          <div className="flex items-start gap-4">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-ink-600 text-white shadow-lg shadow-indigo-200"><Bot className="h-6 w-6" /></span>
            <div>
              <h2 className="text-lg font-bold text-slate-950">How Dottie works</h2>
              <p className="mt-1 text-sm leading-relaxed text-slate-600">
                Dottie reviews leads, replies, meetings and campaign health, then suggests concrete actions. Nothing happens without your approval — you decide what to apply.
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                <Badge tone="indigo">{loading ? "…" : pendingCount} awaiting review</Badge>
                <Badge tone="slate">Human approval required</Badge>
              </div>
            </div>
          </div>
          <div className="grid gap-2 sm:grid-cols-3">
            {[
              { icon: Activity, title: "Watch", body: "Signals from replies, campaigns and meetings." },
              { icon: Lightbulb, title: "Recommend", body: "Prioritized actions with clear reasoning." },
              { icon: ShieldCheck, title: "You decide", body: "Apply or dismiss — Dottie executes approved work." },
            ].map((step) => (
              <div key={step.title} className="rounded-xl border border-white bg-white/70 p-3">
                <step.icon className="h-4 w-4 text-ink-600" />
                <p className="mt-2 text-xs font-bold text-slate-800">{step.title}</p>
                <p className="mt-1 text-[11px] leading-relaxed text-slate-500">{step.body}</p>
              </div>
            ))}
          </div>
        </div>
      </Card>

      <div className="flex flex-wrap gap-2">
        {([
          { key: "pending" as Filter, label: "Needs review" },
          { key: "all" as Filter, label: "All" },
          { key: "handled" as Filter, label: "Handled" },
        ]).map((tab) => (
          <Button key={tab.key} size="sm" variant={filter === tab.key ? "primary" : "secondary"} onClick={() => setFilter(tab.key)}>{tab.label}</Button>
        ))}
      </div>

      <div className="mt-5 space-y-7">
        {loading ? (
          <>
            <div><Skeleton className="h-5 w-40" /><div className="mt-3"><Skeleton className="h-40 w-full rounded-2xl" /></div></div>
            <div><Skeleton className="h-5 w-32" /><div className="mt-3"><Skeleton className="h-40 w-full rounded-2xl" /></div></div>
          </>
        ) : grouped.length ? grouped.map((group) => (
          <section key={group.severity}>
            <div className="mb-3 flex items-center gap-2">
              <span className={cn("h-2.5 w-2.5 rounded-full", SEVERITY_STYLE[group.severity].dot)} />
              <h2 className="text-sm font-bold uppercase tracking-wide text-slate-700">{SEVERITY_STYLE[group.severity].label}</h2>
              <span className="text-xs text-slate-400">{group.items.length}</span>
            </div>
            <div className="grid gap-4 lg:grid-cols-2">
              {group.items.map((item) => {
                const isApplied = item.status === "applied";
                const isDismissed = item.status === "dismissed";
                const actionType = typeof item.action?.type === "string" ? item.action.type : "";
                return (
                  <Card key={item.id} className={cn("flex flex-col p-5", (isApplied || isDismissed) && "bg-slate-50/50")}>
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="flex min-w-0 items-start gap-3">
                        <span className={cn("flex h-9 w-9 shrink-0 items-center justify-center rounded-xl", isApplied ? "bg-emerald-50 text-emerald-600" : "bg-indigo-50 text-indigo-600")}>
                          {isApplied ? <CheckCircle2 className="h-4.5 w-4.5" /> : <Zap className="h-4.5 w-4.5" />}
                        </span>
                        <div className="min-w-0">
                          <h3 className="font-semibold leading-snug text-slate-900">{item.title}</h3>
                          <p className="mt-1 text-[11px] text-slate-400">{titleCase(item.kind || "insight")} · {formatRelative(item.createdAt)}</p>
                        </div>
                      </div>
                      <Badge tone={badgeTone(item.status)}>{titleCase(item.status)}</Badge>
                    </div>

                    <p className="mt-4 flex-1 text-sm leading-relaxed text-slate-600">{item.detail}</p>

                    <div className="mt-4 flex flex-wrap gap-2 text-[11px]">
                      <Badge tone={badgeTone(item.severity)}>{SEVERITY_STYLE[item.severity].label}</Badge>
                      {item.lead && <Badge tone="blue">{item.lead.name}</Badge>}
                      {item.campaign && <Badge tone="purple">{item.campaign.name}</Badge>}
                      {actionType && <Badge tone="slate">{titleCase(actionType)}</Badge>}
                    </div>

                    <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-4">
                      {item.status === "pending" ? (
                        <>
                          <Button size="sm" loading={busy?.id === item.id && busy.action === "apply"} onClick={() => void act(item, "apply")}>
                            <Check className="h-3.5 w-3.5" /> Apply
                          </Button>
                          <Button size="sm" variant="secondary" loading={busy?.id === item.id && busy.action === "dismiss"} onClick={() => void act(item, "dismiss")}>
                            <X className="h-3.5 w-3.5" /> Dismiss
                          </Button>
                        </>
                      ) : (
                        <Badge tone={badgeTone(item.status)}>{item.status === "applied" ? "Action completed" : "No action taken"}</Badge>
                      )}
                      {item.leadId && <Link href="/leads" className="ml-auto inline-flex items-center gap-1 text-xs font-semibold text-ink-600 hover:underline">View lead <ArrowRight className="h-3 w-3" /></Link>}
                      {!item.leadId && item.campaignId && <Link href="/campaigns" className="ml-auto inline-flex items-center gap-1 text-xs font-semibold text-ink-600 hover:underline">View campaign <ArrowRight className="h-3 w-3" /></Link>}
                    </div>
                  </Card>
                );
              })}
            </div>
          </section>
        )) : (
          <EmptyState
            icon={<Bot className="h-5 w-5" />}
            title={filter === "pending" ? "No recommendations to review" : "Nothing here yet"}
            description="Run an analysis to let Dottie scan your pipeline for warm replies, stalled leads and underperforming campaigns."
            action={<Button onClick={() => void runAnalysis()} loading={analyzing}><RefreshCw className="h-4 w-4" /> Run analysis</Button>}
          />
        )}
      </div>
    </div>
  );
}
