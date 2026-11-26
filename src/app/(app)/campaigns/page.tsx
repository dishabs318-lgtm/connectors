"use client";

import { useEffect, useState } from "react";
import {
  Activity, ArrowRight, Copy, Mail, MoreHorizontal, Pause, Play, Plus, Sparkles, Target, Trash2, Users, WandSparkles,
} from "lucide-react";
import { apiFetch, del, patch, post } from "@/lib/client/api";
import { useToast } from "@/components/ui/toast";
import { Badge, Button, Card, EmptyState, Input, Modal, SectionHeader, Select, Skeleton, Textarea } from "@/components/ui/primitives";
import type { Campaign, CampaignStep, EmailLog, Enrollment, Lead } from "@/lib/types";
import { formatDate, formatRelative } from "@/lib/utils";

type Detail = { campaign: Campaign; enrollments: Enrollment[]; emails: EmailLog[] };

type FormState = { name: string; description: string; goal: string; steps: Array<{ subject: string; body: string; delayDays: number }> };

const emptyForm: FormState = { name: "", description: "", goal: "", steps: [{ subject: "", body: "", delayDays: 0 }] };

export default function CampaignsPage() {
  const { toast } = useToast();
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [leads, setLeads] = useState<Lead[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [modal, setModal] = useState<null | "form" | "detail" | "enroll">(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<FormState>(emptyForm);
  const [detail, setDetail] = useState<Detail | null>(null);
  const [enrollCampaign, setEnrollCampaign] = useState<Campaign | null>(null);
  const [selectedLeads, setSelectedLeads] = useState<Set<string>>(new Set());
  const [aiLeadId, setAiLeadId] = useState("");
  const [aiGoal, setAiGoal] = useState("");
  const [aiCount, setAiCount] = useState(3);

  const load = async () => {
    setLoading(true);
    try {
      const [c, l] = await Promise.all([apiFetch<{ campaigns: Campaign[] }>("/api/campaigns"), apiFetch<{ leads: Lead[] }>("/api/leads?limit=300")]);
      setCampaigns(c.campaigns); setLeads(l.leads);
    } catch (error) { toast("Could not load campaigns", error instanceof Error ? error.message : undefined, "error"); }
    finally { setLoading(false); }
  };
  useEffect(() => { void load(); }, []);
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("new") === "1") {
      setEditingId(null); setForm(emptyForm); setModal("form");
      const leadId = params.get("leadId");
      if (leadId) { setAiLeadId(leadId); void generate({ leadId, goal: "", count: 3 }, true); }
    }
  }, []);

  async function generate(options?: { leadId?: string; goal?: string; count?: number }, silent = false) {
    setBusy(true);
    try {
      const result = await post<{ steps: CampaignStep[]; personalizationNote?: string }>("/api/campaigns", {
        mode: "generate",
        leadId: options?.leadId || aiLeadId || undefined,
        goal: options?.goal ?? aiGoal,
        count: options?.count || aiCount,
      });
      setForm((current) => ({
        ...current,
        goal: current.goal || options?.goal || aiGoal || current.goal,
        steps: result.steps.map((step) => ({ subject: step.subject, body: step.body, delayDays: step.delayDays })),
      }));
      if (!silent) toast("Sequence generated", result.personalizationNote || "Review and edit the steps before saving.", "success");
    } catch (error) { toast("AI generation failed", error instanceof Error ? error.message : undefined, "error"); }
    finally { setBusy(false); }
  }

  function openForm(campaign?: Campaign) {
    setEditingId(campaign?.id || null);
    setForm(campaign ? { name: campaign.name, description: campaign.description, goal: campaign.goal, steps: campaign.steps.map((s) => ({ subject: s.subject, body: s.body, delayDays: s.delayDays })) } : emptyForm);
    setModal("form");
  }

  async function save() {
    if (!form.name.trim()) { toast("Campaign name is required", undefined, "error"); return; }
    if (!form.steps.length || form.steps.some((step) => !step.subject.trim() || !step.body.trim())) { toast("Every step needs a subject and body", undefined, "error"); return; }
    setBusy(true);
    try {
      const payload = { ...form, status: "draft" as const, settings: {}, steps: form.steps.map((step, index) => ({ ...step, stepOrder: index, channel: "email" })) };
      if (editingId) await patch(`/api/campaigns/${editingId}`, payload);
      else await post("/api/campaigns", payload);
      toast(editingId ? "Campaign updated" : "Campaign created", undefined, "success");
      setModal(null); await load();
    } catch (error) { toast("Could not save campaign", error instanceof Error ? error.message : undefined, "error"); }
    finally { setBusy(false); }
  }

  async function setStatus(id: string, status: "active" | "paused" | "draft") {
    setBusy(true);
    try {
      await post(`/api/campaigns/${id}/status`, { status });
      toast(`Campaign ${status}`, undefined, "success"); await load();
      if (modal === "detail") setDetail(await apiFetch<Detail>(`/api/campaigns/${id}`));
    } catch (error) { toast("Status change failed", error instanceof Error ? error.message : undefined, "error"); }
    finally { setBusy(false); }
  }

  async function openDetail(id: string) {
    setModal("detail"); setDetail(null);
    try { setDetail(await apiFetch<Detail>(`/api/campaigns/${id}`)); }
    catch (error) { toast("Could not open campaign", error instanceof Error ? error.message : undefined, "error"); setModal(null); }
  }

  async function enroll() {
    if (!enrollCampaign || !selectedLeads.size) return;
    setBusy(true);
    try {
      const result = await post<{ enrolled: number }>(`/api/campaigns/${enrollCampaign.id}/enroll`, { leadIds: [...selectedLeads] });
      toast(`${result.enrolled} lead(s) enrolled`, "The automation worker will send due steps on schedule.", "success");
      setModal(null); setSelectedLeads(new Set()); await load();
    } catch (error) { toast("Enrollment failed", error instanceof Error ? error.message : undefined, "error"); }
    finally { setBusy(false); }
  }

  async function duplicate(campaign: Campaign) {
    setBusy(true);
    try {
      await post("/api/campaigns", { name: `${campaign.name} (copy)`, description: campaign.description, goal: campaign.goal, status: "draft", settings: campaign.settings, steps: campaign.steps.map((step, index) => ({ subject: step.subject, body: step.body, delayDays: step.delayDays, stepOrder: index, channel: step.channel })) });
      toast("Campaign duplicated", undefined, "success"); await load();
    } catch (error) { toast("Could not duplicate campaign", error instanceof Error ? error.message : undefined, "error"); }
    finally { setBusy(false); }
  }

  async function remove(id: string) {
    if (!confirm("Delete this campaign and its enrollments?")) return;
    try { await del(`/api/campaigns/${id}`); toast("Campaign deleted", undefined, "success"); if (modal === "detail") setModal(null); await load(); }
    catch (error) { toast("Could not delete campaign", error instanceof Error ? error.message : undefined, "error"); }
  }

  const tone = (status: string) => status === "active" ? "green" : status === "paused" ? "amber" : "slate";

  return (
    <div>
      <SectionHeader title="Campaigns" description="Create AI-personalized sequences and automate every follow-up." action={<Button onClick={() => openForm()}><Plus className="h-4 w-4" />New campaign</Button>} />

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="p-5"><div className="flex items-center justify-between"><div><p className="text-xs font-semibold uppercase text-slate-500">Total campaigns</p><p className="mt-2 text-3xl font-bold">{campaigns.length}</p></div><Target className="h-5 w-5 text-ink-500" /></div></Card>
        <Card className="p-5"><div className="flex items-center justify-between"><div><p className="text-xs font-semibold uppercase text-slate-500">Active</p><p className="mt-2 text-3xl font-bold text-emerald-600">{campaigns.filter((c) => c.status === "active").length}</p></div><Play className="h-5 w-5 text-emerald-500" /></div></Card>
        <Card className="p-5"><div className="flex items-center justify-between"><div><p className="text-xs font-semibold uppercase text-slate-500">Leads enrolled</p><p className="mt-2 text-3xl font-bold">{campaigns.reduce((sum, c) => sum + c.enrolledCount, 0)}</p></div><Users className="h-5 w-5 text-violet-500" /></div></Card>
      </div>

      <div className="mt-5 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {loading ? Array.from({ length: 3 }).map((_, index) => <Card key={index} className="p-5"><Skeleton className="h-5 w-40" /><Skeleton className="mt-3 h-16" /><Skeleton className="mt-4 h-9" /></Card>) : campaigns.length === 0 ? (
          <div className="md:col-span-2 xl:col-span-3"><EmptyState icon={<Target className="h-5 w-5" />} title="No campaigns yet" description="Generate an AI sequence, enroll leads and let Connector handle follow-ups." action={<Button onClick={() => openForm()}><Sparkles className="h-4 w-4" />Create your first campaign</Button>} /></div>
        ) : campaigns.map((campaign) => (
          <Card key={campaign.id} className="flex flex-col p-5 transition hover:shadow-lift">
            <div className="flex items-start justify-between gap-2"><Badge tone={tone(campaign.status) as "slate"}>{campaign.status}</Badge><button onClick={() => void remove(campaign.id)} className="text-slate-400 hover:text-rose-600" aria-label="Delete campaign"><Trash2 className="h-4 w-4" /></button></div>
            <button onClick={() => void openDetail(campaign.id)} className="mt-3 text-left"><h3 className="text-base font-bold text-slate-900 hover:text-ink-600">{campaign.name}</h3></button>
            <p className="mt-1 line-clamp-2 text-sm text-slate-500">{campaign.description || "No description"}</p>
            {campaign.goal && <p className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-ink-600"><Target className="h-3.5 w-3.5" />{campaign.goal}</p>}
            <div className="mt-4 grid grid-cols-3 gap-2 rounded-xl bg-slate-50 p-3 text-center"><div><p className="text-lg font-bold">{campaign.steps.length}</p><p className="text-[10px] text-slate-500">Steps</p></div><div><p className="text-lg font-bold">{campaign.enrolledCount}</p><p className="text-[10px] text-slate-500">Enrolled</p></div><div><p className="text-lg font-bold text-emerald-600">{campaign.activeCount}</p><p className="text-[10px] text-slate-500">Running</p></div></div>
            <div className="mt-4 flex flex-wrap gap-2">
              {campaign.status === "active" ? <Button size="sm" variant="secondary" onClick={() => void setStatus(campaign.id, "paused")}><Pause className="h-3.5 w-3.5" />Pause</Button> : <Button size="sm" variant="secondary" onClick={() => void setStatus(campaign.id, "active")}><Play className="h-3.5 w-3.5" />Activate</Button>}
              <Button size="sm" variant="secondary" onClick={() => { setEnrollCampaign(campaign); setSelectedLeads(new Set()); setModal("enroll"); }}><Users className="h-3.5 w-3.5" />Enroll</Button>
              <Button size="sm" variant="secondary" onClick={() => openForm(campaign)}>Edit</Button>
              <Button size="sm" variant="ghost" onClick={() => void duplicate(campaign)}><Copy className="h-3.5 w-3.5" />Duplicate</Button>
            </div>
            <p className="mt-4 text-[11px] text-slate-400">Updated {formatRelative(campaign.updatedAt)}</p>
          </Card>
        ))}
      </div>

      {/* Form */}
      <Modal open={modal === "form"} onClose={() => setModal(null)} title={editingId ? "Edit campaign" : "Create campaign"} description="Generate with AI, then fine-tune every step." className="max-w-4xl">
        <div className="rounded-2xl border border-ink-100 bg-ink-50/60 p-4">
          <div className="flex flex-wrap items-end gap-3">
            <div className="min-w-[200px] flex-1"><label className="label">Personalize for a lead (optional)</label><Select value={aiLeadId} onChange={(event) => setAiLeadId(event.target.value)}><option value="">No specific lead</option>{leads.map((lead) => <option key={lead.id} value={lead.id}>{lead.name} — {lead.company || "No company"}</option>)}</Select></div>
            <div className="min-w-[180px] flex-1"><label className="label">Campaign goal</label><Input value={aiGoal} onChange={(event) => setAiGoal(event.target.value)} placeholder="Book 5 discovery calls" /></div>
            <div className="w-24"><label className="label">Steps</label><Input type="number" min={1} max={8} value={aiCount} onChange={(event) => setAiCount(Number(event.target.value))} /></div>
            <Button loading={busy} onClick={() => void generate()}><WandSparkles className="h-4 w-4" />Generate with AI</Button>
          </div>
        </div>
        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          <div><label className="label">Campaign name</label><Input value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} placeholder="Q1 outbound — revenue leaders" /></div>
          <div><label className="label">Goal</label><Input value={form.goal} onChange={(event) => setForm({ ...form, goal: event.target.value })} placeholder="Book 5 discovery calls" /></div>
          <div className="sm:col-span-2"><label className="label">Description</label><Textarea className="min-h-[70px]" value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} placeholder="What is this campaign for?" /></div>
        </div>
        <div className="mt-5">
          <div className="mb-2 flex items-center justify-between"><h3 className="text-sm font-bold">Email steps</h3><Button size="sm" variant="secondary" onClick={() => setForm({ ...form, steps: [...form.steps, { subject: "", body: "", delayDays: form.steps.length * 3 }] })}><Plus className="h-3.5 w-3.5" />Add step</Button></div>
          <div className="space-y-3">
            {form.steps.map((step, index) => (
              <div key={index} className="rounded-2xl border border-slate-200 p-4">
                <div className="mb-3 flex items-center gap-3"><span className="flex h-7 w-7 items-center justify-center rounded-lg bg-ink-600 text-xs font-bold text-white">{index + 1}</span><span className="text-xs font-semibold uppercase text-slate-500">Step {index + 1}</span><div className="ml-auto flex items-center gap-2"><span className="text-xs text-slate-500">Send after</span><Input type="number" min={0} max={60} value={step.delayDays} onChange={(event) => setForm({ ...form, steps: form.steps.map((item, i) => i === index ? { ...item, delayDays: Number(event.target.value) } : item) })} className="w-16 py-1.5" /><span className="text-xs text-slate-500">days</span>{form.steps.length > 1 && <button onClick={() => setForm({ ...form, steps: form.steps.filter((_, i) => i !== index) })} className="text-slate-400 hover:text-rose-600"><Trash2 className="h-4 w-4" /></button>}</div></div>
                <Input value={step.subject} onChange={(event) => setForm({ ...form, steps: form.steps.map((item, i) => i === index ? { ...item, subject: event.target.value } : item) })} placeholder="Subject line" />
                <Textarea className="mt-2" value={step.body} onChange={(event) => setForm({ ...form, steps: form.steps.map((item, i) => i === index ? { ...item, body: event.target.value } : item) })} placeholder="Email body. Use {{firstName}}, {{company}}, {{senderName}}." />
              </div>
            ))}
          </div>
        </div>
        <div className="mt-5 flex justify-end gap-2"><Button variant="secondary" onClick={() => setModal(null)}>Cancel</Button><Button loading={busy} onClick={() => void save()}>{editingId ? "Save changes" : "Create campaign"}</Button></div>
      </Modal>

      {/* Detail */}
      <Modal open={modal === "detail"} onClose={() => setModal(null)} title={detail?.campaign.name || "Campaign"} description="Performance, enrollments and recent sends." className="max-w-4xl">
        {!detail ? <Skeleton className="h-64" /> : (
          <div>
            <div className="flex flex-wrap gap-2"><Badge tone={tone(detail.campaign.status) as "slate"}>{detail.campaign.status}</Badge><Badge tone="indigo">{detail.enrollments.length} enrolled</Badge><Badge tone="blue">{detail.emails.length} emails sent</Badge></div>
            <p className="mt-3 text-sm text-slate-600">{detail.campaign.description || "No description"}</p>
            <div className="mt-4 flex flex-wrap gap-2"><Button size="sm" onClick={() => void setStatus(detail.campaign.id, detail.campaign.status === "active" ? "paused" : "active")}>{detail.campaign.status === "active" ? <><Pause className="h-3.5 w-3.5" />Pause</> : <><Play className="h-3.5 w-3.5" />Activate</>}</Button><Button size="sm" variant="secondary" onClick={() => { setEnrollCampaign(detail.campaign); setSelectedLeads(new Set()); setModal("enroll"); }}><Users className="h-3.5 w-3.5" />Enroll leads</Button><Button size="sm" variant="secondary" onClick={() => { openForm(detail.campaign); }}>Edit steps</Button></div>
            <div className="mt-5 grid gap-4 md:grid-cols-2">
              <div><h3 className="mb-2 text-sm font-bold">Sequence</h3><div className="space-y-2">{detail.campaign.steps.map((step) => <div key={step.id} className="rounded-xl border border-slate-100 p-3"><div className="flex items-center gap-2"><span className="text-xs font-bold text-ink-600">Step {step.stepOrder + 1}</span><span className="text-[11px] text-slate-400">+{step.delayDays}d</span></div><p className="mt-1 text-xs font-semibold">{step.subject}</p><p className="mt-1 line-clamp-2 text-[11px] text-slate-500">{step.body}</p></div>)}</div></div>
              <div><h3 className="mb-2 text-sm font-bold">Enrollments</h3><div className="max-h-72 space-y-2 overflow-y-auto scrollbar-thin">{detail.enrollments.length ? detail.enrollments.map((item) => <div key={item.id} className="flex items-center gap-2 rounded-xl border border-slate-100 p-2.5"><span className="flex h-7 w-7 items-center justify-center rounded-lg bg-slate-100 text-[10px] font-bold">{item.lead?.name?.slice(0, 2).toUpperCase() || "?"}</span><div className="min-w-0 flex-1"><p className="truncate text-xs font-semibold">{item.lead?.name || "Lead"}</p><p className="text-[10px] text-slate-500">Step {item.currentStep + 1} · next {formatDate(item.nextSendAt, true)}</p></div><Badge tone={item.status === "active" ? "green" : item.status === "paused" ? "amber" : "slate"}>{item.status}</Badge></div>) : <p className="text-xs text-slate-500">No leads enrolled yet.</p>}</div></div>
            </div>
            <div className="mt-4 border-t border-slate-100 pt-4"><h3 className="mb-2 text-sm font-bold">Recent emails</h3><div className="max-h-48 space-y-2 overflow-y-auto scrollbar-thin">{detail.emails.length ? detail.emails.slice(0, 10).map((email) => <div key={email.id} className="flex items-center gap-3 rounded-xl border border-slate-100 p-2.5"><Mail className="h-4 w-4 text-ink-500" /><p className="min-w-0 flex-1 truncate text-xs font-medium">{email.subject}</p><span className="text-[10px] text-slate-400">{formatRelative(email.sentAt)}</span></div>) : <p className="text-xs text-slate-500">No emails sent yet.</p>}</div></div>
          </div>
        )}
      </Modal>

      {/* Enroll */}
      <Modal open={modal === "enroll"} onClose={() => setModal(null)} title={`Enroll leads — ${enrollCampaign?.name || ""}`} description="Selected leads enter the sequence immediately; the worker sends due steps." className="max-w-2xl">
        <div className="mb-3 flex justify-between"><span className="text-xs text-slate-500">{selectedLeads.size} selected</span><Button size="sm" variant="ghost" onClick={() => setSelectedLeads(selectedLeads.size === leads.length ? new Set() : new Set(leads.map((lead) => lead.id)))}>{selectedLeads.size === leads.length ? "Clear all" : "Select all"}</Button></div>
        <div className="max-h-96 space-y-2 overflow-y-auto scrollbar-thin">{leads.map((lead) => <label key={lead.id} className="flex cursor-pointer items-center gap-3 rounded-xl border border-slate-100 p-3 hover:bg-slate-50"><input type="checkbox" checked={selectedLeads.has(lead.id)} onChange={() => setSelectedLeads((current) => { const next = new Set(current); if (next.has(lead.id)) next.delete(lead.id); else next.add(lead.id); return next; })} /><div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold">{lead.name}</p><p className="truncate text-xs text-slate-500">{lead.company} · {lead.email || "no email"}</p></div><Badge tone="slate">{lead.status}</Badge></label>)}</div>
        <div className="mt-5 flex justify-end gap-2"><Button variant="secondary" onClick={() => setModal(null)}>Cancel</Button><Button loading={busy} disabled={!selectedLeads.size} onClick={() => void enroll()}><ArrowRight className="h-4 w-4" />Enroll {selectedLeads.size || ""}</Button></div>
      </Modal>
    </div>
  );
}
