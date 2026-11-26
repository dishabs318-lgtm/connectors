"use client";

import { useCallback, useEffect, useState } from "react";
import { Activity, Download, FileBarChart, FileText, Plus, RefreshCw } from "lucide-react";
import { apiFetch, post } from "@/lib/client/api";
import { Badge, Button, Card, EmptyState, Input, Modal, SectionHeader, Select, Skeleton } from "@/components/ui/primitives";
import { useToast } from "@/components/ui/toast";
import { badgeTone } from "@/components/pages/shared";
import type { Analytics, Report } from "@/lib/types";
import { downloadCsv, formatDate, safeError, titleCase } from "@/lib/utils";

type ReportType = "pipeline" | "campaign" | "activity" | "custom";

interface Preview {
  report: Report;
  rows: Array<Record<string, unknown>>;
}

export default function ReportsPage() {
  const { toast } = useToast();
  const [reports, setReports] = useState<Report[]>([]);
  const [analytics, setAnalytics] = useState<Analytics | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [name, setName] = useState("");
  const [type, setType] = useState<ReportType>("pipeline");
  const [creating, setCreating] = useState(false);
  const [preview, setPreview] = useState<Preview | null>(null);

  const load = useCallback(async () => {
    const [reportData, analyticsData] = await Promise.all([
      apiFetch<{ reports: Report[] }>("/api/reports"),
      apiFetch<Analytics>("/api/analytics"),
    ]);
    setReports(reportData.reports);
    setAnalytics(analyticsData);
  }, []);

  useEffect(() => {
    void load()
      .catch((error) => toast("Could not load reports", safeError(error), "error"))
      .finally(() => setLoading(false));
  }, [load, toast]);

  async function refresh() {
    setRefreshing(true);
    try {
      await load();
      toast("Reports refreshed", undefined, "success");
    } catch (error) {
      toast("Could not refresh reports", safeError(error), "error");
    } finally {
      setRefreshing(false);
    }
  }

  async function createReport() {
    if (!name.trim()) {
      toast("Name your report", "Give the report a short, recognizable name.", "error");
      return;
    }
    setCreating(true);
    try {
      const result = await post<{ report: Report; rows: Array<Record<string, unknown>> }>("/api/reports", {
        name: name.trim(),
        type,
        filters: {},
      });
      setReports((current) => [result.report, ...current]);
      setPreview({ report: result.report, rows: result.rows || [] });
      setName("");
      setType("pipeline");
      setModalOpen(false);
      toast("Report generated", `${result.report.name} is ready to download.`, "success");
    } catch (error) {
      toast("Could not create report", safeError(error), "error");
    } finally {
      setCreating(false);
    }
  }

  function downloadLiveAnalytics() {
    if (!analytics?.trend.length) {
      toast("Nothing to export", "Live analytics has no trend rows yet.", "info");
      return;
    }
    downloadCsv("connector-live-analytics.csv", analytics.trend.map((item) => ({
      Date: item.date,
      Emails: item.emails,
      Replies: item.replies,
      Meetings: item.meetings,
    })));
    toast("CSV downloaded", "The live trend data was exported.", "success");
  }

  function rowCount(report: Report): number {
    const rows = report.content?.rows;
    return Array.isArray(rows) ? rows.length : 0;
  }

  const previewColumns = preview?.rows.length ? Object.keys(preview.rows[0]) : [];

  return (
    <div>
      <SectionHeader
        title="Reports"
        description="Generate snapshot reports from your pipeline and export them as CSV."
        action={
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" onClick={downloadLiveAnalytics}><Download className="h-4 w-4" /> Download live analytics</Button>
            <Button variant="secondary" onClick={() => void refresh()} loading={refreshing}><RefreshCw className="h-4 w-4" /> Refresh</Button>
            <Button onClick={() => setModalOpen(true)}><Plus className="h-4 w-4" /> New report</Button>
          </div>
        }
      />

      {preview && (
        <Card className="mb-5 border-emerald-200 bg-emerald-50/40 p-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <FileBarChart className="h-4 w-4 text-emerald-600" />
                <h2 className="font-bold text-slate-900">{preview.report.name}</h2>
                <Badge tone={badgeTone(preview.report.type)}>{titleCase(preview.report.type)}</Badge>
              </div>
              <p className="mt-1 text-xs text-slate-500">{preview.rows.length} row(s) generated {formatDate(preview.report.createdAt, true)}</p>
            </div>
            <div className="flex gap-2">
              <a className="btn-primary text-xs" href={`/api/reports/${preview.report.id}/download`} download>
                <Download className="h-3.5 w-3.5" /> Download CSV
              </a>
              <Button variant="ghost" size="sm" onClick={() => setPreview(null)}>Close</Button>
            </div>
          </div>
          {preview.rows.length ? (
            <div className="scrollbar-thin mt-4 overflow-x-auto rounded-xl border border-slate-200 bg-white">
              <table className="w-full min-w-[420px] text-left text-xs">
                <thead className="bg-slate-50 text-[10px] uppercase tracking-wide text-slate-500">
                  <tr>{previewColumns.map((column) => <th key={column} className="px-3 py-2 font-semibold">{column}</th>)}</tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {preview.rows.slice(0, 8).map((row, index) => (
                    <tr key={index}>
                      {previewColumns.map((column) => (
                        <td key={column} className="max-w-[260px] truncate px-3 py-2 text-slate-600">{String(row[column] ?? "—")}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="mt-3 text-xs text-slate-500">This report has no rows. Generate one of another type to capture data.</p>
          )}
        </Card>
      )}

      <div className="grid gap-3 sm:grid-cols-3">
        {[
          { label: "Saved reports", value: reports.length, icon: FileText, tone: "bg-indigo-50 text-indigo-600" },
          { label: "Emails tracked", value: analytics?.totals.emailsSent || 0, icon: Activity, tone: "bg-sky-50 text-sky-600" },
          { label: "Replies tracked", value: analytics?.totals.replies || 0, icon: FileBarChart, tone: "bg-emerald-50 text-emerald-600" },
        ].map((item) => (
          <Card key={item.label} className="flex items-center gap-3 p-4">
            <span className={`flex h-10 w-10 items-center justify-center rounded-xl ${item.tone}`}><item.icon className="h-5 w-5" /></span>
            <div>
              <p className="text-xs font-medium text-slate-500">{item.label}</p>
              {loading ? <Skeleton className="mt-1 h-6 w-10" /> : <p className="text-xl font-bold text-slate-900">{item.value}</p>}
            </div>
          </Card>
        ))}
      </div>

      <div className="mt-5">
        <h2 className="mb-3 text-sm font-bold text-slate-800">Saved reports</h2>
        {loading ? (
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {[0, 1, 2].map((index) => <Card key={index} className="p-5"><Skeleton className="h-5 w-2/3" /><Skeleton className="mt-3 h-3 w-1/2" /><Skeleton className="mt-6 h-9 w-full" /></Card>)}
          </div>
        ) : reports.length ? (
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {reports.map((report) => (
              <Card key={report.id} className="flex flex-col p-5">
                <div className="flex items-start justify-between gap-3">
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-ink-50 text-ink-600"><FileBarChart className="h-5 w-5" /></span>
                  <Badge tone={badgeTone(report.type)}>{titleCase(report.type)}</Badge>
                </div>
                <h3 className="mt-4 truncate font-semibold text-slate-900">{report.name}</h3>
                <p className="mt-1 text-xs text-slate-500">{rowCount(report)} rows · Created {formatDate(report.createdAt)}</p>
                <a className="btn-secondary mt-5 text-xs" href={`/api/reports/${report.id}/download`} download>
                  <Download className="h-3.5 w-3.5" /> Download CSV
                </a>
              </Card>
            ))}
          </div>
        ) : (
          <EmptyState
            icon={<FileBarChart className="h-5 w-5" />}
            title="No reports yet"
            description="Create a report from the current pipeline snapshot and download it as a CSV file."
            action={<Button onClick={() => setModalOpen(true)}><Plus className="h-4 w-4" /> New report</Button>}
          />
        )}
      </div>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Create a report"
        description="Connector captures a snapshot of your current analytics data."
      >
        <div className="space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-600" htmlFor="report-name">Report name</label>
            <Input id="report-name" value={name} onChange={(event) => setName(event.target.value)} placeholder="Weekly pipeline snapshot" maxLength={160} />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-600" htmlFor="report-type">Report type</label>
            <Select id="report-type" value={type} onChange={(event) => setType(event.target.value as ReportType)}>
              <option value="pipeline">Pipeline funnel</option>
              <option value="campaign">Campaign performance</option>
              <option value="activity">Recent activity</option>
              <option value="custom">Custom (pipeline snapshot)</option>
            </Select>
            <p className="mt-2 text-xs text-slate-500">
              {type === "campaign"
                ? "Includes campaign status, enrolled, sent and replies."
                : type === "activity"
                  ? "Includes the latest workspace activity events."
                  : "Includes lead counts by pipeline stage."}
            </p>
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button loading={creating} onClick={() => void createReport()}><Plus className="h-4 w-4" /> Generate report</Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
