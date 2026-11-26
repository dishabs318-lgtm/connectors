"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  CalendarDays, CalendarPlus, Clock, ExternalLink, Mail, RefreshCw, UserRound, X,
} from "lucide-react";
import { apiFetch, patch, post } from "@/lib/client/api";
import {
  Badge, Button, Card, EmptyState, Input, Modal, SectionHeader, Select, Skeleton,
} from "@/components/ui/primitives";
import { useToast } from "@/components/ui/toast";
import { badgeTone, LoadingCards } from "@/components/pages/shared";
import type { Lead, Meeting } from "@/lib/types";
import { formatDate, safeError, titleCase } from "@/lib/utils";
import { cn } from "@/lib/utils";

interface MeetingForm {
  title: string;
  attendeeEmail: string;
  leadId: string;
  startAt: string;
  endAt: string;
  autoSlot: boolean;
}

type Tab = "upcoming" | "past";

function toLocalInput(date: Date): string {
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export default function MeetingsPage() {
  const { toast } = useToast();
  const [meetings, setMeetings] = useState<Meeting[]>([]);
  const [leads, setLeads] = useState<Lead[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [tab, setTab] = useState<Tab>("upcoming");
  const [modalOpen, setModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [cancelTarget, setCancelTarget] = useState<Meeting | null>(null);
  const [cancelBusy, setCancelBusy] = useState(false);
  const [form, setForm] = useState<MeetingForm>({
    title: "",
    attendeeEmail: "",
    leadId: "",
    startAt: "",
    endAt: "",
    autoSlot: false,
  });

  const load = useCallback(async () => {
    const [meetingData, leadData] = await Promise.all([
      apiFetch<{ meetings: Meeting[] }>("/api/meetings"),
      apiFetch<{ leads: Lead[] }>("/api/leads").catch(() => ({ leads: [] as Lead[] })),
    ]);
    setMeetings(meetingData.meetings);
    setLeads(leadData.leads);
  }, []);

  useEffect(() => {
    void load()
      .catch((error) => toast("Could not load meetings", safeError(error), "error"))
      .finally(() => setLoading(false));
  }, [load, toast]);

  const { upcoming, past } = useMemo(() => {
    const now = Date.now();
    const isUpcoming = (meeting: Meeting) => meeting.status !== "cancelled" && new Date(meeting.endAt).getTime() >= now;
    return {
      upcoming: meetings.filter(isUpcoming).sort((a, b) => new Date(a.startAt).getTime() - new Date(b.startAt).getTime()),
      past: meetings.filter((meeting) => !isUpcoming(meeting)).sort((a, b) => new Date(b.startAt).getTime() - new Date(a.startAt).getTime()),
    };
  }, [meetings]);

  const visible = tab === "upcoming" ? upcoming : past;

  function openCreate() {
    const start = new Date(Date.now() + 60 * 60 * 1000);
    start.setMinutes(0, 0, 0);
    const end = new Date(start.getTime() + 30 * 60 * 1000);
    setForm({
      title: "",
      attendeeEmail: "",
      leadId: "",
      startAt: toLocalInput(start),
      endAt: toLocalInput(end),
      autoSlot: false,
    });
    setModalOpen(true);
  }

  async function refresh() {
    setRefreshing(true);
    try {
      await load();
      toast("Meetings refreshed", undefined, "success");
    } catch (error) {
      toast("Could not refresh meetings", safeError(error), "error");
    } finally {
      setRefreshing(false);
    }
  }

  async function createMeeting() {
    const title = form.title.trim();
    const attendeeEmail = form.attendeeEmail.trim();
    if (!title) {
      toast("Add a meeting title", "Describe the purpose of the meeting.", "error");
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(attendeeEmail)) {
      toast("Enter a valid email", "Attendee email is required.", "error");
      return;
    }

    const start = new Date(form.startAt);
    const end = new Date(form.endAt);
    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
      toast("Check the date and time", "Start and end times are required.", "error");
      return;
    }
    if (!form.autoSlot && end <= start) {
      toast("Invalid time range", "The end time must be after the start time.", "error");
      return;
    }

    setSaving(true);
    try {
      const result = await post<{ meeting: Meeting }>("/api/meetings", {
        title,
        attendeeEmail,
        leadId: form.leadId || null,
        startAt: start.toISOString(),
        endAt: end.toISOString(),
        autoSlot: form.autoSlot,
      });
      setMeetings((current) => [...current, result.meeting]);
      setModalOpen(false);
      setTab("upcoming");
      toast("Meeting scheduled", formatDate(result.meeting.startAt, true), "success");
    } catch (error) {
      toast("Could not schedule meeting", safeError(error), "error");
    } finally {
      setSaving(false);
    }
  }

  async function cancelMeeting() {
    if (!cancelTarget) return;
    setCancelBusy(true);
    try {
      const result = await patch<{ meeting: Meeting }>(`/api/meetings/${cancelTarget.id}`, { action: "cancel" });
      setMeetings((current) => current.map((meeting) => meeting.id === result.meeting.id ? result.meeting : meeting));
      toast("Meeting cancelled", result.meeting.title, "success");
      setCancelTarget(null);
    } catch (error) {
      toast("Could not cancel meeting", safeError(error), "error");
    } finally {
      setCancelBusy(false);
    }
  }

  return (
    <div>
      <SectionHeader
        title="Meetings"
        description="Book discovery calls, track upcoming conversations and keep a record of past meetings."
        action={
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" onClick={() => void refresh()} loading={refreshing}><RefreshCw className="h-4 w-4" /> Refresh</Button>
            <Button onClick={openCreate}><CalendarPlus className="h-4 w-4" /> Schedule meeting</Button>
          </div>
        }
      />

      <div className="grid gap-3 sm:grid-cols-2">
        <Card className="flex items-center gap-3 p-4">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600"><CalendarDays className="h-5 w-5" /></span>
          <div>
            <p className="text-xs font-medium text-slate-500">Upcoming</p>
            {loading ? <Skeleton className="mt-1 h-6 w-10" /> : <p className="text-xl font-bold text-slate-900">{upcoming.length}</p>}
          </div>
        </Card>
        <Card className="flex items-center gap-3 p-4">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-100 text-slate-600"><Clock className="h-5 w-5" /></span>
          <div>
            <p className="text-xs font-medium text-slate-500">Past & cancelled</p>
            {loading ? <Skeleton className="mt-1 h-6 w-10" /> : <p className="text-xl font-bold text-slate-900">{past.length}</p>}
          </div>
        </Card>
      </div>

      <div className="mt-5 flex gap-2">
        <Button size="sm" variant={tab === "upcoming" ? "primary" : "secondary"} onClick={() => setTab("upcoming")}>Upcoming <span className="opacity-70">{upcoming.length}</span></Button>
        <Button size="sm" variant={tab === "past" ? "primary" : "secondary"} onClick={() => setTab("past")}>Past <span className="opacity-70">{past.length}</span></Button>
      </div>

      <div className="mt-4">
        {loading ? (
          <LoadingCards count={3} />
        ) : visible.length ? (
          <div className="grid gap-4 lg:grid-cols-2">
            {visible.map((meeting) => (
              <Card key={meeting.id} className={cn("p-5", meeting.status === "cancelled" && "bg-slate-50/50")}>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex min-w-0 items-start gap-3">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-ink-50 text-ink-600"><CalendarDays className="h-5 w-5" /></span>
                    <div className="min-w-0">
                      <h3 className="truncate font-semibold text-slate-900">{meeting.title}</h3>
                      <p className="mt-1 flex items-center gap-1.5 text-xs text-slate-500"><Mail className="h-3.5 w-3.5" /> {meeting.attendeeEmail}</p>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    <Badge tone={badgeTone(meeting.status)}>{titleCase(meeting.status)}</Badge>
                    <Badge tone={badgeTone(meeting.source)}>{titleCase(meeting.source || "calendar")}</Badge>
                  </div>
                </div>

                <div className="mt-4 space-y-2 rounded-xl border border-slate-100 bg-slate-50/70 p-3 text-xs text-slate-600">
                  <p className="flex items-center gap-2"><Clock className="h-3.5 w-3.5 text-slate-400" /> {formatDate(meeting.startAt, true)} → {formatDate(meeting.endAt, true)}</p>
                  {meeting.lead && <p className="flex items-center gap-2"><UserRound className="h-3.5 w-3.5 text-slate-400" /> {meeting.lead.name}{meeting.lead.company ? ` · ${meeting.lead.company}` : ""}</p>}
                </div>

                <div className="mt-4 flex flex-wrap gap-2">
                  {meeting.meetLink && (
                    <a href={meeting.meetLink} target="_blank" rel="noopener noreferrer" className="btn-secondary text-xs">
                      <ExternalLink className="h-3.5 w-3.5" /> Join Google Meet
                    </a>
                  )}
                  {meeting.leadId && <Link href="/leads" className="btn-ghost text-xs">View leads</Link>}
                  {meeting.status !== "cancelled" && (
                    <Button size="sm" variant="ghost" onClick={() => setCancelTarget(meeting)}><X className="h-3.5 w-3.5" /> Cancel meeting</Button>
                  )}
                </div>
              </Card>
            ))}
          </div>
        ) : (
          <EmptyState
            icon={tab === "upcoming" ? <CalendarDays className="h-5 w-5" /> : <Clock className="h-5 w-5" />}
            title={tab === "upcoming" ? "No upcoming meetings" : "No past meetings"}
            description={tab === "upcoming"
              ? "Schedule a call manually or let Connector pick the next free slot after a warm reply."
              : "Completed and cancelled meetings will be listed here."}
            action={tab === "upcoming" ? <Button onClick={openCreate}><CalendarPlus className="h-4 w-4" /> Schedule meeting</Button> : undefined}
          />
        )}
      </div>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Schedule a meeting"
        description="Connector creates the event on your connected calendar and saves it here."
      >
        <div className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className="mb-1.5 block text-xs font-semibold text-slate-600" htmlFor="meeting-title">Title</label>
              <Input id="meeting-title" value={form.title} onChange={(event) => setForm({ ...form, title: event.target.value })} placeholder="Discovery call" />
            </div>
            <div className="sm:col-span-2">
              <label className="mb-1.5 block text-xs font-semibold text-slate-600" htmlFor="meeting-email">Attendee email</label>
              <Input id="meeting-email" type="email" value={form.attendeeEmail} onChange={(event) => setForm({ ...form, attendeeEmail: event.target.value })} placeholder="prospect@company.com" />
            </div>
            <div className="sm:col-span-2">
              <label className="mb-1.5 block text-xs font-semibold text-slate-600" htmlFor="meeting-lead">Lead (optional)</label>
              <Select id="meeting-lead" value={form.leadId} onChange={(event) => setForm({ ...form, leadId: event.target.value })}>
                <option value="">No linked lead</option>
                {leads.map((lead) => <option key={lead.id} value={lead.id}>{lead.name}{lead.email ? ` · ${lead.email}` : ""}</option>)}
              </Select>
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-600" htmlFor="meeting-start">Start</label>
              <Input id="meeting-start" type="datetime-local" value={form.startAt} onChange={(event) => setForm({ ...form, startAt: event.target.value })} />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-600" htmlFor="meeting-end">End</label>
              <Input id="meeting-end" type="datetime-local" value={form.endAt} onChange={(event) => setForm({ ...form, endAt: event.target.value })} />
            </div>
          </div>
          <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3">
            <input
              type="checkbox"
              className="mt-0.5 h-4 w-4 rounded border-slate-300 accent-indigo-600"
              checked={form.autoSlot}
              onChange={(event) => setForm({ ...form, autoSlot: event.target.checked })}
            />
            <span>
              <span className="block text-sm font-semibold text-slate-800">Auto-schedule at the next free slot</span>
              <span className="mt-0.5 block text-xs text-slate-500">Connector finds an open 30-minute window in your timezone instead of using the times above.</span>
            </span>
          </label>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button loading={saving} onClick={() => void createMeeting()}><CalendarPlus className="h-4 w-4" /> Schedule meeting</Button>
          </div>
        </div>
      </Modal>

      <Modal
        open={Boolean(cancelTarget)}
        onClose={() => setCancelTarget(null)}
        title="Cancel this meeting?"
        description={cancelTarget ? `“${cancelTarget.title}” will be cancelled on your calendar.` : undefined}
      >
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={() => setCancelTarget(null)}>Keep meeting</Button>
          <Button variant="danger" loading={cancelBusy} onClick={() => void cancelMeeting()}>Cancel meeting</Button>
        </div>
      </Modal>
    </div>
  );
}
