import Link from "next/link";
import {
  ArrowRight, BarChart3, Bot, CalendarCheck, CheckCircle2, Inbox, Mail, Search, Settings2, Sparkles, Target, Users,
} from "lucide-react";
import { initials } from "@/lib/utils";

const leads = [
  { name: "Maya Chen", detail: "VP Revenue · Northwind", score: 94, tone: "bg-violet-100 text-violet-700" },
  { name: "Elliot Brooks", detail: "Head of Sales · Lumen", score: 88, tone: "bg-sky-100 text-sky-700" },
  { name: "Priya Raman", detail: "Founder · Atlas Labs", score: 81, tone: "bg-emerald-100 text-emerald-700" },
];

function WorkspacePreview() {
  return (
    <div className="relative mx-auto w-full max-w-[620px]">
      <div className="absolute -inset-6 rounded-[2.5rem] bg-gradient-to-br from-ink-200/60 via-violet-100/50 to-sky-100/70 blur-2xl" aria-hidden="true" />
      <div className="relative overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-lift">
        <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50/80 px-4 py-3">
          <div className="flex items-center gap-1.5" aria-hidden="true">
            <span className="h-2.5 w-2.5 rounded-full bg-rose-300" />
            <span className="h-2.5 w-2.5 rounded-full bg-amber-300" />
            <span className="h-2.5 w-2.5 rounded-full bg-emerald-300" />
          </div>
          <p className="text-[11px] font-semibold text-slate-500">Connector / Workspace</p>
          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-1 text-[10px] font-semibold text-emerald-700">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" /> Live
          </span>
        </div>

        <div className="grid grid-cols-[50px_1fr]">
          <div className="flex flex-col items-center gap-4 border-r border-slate-100 bg-slate-50/60 py-5 text-slate-400" aria-hidden="true">
            <BarChart3 className="h-4 w-4 text-ink-600" />
            <Users className="h-4 w-4" />
            <Mail className="h-4 w-4" />
            <Inbox className="h-4 w-4" />
            <CalendarCheck className="h-4 w-4" />
            <Settings2 className="h-4 w-4" />
          </div>
          <div className="p-4 sm:p-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Pipeline focus</p>
                <p className="mt-1 text-sm font-bold text-slate-900">3 leads ready for outreach</p>
              </div>
              <span className="rounded-lg bg-ink-50 px-2 py-1 text-[10px] font-semibold text-ink-700">Today</span>
            </div>

            <div className="mt-4 space-y-2">
              {leads.map((lead) => (
                <div key={lead.name} className="flex items-center gap-3 rounded-xl border border-slate-100 px-3 py-2.5">
                  <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[11px] font-bold ${lead.tone}`}>{initials(lead.name)}</span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs font-semibold text-slate-900">{lead.name}</p>
                    <p className="truncate text-[11px] text-slate-500">{lead.detail}</p>
                  </div>
                  <span className="rounded-full bg-emerald-50 px-2 py-1 text-[10px] font-bold text-emerald-700">{lead.score}</span>
                </div>
              ))}
            </div>

            <div className="mt-4 rounded-2xl border border-ink-100 bg-ink-50/70 p-3">
              <div className="flex items-center gap-2">
                <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-ink-600 text-white"><Bot className="h-3.5 w-3.5" /></span>
                <p className="text-[11px] font-bold text-ink-800">Dottie suggests</p>
              </div>
              <p className="mt-2 text-xs leading-5 text-slate-600">
                &ldquo;Maya asked about pricing. Send a short comparison, then offer a 15-minute call.&rdquo;
              </p>
              <div className="mt-2.5 flex flex-wrap gap-1.5">
                <span className="rounded-md bg-white px-2 py-1 text-[10px] font-semibold text-ink-700 shadow-sm">Draft reply</span>
                <span className="rounded-md bg-white px-2 py-1 text-[10px] font-semibold text-ink-700 shadow-sm">Book meeting</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="absolute -left-6 bottom-12 hidden w-52 rounded-2xl border border-slate-200 bg-white/95 p-3 shadow-lift backdrop-blur sm:block">
        <div className="flex items-center gap-2 text-emerald-600"><CheckCircle2 className="h-4 w-4" /><p className="text-[11px] font-bold">Reply handled</p></div>
        <p className="mt-1.5 text-[11px] leading-4 text-slate-500">Dottie drafted a response and booked a follow-up.</p>
      </div>
      <div className="absolute -right-4 -top-5 hidden w-48 rounded-2xl border border-slate-200 bg-white/95 p-3 shadow-lift backdrop-blur sm:block">
        <div className="flex items-center gap-2 text-ink-600"><Search className="h-4 w-4" /><p className="text-[11px] font-bold">24 new leads</p></div>
        <p className="mt-1.5 text-[11px] leading-4 text-slate-500">Matched to your ideal customer profile.</p>
      </div>
    </div>
  );
}

export function Hero() {
  return (
    <section className="hero-glow relative overflow-hidden border-b border-slate-100 bg-white">
      <div className="grid-pattern pointer-events-none absolute inset-0 opacity-70" aria-hidden="true" />
      <div className="relative mx-auto max-w-7xl px-5 pb-20 pt-16 sm:px-8 lg:pb-28 lg:pt-24">
        <div className="grid items-center gap-16 lg:grid-cols-[1.03fr_1fr] lg:gap-12">
          <div className="animate-fade-up">
            <span className="inline-flex items-center gap-2 rounded-full border border-ink-100 bg-white/80 px-3 py-1.5 text-xs font-semibold text-ink-700 shadow-sm">
              <Sparkles className="h-3.5 w-3.5" /> The AI sales workspace
            </span>
            <h1 className="mt-6 text-4xl font-bold leading-[1.08] tracking-[-0.04em] text-slate-950 sm:text-5xl lg:text-[3.4rem]">
              Find the right people.
              <span className="mt-2 block bg-gradient-to-r from-ink-600 via-violet-600 to-sky-500 bg-clip-text text-transparent">
                Start better conversations.
              </span>
            </h1>
            <p className="mt-6 max-w-xl text-base leading-7 text-slate-600 sm:text-lg">
              Connector brings lead generation, enrichment, AI-written campaigns, reply handling and Dottie&apos;s pipeline intelligence into one focused workspace.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link href="/signup" className="btn-primary px-5 py-3 shadow-lift">
                Start for free <ArrowRight className="h-4 w-4" />
              </Link>
              <Link href="#how-it-works" className="btn-secondary px-5 py-3">See how it works</Link>
            </div>
            <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs font-medium text-slate-500">
              <span className="inline-flex items-center gap-1.5"><CheckCircle2 className="h-4 w-4 text-emerald-500" /> Local demo available</span>
              <span className="inline-flex items-center gap-1.5"><CheckCircle2 className="h-4 w-4 text-emerald-500" /> No credit card needed</span>
              <span className="inline-flex items-center gap-1.5"><Target className="h-4 w-4 text-ink-500" /> Built around your ICP</span>
            </div>
          </div>
          <div className="animate-fade-up [animation-delay:120ms]">
            <WorkspacePreview />
          </div>
        </div>
      </div>
    </section>
  );
}
