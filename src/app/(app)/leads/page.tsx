"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowUpRight, Building2, Check, ChevronDown, Download, FileText, Filter, Mail, MoreHorizontal,
  Plus, Search, Sparkles, Trash2, Upload, UserPlus, Users, WandSparkles, X,
} from "lucide-react";
import { apiFetch, del, patch, post } from "@/lib/client/api";
import { useToast } from "@/components/ui/toast";
import { Badge, Button, Card, EmptyState, Input, Modal, SectionHeader, Select, Skeleton, Textarea } from "@/components/ui/primitives";
import type { Activity, EmailLog, Lead, Profile, StoredFile } from "@/lib/types";
import { LEAD_STATUSES } from "@/lib/config";
import { cn, downloadCsv, formatDate, formatRelative } from "@/lib/utils";

type Detail = { lead: Lead; emails: EmailLog[]; files: StoredFile[]; activities: Activity[] };

export default function LeadsPage() {
  const router = useRouter();
  const { toast } = useToast();
  const [leads, setLeads] = useState<Lead[]>([]);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("all");
  const [source, setSource] = useState("all");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [modal, setModal] = useState<null | "generate" | "add" | "import" | "detail">(null);
  const [detail, setDetail] = useState<Detail | null>(null);
  const [busy, setBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const [bulkStatus, setBulkStatus] = useState("contacted");

  const [gen, setGen] = useState({ titles: "", locations: "", industries: "", keywords: "", limit: 10 });
  const [newLead, setNewLead] = useState({ name: "", title: "", company: "", email: "", phone: "", linkedinUrl: "", location: "", industry: "" });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (search) params.set("search", search);
      if (status !== "all") params.set("status", status);
      if (source !== "all") params.set("source", source);
      const result = await apiFetch<{ leads: Lead[] }>(`/api/leads?${params}`);
      setLeads(result.leads);
    } catch (error) {
      toast("Could not load leads", error instanceof Error ? error.message : undefined, "error");
    } finally { setLoading(false); }
  }, [search, status, source, toast]);

  useEffect(() => {
    void apiFetch<{ profile: Profile | null }>("/api/settings").then((result) => {
      setProfile(result.profile);
      if (result.profile) setGen((current) => ({ ...current, titles: (result.profile?.icp?.titles || []).join(", "), locations: (result.profile?.icp?.locations || []).join(", "), industries: (result.profile?.icp?.industries || []).join(", ") }));
    }).catch(() => undefined);
  }, []);
  useEffect(() => { const timer = setTimeout(() => void load(), 250); return () => clearTimeout(timer); }, [load]);
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("generate") === "1") setModal("generate");
  }, []);

  const sources = useMemo(() => [...new Set(leads.map((lead) => lead.source))], [leads]);
  const filtered = leads;

  async function openDetail(id: string) {
    setModal("detail"); setDetail(null);
    try { setDetail(await apiFetch<Detail>(`/api/leads/${id}`)); }
    catch (error) { toast("Could not open lead", error instanceof Error ? error.message : undefined, "error"); setModal(null); }
  }

  async function generate() {
    setBusy(true);
    try {
      const result = await post<{ generated: number }>("/api/leads", {
        mode: "generate",
        titles: gen.titles.split(",").map((item) => item.trim()).filter(Boolean),
        locations: gen.locations.split(",").map((item) => item.trim()).filter(Boolean),
        industries: gen.industries.split(",").map((item) => item.trim()).filter(Boolean),
        keywords: gen.keywords || undefined,
        limit: Number(gen.limit) || 10,
        autoScore: true,
      });
      toast(`${result.generated} leads added`, "Review and enrich them before outreach.", "success");
      setModal(null); await load();
    } catch (error) { toast("Lead generation failed", error instanceof Error ? error.message : undefined, "error"); }
    finally { setBusy(false); }
  }

  async function addLead() {
    if (!newLead.name.trim()) { toast("Name is required", undefined, "error"); return; }
    setBusy(true);
    try {
      await post("/api/leads", newLead);
      toast("Lead added", undefined, "success"); setModal(null); setNewLead({ name: "", title: "", company: "", email: "", phone: "", linkedinUrl: "", location: "", industry: "" }); await load();
    } catch (error) { toast("Could not add lead", error instanceof Error ? error.message : undefined, "error"); }
    finally { setBusy(false); }
  }

  async function importCsv(file: File) {
    setBusy(true);
    try {
      const text = await file.text();
      const result = await post<{ imported: number }>("/api/leads", { mode: "import", csv: text });
      toast(`${result.imported} leads imported`, undefined, "success"); setModal(null); await load();
    } catch (error) { toast("Import failed", error instanceof Error ? error.message : undefined, "error"); }
    finally { setBusy(false); if (fileRef.current) fileRef.current.value = ""; }
  }

  async function bulk(action: "delete" | "status" | "enrich" | "score") {
    if (!selected.size) return;
    if (action === "delete" && !confirm(`Delete ${selected.size} lead(s)? This cannot be undone.`)) return;
    setBusy(true);
    try {
      const result = await post<{ affected: number }>("/api/leads/bulk", { ids: [...selected], action, status: bulkStatus });
      toast(`${result.affected} lead(s) updated`, undefined, "success");
      setSelected(new Set()); await load();
      if (modal === "detail" && detail && selected.has(detail.lead.id)) setModal(null);
    } catch (error) { toast("Bulk action failed", error instanceof Error ? error.message : undefined, "error"); }
    finally { setBusy(false); }
  }

  async function scoreOne(id: string) {
    setBusy(true);
    try {
      const result = await post<{ affected: number }>("/api/leads/bulk", { ids: [id], action: "score" });
      if (!result.affected) throw new Error("AI scoring is unavailable right now.");
      const refreshed = await apiFetch<Detail>(`/api/leads/${id}`);
      setDetail(refreshed); await load(); toast("Lead scored", undefined, "success");
    } catch (error) { toast("AI scoring failed", error instanceof Error ? error.message : undefined, "error"); }
    finally { setBusy(false); }
  }

  async function enrich(id: string) {
    setBusy(true);
    try {
      const result = await post<{ lead: Lead }>(`/api/leads/${id}/enrich`);
      toast("Lead enriched", "Contact data and AI score updated.", "success");
      if (detail?.lead.id === id) setDetail({ ...detail, lead: result.lead });
      await load();
    } catch (error) { toast("Enrichment failed", error instanceof Error ? error.message : undefined, "error"); }
    finally { setBusy(false); }
  }

  async function saveLead(changes: Partial<Lead>) {
    if (!detail) return;
    setBusy(true);
    try {
      const result = await patch<{ lead: Lead }>(`/api/leads/${detail.lead.id}`, changes);
      setDetail({ ...detail, lead: result.lead }); await load(); toast("Lead saved", undefined, "success");
    } catch (error) { toast("Could not save lead", error instanceof Error ? error.message : undefined, "error"); }
    finally { setBusy(false); }
  }

  async function upload(file: File) {
    if (!detail) return;
    setBusy(true);
    try {
      const form = new FormData(); form.append("file", file); form.append("leadId", detail.lead.id);
      const result = await apiFetch<{ file: StoredFile }>("/api/files", { method: "POST", body: form });
      setDetail({ ...detail, files: [result.file, ...detail.files] }); toast("File uploaded", undefined, "success");
    } catch (error) { toast("Upload failed", error instanceof Error ? error.message : undefined, "error"); }
    finally { setBusy(false); }
  }

  async function removeFile(file: StoredFile) {
    try {
      await del(`/api/files/${file.id}`);
      if (detail) setDetail({ ...detail, files: detail.files.filter((item) => item.id !== file.id) });
    } catch (error) { toast("Delete failed", error instanceof Error ? error.message : undefined, "error"); }
  }

  function toggle(id: string) {
    setSelected((current) => { const next = new Set(current); if (next.has(id)) next.delete(id); else next.add(id); return next; });
  }

  const statusTone = (value: string) => value === "replied" || value === "meeting" || value === "qualified" ? "green" : value === "disqualified" ? "rose" : value === "contacted" ? "blue" : "slate";

  return (
    <div>
      <SectionHeader
        title="Leads"
        description="Find, enrich and manage every prospect in one secure CRM."
        action={<div className="flex flex-wrap gap-2"><Button variant="secondary" onClick={() => setModal("import")}><Upload className="h-4 w-4" />Import CSV</Button><Button variant="secondary" onClick={() => setModal("add")}><UserPlus className="h-4 w-4" />Add lead</Button><Button onClick={() => setModal("generate")}><Sparkles className="h-4 w-4" />Find leads</Button></div>}
      />

      <Card className="mb-4 p-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative min-w-[220px] flex-1"><Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" /><Input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search name, company, email…" className="pl-9" /></div>
          <Select value={status} onChange={(event) => setStatus(event.target.value)} className="w-auto min-w-[140px]"><option value="all">All statuses</option>{LEAD_STATUSES.map((item) => <option key={item} value={item}>{item}</option>)}</Select>
          <Select value={source} onChange={(event) => setSource(event.target.value)} className="w-auto min-w-[130px]"><option value="all">All sources</option>{sources.map((item) => <option key={item} value={item}>{item}</option>)}</Select>
          <Button variant="secondary" size="sm" onClick={() => downloadCsv("connector-leads.csv", filtered.map((lead) => ({ Name: lead.name, Title: lead.title, Company: lead.company, Email: lead.email, Phone: lead.phone, Status: lead.status, Score: lead.score, Source: lead.source })))}><Download className="h-4 w-4" />Export</Button>
        </div>
        {selected.size > 0 && (
          <div className="mt-3 flex flex-wrap items-center gap-2 rounded-xl bg-ink-50 p-2">
            <span className="px-2 text-xs font-semibold text-ink-700">{selected.size} selected</span>
            <Select value={bulkStatus} onChange={(event) => setBulkStatus(event.target.value)} className="w-auto py-1.5 text-xs">{LEAD_STATUSES.map((item) => <option key={item} value={item}>{item}</option>)}</Select>
            <Button size="sm" variant="secondary" loading={busy} onClick={() => void bulk("status")}><Check className="h-3.5 w-3.5" />Set status</Button>
            <Button size="sm" variant="secondary" loading={busy} onClick={() => void bulk("enrich")}><Sparkles className="h-3.5 w-3.5" />Enrich</Button>
            <Button size="sm" variant="secondary" loading={busy} onClick={() => void bulk("score")}><WandSparkles className="h-3.5 w-3.5" />AI score</Button>
            <Button size="sm" variant="danger" loading={busy} onClick={() => void bulk("delete")}><Trash2 className="h-3.5 w-3.5" />Delete</Button>
            <button className="ml-auto px-2 text-xs text-slate-500 hover:text-slate-900" onClick={() => setSelected(new Set())}>Clear</button>
          </div>
        )}
      </Card>

      <Card className="overflow-hidden">
        {loading ? <div className="space-y-2 p-5">{Array.from({ length: 6 }).map((_, index) => <Skeleton key={index} className="h-12" />)}</div> : filtered.length === 0 ? (
          <div className="p-5"><EmptyState icon={<Users className="h-5 w-5" />} title="No leads found" description="Adjust your filters or find new prospects with Apollo." action={<Button onClick={() => setModal("generate")}><Sparkles className="h-4 w-4" />Find leads</Button>} /></div>
        ) : (
          <div className="table-wrap scrollbar-thin">
            <table className="table">
              <thead><tr><th className="w-10"><input type="checkbox" checked={selected.size === filtered.length && filtered.length > 0} onChange={(event) => setSelected(event.target.checked ? new Set(filtered.map((lead) => lead.id)) : new Set())} /></th><th>Lead</th><th>Company</th><th>Status</th><th>Score</th><th>Source</th><th>Last activity</th><th className="w-12" /></tr></thead>
              <tbody>
                {filtered.map((lead) => (
                  <tr key={lead.id} className="cursor-pointer" onClick={() => void openDetail(lead.id)}>
                    <td onClick={(event) => event.stopPropagation()}><input type="checkbox" checked={selected.has(lead.id)} onChange={() => toggle(lead.id)} /></td>
                    <td><div className="flex items-center gap-3"><span className="flex h-9 w-9 items-center justify-center rounded-xl bg-ink-50 text-xs font-bold text-ink-700">{lead.name.split(" ").map((part) => part[0]).slice(0, 2).join("")}</span><div><p className="font-semibold text-slate-900">{lead.name}</p><p className="text-xs text-slate-500">{lead.title || "—"}</p></div></div></td>
                    <td><p className="font-medium">{lead.company || "—"}</p><p className="text-xs text-slate-500">{lead.email || "No email"}</p></td>
                    <td><Badge tone={statusTone(lead.status) as "slate"}>{lead.status}</Badge></td>
                    <td><div className="flex items-center gap-2"><div className="h-1.5 w-14 overflow-hidden rounded-full bg-slate-100"><div className={cn("h-full rounded-full", (lead.score || 0) >= 75 ? "bg-emerald-500" : (lead.score || 0) >= 50 ? "bg-amber-500" : "bg-slate-400")} style={{ width: `${lead.score || 0}%` }} /></div><span className="text-xs font-semibold">{lead.score ?? "—"}</span></div></td>
                    <td><Badge tone={lead.provider === "local_simulation" ? "amber" : "slate"}>{lead.source}</Badge></td>
                    <td className="text-xs text-slate-500">{formatRelative(lead.lastContactedAt || lead.createdAt)}</td>
                    <td><MoreHorizontal className="h-4 w-4 text-slate-400" /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* Generate */}
      <Modal open={modal === "generate"} onClose={() => setModal(null)} title="Find new leads" description="Search Apollo for prospects matching your ideal customer profile." className="max-w-2xl">
        <div className="grid gap-4 sm:grid-cols-2">
          <div><label className="label">Job titles</label><Input value={gen.titles} onChange={(event) => setGen({ ...gen, titles: event.target.value })} placeholder="VP Sales, Head of RevOps" /></div>
          <div><label className="label">Locations</label><Input value={gen.locations} onChange={(event) => setGen({ ...gen, locations: event.target.value })} placeholder="United States, Canada" /></div>
          <div><label className="label">Industries</label><Input value={gen.industries} onChange={(event) => setGen({ ...gen, industries: event.target.value })} placeholder="SaaS, Fintech" /></div>
          <div><label className="label">Company size</label><Input type="number" value={gen.limit} onChange={(event) => setGen({ ...gen, limit: Number(event.target.value) })} min={1} max={100} /></div>
          <div className="sm:col-span-2"><label className="label">Keywords / domains</label><Input value={gen.keywords} onChange={(event) => setGen({ ...gen, keywords: event.target.value })} placeholder="revenue operations, .io" /></div>
        </div>
        <p className="mt-4 rounded-xl bg-slate-50 p-3 text-xs text-slate-500">Leads are stored in your private workspace and scored with AI. Provider status is shown in Integrations.</p>
        <div className="mt-5 flex justify-end gap-2"><Button variant="secondary" onClick={() => setModal(null)}>Cancel</Button><Button loading={busy} onClick={() => void generate()}><Sparkles className="h-4 w-4" />Generate leads</Button></div>
      </Modal>

      {/* Add */}
      <Modal open={modal === "add"} onClose={() => setModal(null)} title="Add a lead" description="Manually create a prospect in your CRM.">
        <div className="grid gap-4 sm:grid-cols-2">
          {([["name", "Full name"], ["title", "Job title"], ["company", "Company"], ["email", "Email"], ["phone", "Phone"], ["linkedinUrl", "LinkedIn URL"], ["location", "Location"], ["industry", "Industry"]] as const).map(([key, label]) => (
            <div key={key} className={key === "name" ? "sm:col-span-2" : ""}><label className="label">{label}</label><Input value={newLead[key]} onChange={(event) => setNewLead({ ...newLead, [key]: event.target.value })} type={key === "email" ? "email" : "text"} /></div>
          ))}
        </div>
        <div className="mt-5 flex justify-end gap-2"><Button variant="secondary" onClick={() => setModal(null)}>Cancel</Button><Button loading={busy} onClick={() => void addLead()}>Add lead</Button></div>
      </Modal>

      {/* Import */}
      <Modal open={modal === "import"} onClose={() => setModal(null)} title="Import leads from CSV" description="Columns: name, title, company, email, phone, location, industry, linkedin_url.">
        <button onClick={() => fileRef.current?.click()} className="flex w-full flex-col items-center justify-center rounded-2xl border-2 border-dashed border-slate-200 bg-slate-50 px-5 py-10 text-center hover:border-ink-300"><Upload className="h-6 w-6 text-ink-500" /><span className="mt-2 text-sm font-semibold text-slate-700">Choose a CSV file</span><span className="text-xs text-slate-500">10 MB maximum</span></button>
        <input ref={fileRef} type="file" accept=".csv,text/csv" className="hidden" onChange={(event) => { const file = event.target.files?.[0]; if (file) void importCsv(file); }} />
      </Modal>

      {/* Detail */}
      <Modal open={modal === "detail"} onClose={() => { setModal(null); setDetail(null); }} title={detail?.lead.name || "Lead details"} description={detail?.lead.company ? `${detail.lead.title || ""} at ${detail.lead.company}` : undefined} className="max-w-3xl">
        {!detail ? <div className="space-y-3">{[1, 2, 3].map((item) => <Skeleton key={item} className="h-16" />)}</div> : (
          <div>
            <div className="flex flex-wrap gap-2"><Badge tone={statusTone(detail.lead.status) as "slate"}>{detail.lead.status}</Badge><Badge tone="indigo">Score {detail.lead.score ?? "—"}</Badge><Badge tone="slate">{detail.lead.source}</Badge>{detail.lead.email && <a href={`mailto:${detail.lead.email}`} className="badge bg-slate-100 text-slate-600"><Mail className="h-3 w-3" />{detail.lead.email}</a>}</div>
            {detail.lead.insight && <div className="mt-4 rounded-xl border border-ink-100 bg-ink-50 p-3 text-sm text-ink-800"><Sparkles className="mr-1 inline h-4 w-4" />{detail.lead.insight}</div>}
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <div><label className="label">Status</label><Select value={detail.lead.status} onChange={(event) => void saveLead({ status: event.target.value })}>{LEAD_STATUSES.map((item) => <option key={item}>{item}</option>)}</Select></div>
              <div><label className="label">Email</label><Input value={detail.lead.email || ""} onChange={(event) => setDetail({ ...detail, lead: { ...detail.lead, email: event.target.value } })} onBlur={() => void saveLead({ email: detail.lead.email })} /></div>
              <div><label className="label">Phone</label><Input value={detail.lead.phone || ""} onChange={(event) => setDetail({ ...detail, lead: { ...detail.lead, phone: event.target.value } })} onBlur={() => void saveLead({ phone: detail.lead.phone })} /></div>
              <div><label className="label">LinkedIn</label><Input value={detail.lead.linkedinUrl || ""} onChange={(event) => setDetail({ ...detail, lead: { ...detail.lead, linkedinUrl: event.target.value } })} onBlur={() => void saveLead({ linkedinUrl: detail.lead.linkedinUrl })} /></div>
            </div>
            <div className="mt-4 flex flex-wrap gap-2"><Button variant="secondary" size="sm" loading={busy} onClick={() => void enrich(detail.lead.id)}><Sparkles className="h-4 w-4" />Enrich with Apollo</Button><Button variant="secondary" size="sm" onClick={() => { setModal(null); router.push(`/campaigns?new=1&leadId=${detail.lead.id}`); }}><WandSparkles className="h-4 w-4" />Generate email sequence</Button><Button variant="secondary" size="sm" loading={busy} onClick={() => void scoreOne(detail.lead.id)}>AI score</Button></div>
            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <div><h3 className="mb-2 text-sm font-bold">Email history</h3><div className="max-h-48 space-y-2 overflow-y-auto scrollbar-thin">{detail.emails.length ? detail.emails.map((email) => <div key={email.id} className="rounded-xl border border-slate-100 p-3"><p className="text-xs font-semibold">{email.subject}</p><p className="mt-1 text-[11px] text-slate-500">{formatDate(email.sentAt, true)} · {email.provider}</p></div>) : <p className="text-xs text-slate-500">No emails yet.</p>}</div></div>
              <div><h3 className="mb-2 text-sm font-bold">Files</h3><div className="max-h-48 space-y-2 overflow-y-auto scrollbar-thin">{detail.files.map((file) => <div key={file.id} className="flex items-center gap-2 rounded-xl border border-slate-100 p-2"><FileText className="h-4 w-4 text-ink-500" /><a href={`/api/files/download?path=${encodeURIComponent(file.path)}`} className="min-w-0 flex-1 truncate text-xs font-medium hover:underline">{file.name}</a><button onClick={() => void removeFile(file)} className="text-slate-400 hover:text-rose-600"><X className="h-3.5 w-3.5" /></button></div>)}<label className="mt-2 flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-slate-200 py-2 text-xs font-semibold text-ink-600 hover:bg-slate-50"><Upload className="h-3.5 w-3.5" />Upload file<input type="file" className="hidden" onChange={(event) => { const file = event.target.files?.[0]; if (file) void upload(file); }} /></label></div></div>
            </div>
            <div className="mt-4 border-t border-slate-100 pt-4"><h3 className="mb-2 text-sm font-bold">Activity</h3><div className="space-y-1">{detail.activities.slice(0, 5).map((item) => <div key={item.id} className="flex items-center gap-2 text-xs text-slate-600"><span className="h-1.5 w-1.5 rounded-full bg-ink-400" />{item.summary}<span className="ml-auto text-slate-400">{formatRelative(item.createdAt)}</span></div>)}</div></div>
            <div className="mt-5 flex justify-end gap-2"><Button variant="secondary" onClick={() => setModal(null)}>Close</Button><Button variant="danger" onClick={async () => { if (!confirm("Delete this lead?")) return; await del(`/api/leads/${detail.lead.id}`); setModal(null); await load(); }}><Trash2 className="h-4 w-4" />Delete</Button></div>
          </div>
        )}
      </Modal>
    </div>
  );
}
