"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Activity, ArrowRight, BarChart3, CalendarCheck, Download, Mail, Reply, Target, Users, Zap,
} from "lucide-react";
import {
  Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Legend, Pie, PieChart,
  ResponsiveContainer, Tooltip, XAxis, YAxis,
} from "recharts";
import { apiFetch } from "@/lib/client/api";
import { Badge, Button, Card, EmptyState, SectionHeader, Skeleton } from "@/components/ui/primitives";
import { useToast } from "@/components/ui/toast";
import { badgeTone } from "@/components/pages/shared";
import type { Analytics } from "@/lib/types";
import { downloadCsv, formatNumber, formatRelative, safeError, titleCase } from "@/lib/utils";

const SOURCE_COLORS = ["#6366f1", "#10b981", "#f59e0b", "#8b5cf6", "#0ea5e9", "#f43f5e"];

export default function AnalyticsPage() {
  const { toast } = useToast();
  const [analytics, setAnalytics] = useState<Analytics | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    void apiFetch<Analytics>("/api/analytics")
      .then(setAnalytics)
      .catch((error) => toast("Could not load analytics", safeError(error), "error"))
      .finally(() => setLoading(false));
  }, [toast]);

  const csvRows = useMemo(() => {
    if (!analytics) return [];
    const rows: Array<{ Section: string; Name: string; Value: number | string; Detail: string }> = [];
    const t = analytics.totals;
    rows.push(
      { Section: "Totals", Name: "Leads", Value: t.leads, Detail: "" },
      { Section: "Totals", Name: "Active campaigns", Value: t.activeCampaigns, Detail: "" },
      { Section: "Totals", Name: "Emails sent", Value: t.emailsSent, Detail: "" },
      { Section: "Totals", Name: "Replies", Value: t.replies, Detail: "" },
      { Section: "Totals", Name: "Meetings", Value: t.meetings, Detail: "" },
      { Section: "Totals", Name: "Reply rate", Value: `${t.replyRate}%`, Detail: "" },
      { Section: "Totals", Name: "Positive reply rate", Value: `${t.positiveReplyRate}%`, Detail: "" },
      { Section: "Totals", Name: "Avg lead score", Value: t.avgLeadScore, Detail: "" },
    );
    for (const item of analytics.trend) {
      rows.push({ Section: "Trend", Name: item.date, Value: item.emails, Detail: `replies: ${item.replies}; meetings: ${item.meetings}` });
    }
    for (const item of analytics.funnel) rows.push({ Section: "Funnel", Name: item.stage, Value: item.count, Detail: "" });
    for (const item of analytics.sources) rows.push({ Section: "Sources", Name: item.name, Value: item.count, Detail: "" });
    for (const item of analytics.campaigns) {
      rows.push({ Section: "Campaigns", Name: item.name, Value: item.replies, Detail: `sent: ${item.sent}; enrolled: ${item.enrolled}; status: ${item.status}` });
    }
    return rows;
  }, [analytics]);

  function downloadAnalytics() {
    if (!csvRows.length) return;
    downloadCsv("connector-analytics.csv", csvRows);
    toast("CSV downloaded", "Live analytics exported to your device.", "success");
  }

  const kpis = [
    { label: "Total leads", value: formatNumber(analytics?.totals.leads || 0), hint: "Across all sources", icon: Users, tone: "bg-indigo-50 text-indigo-600" },
    { label: "Active campaigns", value: formatNumber(analytics?.totals.activeCampaigns || 0), hint: "Currently sending", icon: Target, tone: "bg-violet-50 text-violet-600" },
    { label: "Emails sent", value: formatNumber(analytics?.totals.emailsSent || 0), hint: "Delivered outbound", icon: Mail, tone: "bg-sky-50 text-sky-600" },
    { label: "Replies", value: formatNumber(analytics?.totals.replies || 0), hint: `${analytics?.totals.replyRate || 0}% reply rate`, icon: Reply, tone: "bg-emerald-50 text-emerald-600" },
    { label: "Meetings", value: formatNumber(analytics?.totals.meetings || 0), hint: "Booked calls", icon: CalendarCheck, tone: "bg-amber-50 text-amber-600" },
    { label: "Positive replies", value: `${analytics?.totals.positiveReplyRate || 0}%`, hint: "Of all replies", icon: Zap, tone: "bg-teal-50 text-teal-600" },
    { label: "Avg lead score", value: formatNumber(analytics?.totals.avgLeadScore || 0), hint: "AI scoring", icon: BarChart3, tone: "bg-purple-50 text-purple-600" },
    { label: "Activities", value: formatNumber(analytics?.recentActivity.length || 0), hint: "Latest events", icon: Activity, tone: "bg-slate-100 text-slate-600" },
  ];

  return (
    <div>
      <SectionHeader
        title="Analytics"
        description="A live view of pipeline performance, engagement and what Dottie is seeing."
        action={
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" onClick={downloadAnalytics} disabled={!analytics}><Download className="h-4 w-4" /> Download CSV</Button>
            <Link href="/reports" className="btn-primary">Reports <ArrowRight className="h-4 w-4" /></Link>
          </div>
        }
      />

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {kpis.map((kpi) => (
          <Card key={kpi.label} className="p-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{kpi.label}</p>
                {loading ? <Skeleton className="mt-2 h-8 w-20" /> : <p className="mt-2 text-2xl font-bold tracking-tight text-slate-950">{kpi.value}</p>}
                <p className="mt-1 text-[11px] text-slate-400">{kpi.hint}</p>
              </div>
              <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${kpi.tone}`}><kpi.icon className="h-4.5 w-4.5" /></span>
            </div>
          </Card>
        ))}
      </div>

      <div className="mt-5 grid gap-5 xl:grid-cols-[1.6fr_1fr]">
        <Card className="p-5 sm:p-6">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-slate-900">Engagement trend</h2>
              <p className="text-xs text-slate-500">Emails, replies and meetings over the last 14 days</p>
            </div>
            <Badge tone="indigo">Live</Badge>
          </div>
          {loading || !analytics ? <Skeleton className="h-64" /> : analytics.trend.length ? (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={analytics.trend} margin={{ top: 5, right: 8, left: -22, bottom: 0 }}>
                  <defs>
                    <linearGradient id="analytics-emails" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#6366f1" stopOpacity={0.35} />
                      <stop offset="100%" stopColor="#6366f1" stopOpacity={0} />
                    </linearGradient>
                    <linearGradient id="analytics-replies" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#10b981" stopOpacity={0.3} />
                      <stop offset="100%" stopColor="#10b981" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid vertical={false} strokeDasharray="3 3" />
                  <XAxis dataKey="date" tickFormatter={(value: string) => value.slice(5)} axisLine={false} tickLine={false} tick={{ fontSize: 11 }} />
                  <YAxis allowDecimals={false} axisLine={false} tickLine={false} tick={{ fontSize: 11 }} />
                  <Tooltip contentStyle={{ borderRadius: 12, border: "1px solid #e8eaf2", fontSize: 12 }} />
                  <Legend iconType="circle" wrapperStyle={{ fontSize: 11 }} />
                  <Area type="monotone" dataKey="emails" name="Emails" stroke="#6366f1" fill="url(#analytics-emails)" strokeWidth={2} />
                  <Area type="monotone" dataKey="replies" name="Replies" stroke="#10b981" fill="url(#analytics-replies)" strokeWidth={2} />
                  <Area type="monotone" dataKey="meetings" name="Meetings" stroke="#f59e0b" fill="transparent" strokeWidth={2} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          ) : <EmptyState icon={<BarChart3 className="h-5 w-5" />} title="No trend data yet" description="Activity will appear here once emails and replies start flowing." />}
        </Card>

        <Card className="p-5 sm:p-6">
          <div className="mb-5">
            <h2 className="text-base font-bold text-slate-900">Lead funnel</h2>
            <p className="text-xs text-slate-500">Distribution by pipeline stage</p>
          </div>
          {loading || !analytics ? <Skeleton className="h-64" /> : analytics.funnel.length ? (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={analytics.funnel} layout="vertical" margin={{ top: 4, right: 12, left: 8, bottom: 4 }}>
                  <CartesianGrid horizontal={false} strokeDasharray="3 3" />
                  <XAxis type="number" allowDecimals={false} axisLine={false} tickLine={false} tick={{ fontSize: 11 }} />
                  <YAxis type="category" dataKey="stage" width={88} axisLine={false} tickLine={false} tick={{ fontSize: 11 }} />
                  <Tooltip contentStyle={{ borderRadius: 12, border: "1px solid #e8eaf2", fontSize: 12 }} cursor={{ fill: "#f1f5f9" }} />
                  <Bar dataKey="count" name="Leads" fill="#6366f1" radius={[0, 6, 6, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : <EmptyState icon={<Users className="h-5 w-5" />} title="No funnel data" description="Add leads to see how they move through your pipeline." />}
        </Card>
      </div>

      <div className="mt-5 grid gap-5 xl:grid-cols-[1fr_1.4fr]">
        <Card className="p-5 sm:p-6">
          <div className="mb-5">
            <h2 className="text-base font-bold text-slate-900">Lead sources</h2>
            <p className="text-xs text-slate-500">Where your pipeline comes from</p>
          </div>
          {loading || !analytics ? <Skeleton className="h-64" /> : analytics.sources.length ? (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={analytics.sources} dataKey="count" nameKey="name" cx="50%" cy="45%" outerRadius={78} label={({ name, percent }) => `${name} ${Math.round((percent || 0) * 100)}%`} labelLine={false}>
                    {analytics.sources.map((source, index) => (
                      <Cell key={`${source.name}-${index}`} fill={SOURCE_COLORS[index % SOURCE_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip contentStyle={{ borderRadius: 12, border: "1px solid #e8eaf2", fontSize: 12 }} />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          ) : <EmptyState icon={<Target className="h-5 w-5" />} title="No sources yet" description="Source breakdown appears after leads are added." />}
        </Card>

        <Card className="overflow-hidden">
          <div className="border-b border-slate-100 px-5 py-4">
            <h2 className="text-base font-bold text-slate-900">Campaign performance</h2>
            <p className="text-xs text-slate-500">Replies and volume by campaign</p>
          </div>
          {loading || !analytics ? (
            <div className="space-y-2 p-5"><Skeleton className="h-5 w-full" /><Skeleton className="h-5 w-full" /><Skeleton className="h-5 w-full" /></div>
          ) : analytics.campaigns.length ? (
            <div className="scrollbar-thin overflow-x-auto">
              <table className="w-full min-w-[540px] text-left text-sm">
                <thead className="bg-slate-50 text-[11px] uppercase tracking-wide text-slate-500">
                  <tr>
                    <th className="px-5 py-3 font-semibold">Campaign</th>
                    <th className="px-3 py-3 font-semibold">Status</th>
                    <th className="px-3 py-3 text-right font-semibold">Enrolled</th>
                    <th className="px-3 py-3 text-right font-semibold">Sent</th>
                    <th className="px-3 py-3 text-right font-semibold">Replies</th>
                    <th className="px-5 py-3 text-right font-semibold">Reply rate</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {analytics.campaigns.map((campaign) => (
                    <tr key={campaign.id} className="hover:bg-slate-50/60">
                      <td className="max-w-[220px] truncate px-5 py-3 font-medium text-slate-800">{campaign.name}</td>
                      <td className="px-3 py-3"><Badge tone={badgeTone(campaign.status)}>{titleCase(campaign.status)}</Badge></td>
                      <td className="px-3 py-3 text-right text-slate-600">{campaign.enrolled}</td>
                      <td className="px-3 py-3 text-right text-slate-600">{campaign.sent}</td>
                      <td className="px-3 py-3 text-right text-slate-600">{campaign.replies}</td>
                      <td className="px-5 py-3 text-right font-semibold text-slate-900">{campaign.sent ? Math.round((campaign.replies / campaign.sent) * 100) : 0}%</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="p-5"><EmptyState icon={<Target className="h-5 w-5" />} title="No campaigns yet" description="Create a campaign to track outreach performance here." action={<Link href="/campaigns" className="btn-primary">Go to Campaigns</Link>} /></div>
          )}
        </Card>
      </div>

      <Card className="mt-5 p-5 sm:p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-slate-900">Recent activity</h2>
            <p className="text-xs text-slate-500">The latest events across your workspace</p>
          </div>
          <Link href="/reports" className="text-xs font-semibold text-ink-600 hover:underline">Build a report →</Link>
        </div>
        {loading ? (
          <div className="space-y-2"><Skeleton className="h-10 w-full" /><Skeleton className="h-10 w-full" /><Skeleton className="h-10 w-full" /></div>
        ) : analytics?.recentActivity.length ? (
          <div className="divide-y divide-slate-100">
            {analytics.recentActivity.slice(0, 12).map((item) => (
              <div key={item.id} className="flex items-start gap-3 py-3">
                <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-ink-50 text-ink-600"><Activity className="h-3.5 w-3.5" /></span>
                <div className="min-w-0 flex-1">
                  <p className="text-sm text-slate-700">{item.summary}</p>
                  <p className="mt-0.5 text-[11px] text-slate-400">{formatRelative(item.createdAt)}</p>
                </div>
                <Badge tone={badgeTone(item.type)}>{titleCase(item.type)}</Badge>
              </div>
            ))}
          </div>
        ) : <EmptyState icon={<Activity className="h-5 w-5" />} title="No activity yet" description="Lead generation, campaigns and replies will show up here." />}
      </Card>
    </div>
  );
}
