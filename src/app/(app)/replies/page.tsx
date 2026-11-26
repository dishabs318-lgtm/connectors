"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { CalendarPlus, CheckCheck, Inbox, RefreshCw, Send, Sparkles, X, Zap } from "lucide-react";
import { apiFetch, post } from "@/lib/client/api";
import {
  Badge, Button, Card, EmptyState, Modal, SectionHeader, Select, Skeleton, Textarea,
} from "@/components/ui/primitives";
import { useToast } from "@/components/ui/toast";
import { badgeTone } from "@/components/pages/shared";
import type { Lead, Reply } from "@/lib/types";
import { formatDate, formatRelative, initials, safeError, titleCase } from "@/lib/utils";
import { cn } from "@/lib/utils";

type Filter = "pending" | "meeting" | "processed" | "all";
type ReplyAction = "send" | "dismiss" | "mark_processed";

interface BusyState {
  id: string;
  action: ReplyAction;
}

export default function RepliesPage() {
  const { toast } = useToast();
  const [replies, setReplies] = useState<Reply[]>([]);
  const [leads, setLeads] = useState<Lead[]>([]);
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [checking, setChecking] = useState(false);
  const [busy, setBusy] = useState<BusyState | null>(null);
  const [isLocal, setIsLocal] = useState(false);
  const [filter, setFilter] = useState<Filter>("pending");

  const [simulateOpen, setSimulateOpen] = useState(false);
  const [simLeadId, setSimLeadId] = useState("");
  const [simBody, setSimBody] = useState("");
  const [simBusy, setSimBusy] = useState(false);

  const [scheduleReplyId, setScheduleReplyId] = useState<string | null>(null);
  const [scheduleLeadId, setScheduleLeadId] = useState("");
  const [scheduleBusy, setScheduleBusy] = useState(false);

  const load = useCallback(async () => {
    const [replyData, leadData, config] = await Promise.all([
      apiFetch<{ replies: Reply[] }>("/api/replies"),
      apiFetch<{ leads: Lead[] }>("/api/leads"),
      apiFetch<{ isLocal: boolean }>("/api/config").catch(() => ({ isLocal: false })),
    ]);
    setReplies(replyData.replies);
    setLeads(leadData.leads);
    setIsLocal(config.isLocal);
    setDrafts((current) => {
      const next = { ...current };
      for (const reply of replyData.replies) {
        if (next[reply.id] === undefined) next[reply.id] = reply.suggestedReply || "";
      }
      return next;
    });
  }, []);

  useEffect(() => {
    void load()
      .catch((error) => toast("Could not load replies", safeError(error), "error"))
      .finally(() => setLoading(false));
  }, [load, toast]);

  const counts = useMemo(() => ({
    pending: replies.filter((reply) => !reply.processed).length,
    meeting: replies.filter((reply) => reply.meetingIntent && !reply.processed).length,
    processed: replies.filter((reply) => reply.processed).length,
    all: replies.length,
  }), [replies]);

  const visible = useMemo(() => {
    const filtered = replies.filter((reply) => {
      if (filter === "pending") return !reply.processed;
      if (filter === "meeting") return reply.meetingIntent && !reply.processed;
      if (filter === "processed") return reply.processed;
      return true;
    });
    return filtered.sort((a, b) => new Date(b.receivedAt).getTime() - new Date(a.receivedAt).getTime());
  }, [replies, filter]);

  const scheduleReply = replies.find((reply) => reply.id === scheduleReplyId) || null;

  async function runAction(reply: Reply, action: ReplyAction) {
    const body = drafts[reply.id] ?? reply.suggestedReply ?? "";
    if (action === "send" && !body.trim()) {
      toast("Write a reply first", "Add a message before sending.", "error");
      return;
    }
    setBusy({ id: reply.id, action });
    try {
      await post(`/api/replies/${reply.id}`, action === "send" ? { action, body } : { action });
      setReplies((current) => current.map((item) => item.id === reply.id ? { ...item, processed: true } : item));
      toast(
        action === "send" ? "Reply sent" : action === "dismiss" ? "Reply dismissed" : "Marked as processed",
        action === "send" ? "Your response was delivered in the original thread." : undefined,
        "success",
      );
    } catch (error) {
      toast("Action failed", safeError(error), "error");
    } finally {
      setBusy(null);
    }
  }

  async function checkGmail() {
    setChecking(true);
    try {
      const result = await post<{ processed?: number }>("/api/replies/process", {});
      toast("Gmail check complete", `${result.processed ?? 0} message(s) processed.`, "success");
      await load();
    } catch (error) {
      toast("Could not check Gmail", safeError(error), "error");
    } finally {
      setChecking(false);
    }
  }

  async function simulateReply() {
    if (!simLeadId) {
      toast("Choose a lead", "Select which lead the simulated reply is from.", "error");
      return;
    }
    if (!simBody.trim()) {
      toast("Add a reply body", "Paste the inbound message to simulate.", "error");
      return;
    }
    setSimBusy(true);
    try {
      const result = await post<{ created?: boolean; reason?: string }>("/api/replies/process", {
        action: "simulate",
        leadId: simLeadId,
        body: simBody.trim(),
      });
      if (result.created === false) {
        toast("No new reply", result.reason === "duplicate" ? "That simulated message is already in your inbox." : undefined, "info");
      } else {
        toast("Inbound reply simulated", "Dottie has classified it and added it to your queue.", "success");
      }
      setSimulateOpen(false);
      setSimBody("");
      setFilter("pending");
      await load();
    } catch (error) {
      toast("Could not simulate reply", safeError(error), "error");
    } finally {
      setSimBusy(false);
    }
  }

  function openSchedule(reply: Reply) {
    setScheduleReplyId(reply.id);
    setScheduleLeadId(reply.leadId || leads.find((lead) => lead.email)?.id || "");
  }

  async function scheduleMeeting() {
    if (!scheduleReplyId) return;
    if (!scheduleLeadId) {
      toast("Choose a lead", "Select the lead for the meeting.", "error");
      return;
    }
    setScheduleBusy(true);
    try {
      const result = await post<{ meeting?: { meetLink?: string | null } }>(`/api/replies/${scheduleReplyId}`, {
        action: "schedule",
        leadId: scheduleLeadId,
      });
      setReplies((current) => current.map((item) => item.id === scheduleReplyId ? { ...item, processed: true } : item));
      toast("Meeting scheduled", result.meeting?.meetLink ? "A Google Meet link is available on the Meetings page." : "Find it on the Meetings page.", "success");
      setScheduleReplyId(null);
    } catch (error) {
      toast("Could not schedule meeting", safeError(error), "error");
    } finally {
      setScheduleBusy(false);
    }
  }

  const filterTabs: Array<{ key: Filter; label: string; count: number }> = [
    { key: "pending", label: "Needs review", count: counts.pending },
    { key: "meeting", label: "Meeting intent", count: counts.meeting },
    { key: "processed", label: "Processed", count: counts.processed },
    { key: "all", label: "All replies", count: counts.all },
  ];

  return (
    <div>
      <SectionHeader
        title="AI Replies"
        description="Review inbound responses, send AI-drafted answers and turn warm conversations into meetings."
        action={
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" onClick={() => void checkGmail()} loading={checking}>
              <RefreshCw className="h-4 w-4" /> Check Gmail now
            </Button>
            {isLocal && (
              <Button onClick={() => { setSimLeadId(leads[0]?.id || ""); setSimulateOpen(true); }}>
                <Zap className="h-4 w-4" /> Simulate inbound reply
              </Button>
            )}
          </div>
        }
      />

      {isLocal && (
        <div className="mb-5 flex flex-wrap items-start gap-2 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-800">
          <Zap className="mt-0.5 h-4 w-4 shrink-0" />
          <p>
            Local simulation mode — Connect Gmail in <Link className="font-semibold underline" href="/integrations">Integrations</Link> for live mail, or use “Simulate inbound reply” to test the AI flow with your own leads.
          </p>
        </div>
      )}

      <div className="grid gap-3 sm:grid-cols-3">
        {[
          { label: "Needs review", value: counts.pending, icon: Inbox, tone: "bg-amber-50 text-amber-600" },
          { label: "Meeting requests", value: counts.meeting, icon: CalendarPlus, tone: "bg-violet-50 text-violet-600" },
          { label: "Handled", value: counts.processed, icon: CheckCheck, tone: "bg-emerald-50 text-emerald-600" },
        ].map((item) => (
          <Card key={item.label} className="flex items-center gap-3 p-4">
            <span className={cn("flex h-9 w-9 items-center justify-center rounded-xl", item.tone)}><item.icon className="h-4.5 w-4.5" /></span>
            <div>
              <p className="text-xs font-medium text-slate-500">{item.label}</p>
              {loading ? <Skeleton className="mt-1 h-6 w-10" /> : <p className="text-xl font-bold text-slate-900">{item.value}</p>}
            </div>
          </Card>
        ))}
      </div>

      <div className="mt-5 flex flex-wrap gap-2">
        {filterTabs.map((tab) => (
          <Button key={tab.key} size="sm" variant={filter === tab.key ? "primary" : "secondary"} onClick={() => setFilter(tab.key)}>
            {tab.label} <span className="opacity-70">{tab.count}</span>
          </Button>
        ))}
      </div>

      <div className="mt-4 space-y-4">
        {loading ? (
          <>
            <Card className="p-5"><Skeleton className="h-5 w-1/3" /><Skeleton className="mt-4 h-20 w-full" /><Skeleton className="mt-4 h-24 w-full" /></Card>
            <Card className="p-5"><Skeleton className="h-5 w-1/4" /><Skeleton className="mt-4 h-20 w-full" /><Skeleton className="mt-4 h-24 w-full" /></Card>
          </>
        ) : visible.length ? visible.map((reply) => {
          const sender = reply.lead?.name || reply.fromEmail || "Unknown sender";
          const draft = drafts[reply.id] ?? reply.suggestedReply ?? "";
          const isBusy = (action: ReplyAction) => busy?.id === reply.id && busy.action === action;
          return (
            <Card key={reply.id} className={cn("p-5", reply.processed && "bg-slate-50/40")}>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex min-w-0 items-start gap-3">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-ink-50 text-sm font-bold text-ink-700">{initials(sender)}</span>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-semibold text-slate-900">{sender}</h3>
                      <Badge tone={badgeTone(reply.aiIntent)}>{reply.aiIntent ? titleCase(reply.aiIntent) : "Unclassified"}</Badge>
                      {reply.meetingIntent && <Badge tone="purple">Meeting intent</Badge>}
                      {reply.processed && <Badge tone="green">Processed</Badge>}
                    </div>
                    <p className="mt-1 truncate text-xs text-slate-500">
                      {reply.subject || "No subject"} · {formatRelative(reply.receivedAt)} from {reply.fromEmail || "unknown address"}
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <Badge tone={badgeTone(reply.sentiment)}>{reply.sentiment || "neutral"}</Badge>
                  <Badge tone="slate">{Math.round((reply.confidence ?? 0) * 100)}% confidence</Badge>
                </div>
              </div>

              <div className="mt-4 rounded-xl border border-slate-100 bg-slate-50/70 p-3">
                <p className="line-clamp-6 whitespace-pre-wrap text-sm leading-relaxed text-slate-600">{reply.body}</p>
                {reply.lead && (
                  <p className="mt-2 text-[11px] font-medium text-slate-400">
                    {reply.lead.company || "No company"} · Received {formatDate(reply.receivedAt, true)}
                  </p>
                )}
              </div>

              <div className="mt-4">
                <div className="mb-2 flex items-center gap-2 text-[11px] font-bold uppercase tracking-wide text-slate-500">
                  <Sparkles className="h-3.5 w-3.5 text-ink-500" /> Suggested reply
                </div>
                <Textarea
                  rows={4}
                  value={draft}
                  onChange={(event) => setDrafts((current) => ({ ...current, [reply.id]: event.target.value }))}
                  placeholder="Write a thoughtful reply…"
                  disabled={reply.processed}
                />
              </div>

              <div className="mt-4 flex flex-wrap gap-2">
                <Button size="sm" loading={isBusy("send")} disabled={reply.processed || !draft.trim()} onClick={() => void runAction(reply, "send")}>
                  <Send className="h-3.5 w-3.5" /> Send reply
                </Button>
                <Button size="sm" variant="secondary" disabled={reply.processed} onClick={() => openSchedule(reply)}>
                  <CalendarPlus className="h-3.5 w-3.5" /> Schedule meeting
                </Button>
                <Button size="sm" variant="secondary" loading={isBusy("mark_processed")} disabled={reply.processed} onClick={() => void runAction(reply, "mark_processed")}>
                  <CheckCheck className="h-3.5 w-3.5" /> Mark processed
                </Button>
                <Button size="sm" variant="ghost" loading={isBusy("dismiss")} disabled={reply.processed} onClick={() => void runAction(reply, "dismiss")}>
                  <X className="h-3.5 w-3.5" /> Dismiss
                </Button>
              </div>
            </Card>
          );
        }) : (
          <EmptyState
            icon={<Inbox className="h-5 w-5" />}
            title={filter === "pending" ? "You're all caught up" : "No replies here yet"}
            description={filter === "pending"
              ? "New inbound replies will appear here with an AI intent, sentiment and suggested response."
              : "Try another filter or check for new mail."}
            action={
              <div className="flex flex-wrap justify-center gap-2">
                <Button variant="secondary" onClick={() => void checkGmail()} loading={checking}><RefreshCw className="h-4 w-4" /> Check Gmail now</Button>
                {isLocal && <Button onClick={() => { setSimLeadId(leads[0]?.id || ""); setSimulateOpen(true); }}><Zap className="h-4 w-4" /> Simulate inbound reply</Button>}
              </div>
            }
          />
        )}
      </div>

      <Modal
        open={simulateOpen}
        onClose={() => setSimulateOpen(false)}
        title="Simulate an inbound reply"
        description="Available in local mode only. Choose a lead and paste the message they sent."
      >
        {leads.length ? (
          <div className="space-y-4">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-600" htmlFor="sim-lead">Lead</label>
              <Select id="sim-lead" value={simLeadId} onChange={(event) => setSimLeadId(event.target.value)}>
                {!simLeadId && <option value="">Select a lead…</option>}
                {leads.map((lead) => (
                  <option key={lead.id} value={lead.id}>{lead.name}{lead.email ? ` · ${lead.email}` : ""}</option>
                ))}
              </Select>
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-600" htmlFor="sim-body">Reply body</label>
              <Textarea id="sim-body" rows={6} value={simBody} onChange={(event) => setSimBody(event.target.value)} placeholder="Thanks for reaching out — I'd love to learn more…" />
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="secondary" onClick={() => setSimulateOpen(false)}>Cancel</Button>
              <Button loading={simBusy} onClick={() => void simulateReply()}>Create simulated reply</Button>
            </div>
          </div>
        ) : (
          <EmptyState
            icon={<Inbox className="h-5 w-5" />}
            title="Add a lead first"
            description="Simulated replies are attached to a lead so Dottie can classify the conversation."
            action={<Link href="/leads" className="btn-primary">Go to Leads</Link>}
          />
        )}
      </Modal>

      <Modal
        open={Boolean(scheduleReply)}
        onClose={() => setScheduleReplyId(null)}
        title="Schedule a meeting"
        description={scheduleReply ? `Choose who to meet with about “${scheduleReply.subject || "this conversation"}”.` : undefined}
      >
        {leads.length ? (
          <div className="space-y-4">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-600" htmlFor="schedule-lead">Lead</label>
              <Select id="schedule-lead" value={scheduleLeadId} onChange={(event) => setScheduleLeadId(event.target.value)}>
                {!scheduleLeadId && <option value="">Select a lead…</option>}
                {leads.map((lead) => (
                  <option key={lead.id} value={lead.id}>{lead.name}{lead.email ? ` · ${lead.email}` : ""}</option>
                ))}
              </Select>
              <p className="mt-2 text-xs text-slate-500">Connector finds the next free 30-minute slot on your calendar.</p>
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="secondary" onClick={() => setScheduleReplyId(null)}>Cancel</Button>
              <Button loading={scheduleBusy} onClick={() => void scheduleMeeting()}><CalendarPlus className="h-4 w-4" /> Schedule</Button>
            </div>
          </div>
        ) : (
          <EmptyState
            icon={<Inbox className="h-5 w-5" />}
            title="No leads available"
            description="Add a lead before scheduling a meeting."
            action={<Link href="/leads" className="btn-primary">Go to Leads</Link>}
          />
        )}
      </Modal>
    </div>
  );
}
