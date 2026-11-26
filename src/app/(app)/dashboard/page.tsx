"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  Activity, ArrowRight, BarChart3, Bot, CalendarCheck, Inbox, Mail, Plus, Sparkles, Target, Users, Zap,
} from "lucide-react";
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { apiFetch } from "@/lib/client/api";
import { useToast } from "@/components/ui/toast";
import { Badge, Button, Card, EmptyState, SectionHeader, Skeleton } from "@/components/ui/primitives";
import type { Analytics, Campaign, Lead, Profile } from "@/lib/types";
import { formatNumber, formatRelative } from "@/lib/utils";

export default function DashboardPage() {
  const { toast } = useToast();
  const [analytics, setAnalytics] = useState<Analytics | null>(null);
  const [leads, setLeads] = useState<Lead[]>([]);
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      apiFetch<Analytics>("/api/analytics"),
      apiFetch<{ leads: Lead[] }>("/api/leads?limit=8"),
      apiFetch<{ campaigns: Campaign[] }>("/api/campaigns"),
      apiFetch<{ profile: Profile | null }>("/api/settings"),
    ]).then(([a, l, c, p]) => {
      setAnalytics(a); setLeads(l.leads); setCampaigns(c.campaigns); setProfile(p.profile);
    }).catch((error) => toast("Could not load dashboard", error.message, "error"))
      .finally(() => setLoading(false));
  }, [toast]);

  const totals = analytics?.totals;
  const kpis = [
    { label: "Total leads", value: formatNumber(totals?.leads || 0), hint: `${leads.filter((lead) => lead.status === "new").length} new recently loaded`, icon: Users, tone: "text-indigo-600 bg-indigo-50", href: "/leads" },
    { label: "Active campaigns", value: String(totals?.activeCampaigns || 0), hint: `${campaigns.length} campaigns total`, icon: Target, tone: "text-violet-600 bg-violet-50", href: "/campaigns" },
    { label: "Emails sent", value: formatNumber(totals?.emailsSent || 0), hint: `${totals?.replyRate || 0}% reply rate`, icon: Mail, tone: "text-sky-600 bg-sky-50", href: "/campaigns" },
    { label: "Meetings booked", value: String(totals?.meetings || 0), hint: `${totals?.replies || 0} replies to review`, icon: CalendarCheck, tone: "text-emerald-600 bg-emerald-50", href: "/meetings" },
  ];

  return (
    <div>
      <SectionHeader
        title={`Good ${new Date().getHours() < 12 ? "morning" : new Date().getHours() < 18 ? "afternoon" : "evening"}, ${profile?.fullName?.split(" ")[0] || "there"}`}
        description="Here is what Connector is doing across your pipeline today."
        action={<div className="flex gap-2"><Link href="/leads?generate=1" className="btn-secondary"><Users className="h-4 w-4" />Find leads</Link><Link href="/campaigns?new=1" className="btn-primary"><Plus className="h-4 w-4" />New campaign</Link></div>}
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {loading || !analytics ? kpis.map((kpi) => <Card key={kpi.label} className="p-5"><Skeleton className="h-4 w-24" /><Skeleton className="mt-4 h-8 w-16" /><Skeleton className="mt-3 h-3 w-32" /></Card>) : kpis.map((kpi) => (
          <Link key={kpi.label} href={kpi.href} className="card group p-5 transition hover:-translate-y-0.5 hover:shadow-lift">
            <div className="flex items-start justify-between">
              <div><p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{kpi.label}</p><p className="mt-2 text-3xl font-bold tracking-tight text-slate-950">{kpi.value}</p></div>
              <span className={`flex h-10 w-10 items-center justify-center rounded-xl ${kpi.tone}`}><kpi.icon className="h-5 w-5" /></span>
            </div>
            <p className="mt-3 text-xs text-slate-500">{kpi.hint}</p>
            <div className="mt-3 flex items-center gap-1 text-xs font-semibold text-ink-600 opacity-0 transition group-hover:opacity-100">Open <ArrowRight className="h-3 w-3" /></div>
          </Link>
        ))}
      </div>

      <div className="mt-5 grid gap-5 xl:grid-cols-[1.65fr_1fr]">
        <Card className="p-5 sm:p-6">
          <div className="mb-5 flex items-center justify-between">
            <div><h2 className="text-base font-bold text-slate-900">Engagement trend</h2><p className="text-xs text-slate-500">Outbound emails, replies and meetings over 14 days</p></div>
            <Badge tone="indigo">Live data</Badge>
          </div>
          {loading || !analytics ? <Skeleton className="h-64" /> : (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={analytics.trend} margin={{ top: 5, right: 5, left: -22, bottom: 0 }}>
                  <defs>
                    <linearGradient id="emails" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#6366f1" stopOpacity={0.35} /><stop offset="100%" stopColor="#6366f1" stopOpacity={0} /></linearGradient>
                    <linearGradient id="replies" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#10b981" stopOpacity={0.3} /><stop offset="100%" stopColor="#10b981" stopOpacity={0} /></linearGradient>
                  </defs>
                  <CartesianGrid vertical={false} />
                  <XAxis dataKey="date" tickFormatter={(value) => value.slice(5)} axisLine={false} tickLine={false} />
                  <YAxis allowDecimals={false} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={{ borderRadius: 12, border: "1px solid #e8eaf2", fontSize: 12 }} />
                  <Area type="monotone" dataKey="emails" stroke="#6366f1" fill="url(#emails)" strokeWidth={2} />
                  <Area type="monotone" dataKey="replies" stroke="#10b981" fill="url(#replies)" strokeWidth={2} />
                  <Area type="monotone" dataKey="meetings" stroke="#f59e0b" fill="transparent" strokeWidth={2} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </Card>

        <Card className="p-5 sm:p-6">
          <div className="mb-5"><h2 className="text-base font-bold text-slate-900">Pipeline health</h2><p className="text-xs text-slate-500">Lead distribution by stage</p></div>
          {loading || !analytics ? <Skeleton className="h-64" /> : (
            <div className="space-y-4">
              {analytics.funnel.map((stage) => {
                const max = Math.max(...analytics.funnel.map((item) => item.count), 1);
                return (
                  <div key={stage.stage}>
                    <div className="mb-1 flex items-center justify-between text-xs"><span className="font-semibold capitalize text-slate-700">{stage.stage}</span><span className="text-slate-500">{stage.count}</span></div>
                    <div className="h-2 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-violet-500" style={{ width: `${(stage.count / max) * 100}%` }} /></div>
                  </div>
                );
              })}
              <div className="grid grid-cols-2 gap-3 border-t border-slate-100 pt-4">
                <div><p className="text-xs text-slate-500">Avg lead score</p><p className="text-xl font-bold text-slate-900">{totals?.avgLeadScore || 0}</p></div>
                <div><p className="text-xs text-slate-500">Positive replies</p><p className="text-xl font-bold text-slate-900">{totals?.positiveReplyRate || 0}%</p></div>
              </div>
            </div>
          )}
        </Card>
      </div>

      <div className="mt-5 grid gap-5 xl:grid-cols-[1.3fr_1fr]">
        <Card className="p-5 sm:p-6">
          <div className="mb-4 flex items-center justify-between"><div><h2 className="text-base font-bold text-slate-900">Recent activity</h2><p className="text-xs text-slate-500">What happened across your workspace</p></div><Link href="/reports" className="text-xs font-semibold text-ink-600 hover:underline">All reports</Link></div>
          {loading ? <Skeleton className="h-56" /> : analytics?.recentActivity.length ? (
            <div className="space-y-1">
              {analytics.recentActivity.slice(0, 7).map((item) => (
                <div key={item.id} className="flex items-start gap-3 rounded-xl px-2 py-2.5 hover:bg-slate-50">
                  <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-ink-50 text-ink-600"><Activity className="h-3.5 w-3.5" /></span>
                  <div className="min-w-0"><p className="truncate text-sm text-slate-700">{item.summary}</p><p className="text-[11px] text-slate-400">{formatRelative(item.createdAt)}</p></div>
                </div>
              ))}
            </div>
          ) : <EmptyState icon={<Activity className="h-5 w-5" />} title="No activity yet" description="Generate leads or launch a campaign to see activity here." />}
        </Card>

        <Card className="overflow-hidden">
          <div className="flex items-center gap-3 border-b border-slate-100 bg-gradient-to-r from-indigo-50 to-violet-50 p-5">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-white text-ink-600 shadow-sm"><Bot className="h-5 w-5" /></span>
            <div><h2 className="text-base font-bold text-slate-900">Dottie's next best actions</h2><p className="text-xs text-slate-500">Your AI sales agent is monitoring the pipeline</p></div>
          </div>
          <div className="p-5">
            <p className="text-sm text-slate-600">Dottie continuously scans lead activity, replies and campaign performance to surface the actions that will move revenue forward.</p>
            <div className="mt-4 grid grid-cols-3 gap-2 text-center">
              <div className="rounded-xl bg-slate-50 p-3"><Sparkles className="mx-auto h-4 w-4 text-ink-500" /><p className="mt-1 text-xs text-slate-500">Cold leads</p></div>
              <div className="rounded-xl bg-slate-50 p-3"><Inbox className="mx-auto h-4 w-4 text-ink-500" /><p className="mt-1 text-xs text-slate-500">Warm replies</p></div>
              <div className="rounded-xl bg-slate-50 p-3"><Zap className="mx-auto h-4 w-4 text-ink-500" /><p className="mt-1 text-xs text-slate-500">Campaign fixes</p></div>
            </div>
            <Link href="/dottie" className="btn-primary mt-5 w-full">Review recommendations <ArrowRight className="h-4 w-4" /></Link>
          </div>
        </Card>
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-3">
        {[
          { icon: Users, title: "Build your list", body: "Find and enrich verified prospects from Apollo in seconds.", href: "/leads?generate=1", cta: "Find leads" },
          { icon: BarChart3, title: "Launch sequences", body: "Generate personalized AI emails and automate follow-ups.", href: "/campaigns?new=1", cta: "Create campaign" },
          { icon: Bot, title: "Let Dottie work", body: "Turn replies into meetings and recover stalled deals.", href: "/dottie", cta: "Open Dottie" },
        ].map((item) => (
          <Card key={item.title} className="p-5">
            <item.icon className="h-5 w-5 text-ink-600" />
            <h3 className="mt-3 text-sm font-bold text-slate-900">{item.title}</h3>
            <p className="mt-1 text-xs leading-relaxed text-slate-500">{item.body}</p>
            <Link href={item.href} className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-ink-600 hover:underline">{item.cta}<ArrowRight className="h-3 w-3" /></Link>
          </Card>
        ))}
      </div>
    </div>
  );
}
