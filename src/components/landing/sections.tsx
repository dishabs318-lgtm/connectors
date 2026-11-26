import Link from "next/link";
import {
  ArrowRight, ArrowUpRight, BarChart3, Bot, CalendarCheck, Check, CheckCircle2, ChevronDown, Database,
  Inbox, Mail, MessageSquare, Plug, Search, ShieldCheck, Sparkles, Target, Users, Workflow, Zap,
} from "lucide-react";

function Eyebrow({ children }: { children: React.ReactNode }) {
  return <p className="text-xs font-bold uppercase tracking-[0.18em] text-ink-600">{children}</p>;
}

function SectionHeading({ eyebrow, title, description, center = false }: {
  eyebrow: string; title: string; description: string; center?: boolean;
}) {
  return (
    <div className={center ? "mx-auto max-w-2xl text-center" : "max-w-2xl"}>
      <Eyebrow>{eyebrow}</Eyebrow>
      <h2 className="mt-3 text-3xl font-bold tracking-[-0.03em] text-slate-950 sm:text-4xl">{title}</h2>
      <p className="mt-4 text-base leading-7 text-slate-600">{description}</p>
    </div>
  );
}

export function TrustBar() {
  const tools = [
    { label: "Gmail", icon: Mail },
    { label: "Google Calendar", icon: CalendarCheck },
    { label: "Apollo", icon: Search },
    { label: "OpenAI", icon: Sparkles },
  ];
  return (
    <section className="border-b border-slate-200 bg-white">
      <div className="mx-auto max-w-7xl px-5 py-8 sm:px-8">
        <p className="text-center text-xs font-semibold uppercase tracking-[0.16em] text-slate-400">Built to work with the tools you already use</p>
        <div className="mt-5 flex flex-wrap items-center justify-center gap-3 sm:gap-8">
          {tools.map((tool) => (
            <span key={tool.label} className="inline-flex items-center gap-2 rounded-xl border border-slate-100 bg-slate-50/70 px-3 py-2 text-sm font-semibold text-slate-600">
              <tool.icon className="h-4 w-4 text-ink-500" /> {tool.label}
            </span>
          ))}
          <span className="inline-flex items-center gap-2 text-xs font-medium text-slate-400"><Plug className="h-4 w-4" /> Local demo mode included</span>
        </div>
      </div>
    </section>
  );
}

const features = [
  {
    icon: Search,
    title: "Apollo lead generation",
    body: "Search by title, industry, location and company size. Turn a tight ICP into a clean, scored list without leaving Connector.",
    accent: "from-ink-500 to-violet-500",
    tag: "Find",
  },
  {
    icon: Database,
    title: "Contact enrichment",
    body: "Fill in the gaps on each lead — role, company context and signals — so every first touch feels informed.",
    accent: "from-sky-500 to-cyan-400",
    tag: "Enrich",
  },
  {
    icon: Mail,
    title: "AI email campaigns",
    body: "Generate multi-step sequences in your tone, enroll leads and let Connector handle scheduling and follow-ups.",
    accent: "from-violet-500 to-fuchsia-500",
    tag: "Engage",
  },
  {
    icon: CalendarCheck,
    title: "Gmail & Calendar",
    body: "Connect your inbox and calendar to send from your own address and keep meetings in sync with your day.",
    accent: "from-emerald-500 to-teal-400",
    tag: "Connect",
  },
  {
    icon: Inbox,
    title: "AI reply handling",
    body: "Classify responses, draft contextual answers and flag the conversations that deserve your attention first.",
    accent: "from-amber-500 to-orange-400",
    tag: "Respond",
  },
  {
    icon: Bot,
    title: "Dottie, your sales agent",
    body: "Ask what changed in the pipeline, which leads are heating up and what to do next. Dottie keeps the context.",
    accent: "from-indigo-500 to-blue-500",
    tag: "Decide",
  },
];

export function Features() {
  return (
    <section id="features" className="scroll-mt-20 bg-white py-20 sm:py-24">
      <div className="mx-auto max-w-7xl px-5 sm:px-8">
        <div className="flex flex-wrap items-end justify-between gap-6">
          <SectionHeading
            eyebrow="One workspace"
            title="Every step of outbound, connected"
            description="From the first search to the booked meeting, Connector keeps your list, messages and signals in one place."
          />
          <Link href="/signup" className="inline-flex items-center gap-1.5 text-sm font-semibold text-ink-600 hover:text-ink-700">
            Build your workspace <ArrowUpRight className="h-4 w-4" />
          </Link>
        </div>
        <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {features.map((feature) => (
            <article key={feature.title} className="group card p-6 transition duration-300 hover:-translate-y-1 hover:border-ink-200 hover:shadow-lift">
              <div className="flex items-start justify-between">
                <span className={`flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br ${feature.accent} text-white shadow-sm`}>
                  <feature.icon className="h-5 w-5" />
                </span>
                <span className="rounded-full bg-slate-50 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide text-slate-400">{feature.tag}</span>
              </div>
              <h3 className="mt-5 text-base font-bold text-slate-900">{feature.title}</h3>
              <p className="mt-2 text-sm leading-6 text-slate-600">{feature.body}</p>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}

const steps = [
  { title: "Connect your context", body: "Add your product, define your ideal customer and link the tools you already use.", icon: Plug },
  { title: "Build a focused list", body: "Search and enrich leads that match your ICP, then let Connector score the best fits.", icon: Target },
  { title: "Launch personalized outreach", body: "Generate a sequence in your voice and enroll leads with the right cadence.", icon: Mail },
  { title: "Let Dottie follow up", body: "Handle replies, surface next actions and keep every meeting moving forward.", icon: Bot },
];

export function HowItWorks() {
  return (
    <section id="how-it-works" className="relative scroll-mt-20 overflow-hidden bg-ink-950 py-20 sm:py-24">
      <div className="grid-pattern pointer-events-none absolute inset-0 opacity-[0.08]" aria-hidden="true" />
      <div className="pointer-events-none absolute -left-40 top-0 h-80 w-80 rounded-full bg-violet-500/20 blur-3xl" aria-hidden="true" />
      <div className="pointer-events-none absolute -right-32 bottom-0 h-80 w-80 rounded-full bg-sky-400/10 blur-3xl" aria-hidden="true" />
      <div className="relative mx-auto max-w-7xl px-5 sm:px-8">
        <div className="max-w-2xl">
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-ink-300">How it works</p>
          <h2 className="mt-3 text-3xl font-bold tracking-[-0.03em] text-white sm:text-4xl">From a blank list to a booked meeting</h2>
          <p className="mt-4 text-base leading-7 text-slate-300">A clear, repeatable motion — with AI doing the busywork and you staying in control of the conversation.</p>
        </div>
        <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {steps.map((step, index) => (
            <div key={step.title} className="relative rounded-2xl border border-white/10 bg-white/[0.04] p-5 backdrop-blur-sm">
              <div className="flex items-center justify-between">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/10 text-ink-200"><step.icon className="h-5 w-5" /></span>
                <span className="text-xs font-bold tracking-widest text-ink-400">0{index + 1}</span>
              </div>
              <h3 className="mt-5 text-sm font-bold text-white">{step.title}</h3>
              <p className="mt-2 text-sm leading-6 text-slate-300">{step.body}</p>
              {index < steps.length - 1 && <ArrowRight className="absolute -right-3 top-1/2 hidden h-5 w-5 -translate-y-1/2 text-ink-500 lg:block" aria-hidden="true" />}
            </div>
          ))}
        </div>
        <div className="mt-10 flex flex-wrap items-center gap-3">
          <Link href="/signup" className="btn-primary px-5 py-3 shadow-lift">Start your first sequence <ArrowRight className="h-4 w-4" /></Link>
          <Link href="#pricing" className="text-sm font-semibold text-slate-300 hover:text-white">See plans</Link>
        </div>
      </div>
    </section>
  );
}

const integrations = [
  { name: "Google Workspace", body: "Gmail sending and Calendar scheduling, synced with your campaigns and meetings.", icon: Mail, status: "Connect inbox" },
  { name: "Apollo", body: "Prospect search and enrichment powered by a large, structured contact index.", icon: Search, status: "Find leads" },
  { name: "OpenAI", body: "Sequence drafting, reply classification and Dottie's reasoning layer.", icon: Sparkles, status: "Generate copy" },
];

export function Integrations() {
  return (
    <section id="integrations" className="scroll-mt-20 bg-slate-50 py-20 sm:py-24">
      <div className="mx-auto grid max-w-7xl items-center gap-12 px-5 sm:px-8 lg:grid-cols-[0.9fr_1.1fr]">
        <div>
          <SectionHeading
            eyebrow="Integrations"
            title="Plug into your existing stack"
            description="Connector sits on top of the tools your team already lives in. Add credentials when you are ready, or explore everything in local demo mode first."
          />
          <div className="mt-7 space-y-3">
            {["No spreadsheet handoffs between tools", "Send from your own connected mailbox", "One view of leads, emails and meetings"].map((item) => (
              <div key={item} className="flex items-start gap-2.5 text-sm text-slate-600"><CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" /> {item}</div>
            ))}
          </div>
          <Link href="/signup" className="btn-primary mt-8 px-5 py-3">Connect your stack <ArrowRight className="h-4 w-4" /></Link>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          {integrations.map((item, index) => (
            <div key={item.name} className={`card p-5 ${index === 0 ? "sm:col-span-2" : ""}`}>
              <div className="flex items-start gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-ink-50 text-ink-600"><item.icon className="h-5 w-5" /></span>
                <div>
                  <h3 className="text-sm font-bold text-slate-900">{item.name}</h3>
                  <p className="mt-1.5 text-sm leading-6 text-slate-600">{item.body}</p>
                </div>
              </div>
              <p className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-slate-50 px-2.5 py-1.5 text-[11px] font-semibold text-slate-500"><Plug className="h-3.5 w-3.5" /> {item.status}</p>
            </div>
          ))}
          <div className="flex flex-col justify-center rounded-2xl border border-dashed border-ink-200 bg-white/70 p-5">
            <ShieldCheck className="h-5 w-5 text-ink-600" />
            <p className="mt-3 text-sm font-bold text-slate-900">Local demo, zero setup</p>
            <p className="mt-1 text-xs leading-5 text-slate-500">Explore the full flow with simulated providers before connecting real accounts.</p>
          </div>
        </div>
      </div>
    </section>
  );
}

const chart = [
  { day: "Mon", height: 42 }, { day: "Tue", height: 64 }, { day: "Wed", height: 51 },
  { day: "Thu", height: 78 }, { day: "Fri", height: 58 }, { day: "Sat", height: 34 }, { day: "Sun", height: 46 },
];

export function Analytics() {
  return (
    <section id="analytics" className="scroll-mt-20 bg-white py-20 sm:py-24">
      <div className="mx-auto grid max-w-7xl items-center gap-12 px-5 sm:px-8 lg:grid-cols-[1fr_1.05fr]">
        <div>
          <SectionHeading
            eyebrow="Analytics"
            title="Know what is working, before the month ends"
            description="Track engagement, reply quality and pipeline movement in one view. Connector turns raw activity into decisions you can act on."
          />
          <div className="mt-7 grid gap-3 sm:grid-cols-2">
            {[
              { icon: BarChart3, title: "Engagement trends", body: "See opens, replies and meetings over time." },
              { icon: Users, title: "Lead scoring", body: "Focus on the prospects that fit your ICP." },
              { icon: MessageSquare, title: "Reply insights", body: "Understand which messages start conversations." },
              { icon: Workflow, title: "Pipeline flow", body: "Spot stalled deals and next best actions." },
            ].map((item) => (
              <div key={item.title} className="rounded-2xl border border-slate-100 bg-slate-50/60 p-4">
                <item.icon className="h-4 w-4 text-ink-600" />
                <p className="mt-2.5 text-sm font-bold text-slate-900">{item.title}</p>
                <p className="mt-1 text-xs leading-5 text-slate-500">{item.body}</p>
              </div>
            ))}
          </div>
        </div>

        <div className="relative">
          <div className="absolute -inset-4 rounded-[2rem] bg-gradient-to-br from-ink-100 via-violet-50 to-sky-50 blur-2xl" aria-hidden="true" />
          <div className="relative rounded-3xl border border-slate-200 bg-white p-5 shadow-lift sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-sm font-bold text-slate-900">Engagement overview</p>
                <p className="mt-0.5 text-xs text-slate-500">Last 7 days · sample view</p>
              </div>
              <span className="rounded-full bg-ink-50 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide text-ink-700">Illustrative</span>
            </div>
            <div className="mt-6 grid grid-cols-3 gap-3">
              {[
                { label: "Emails", value: "1,240" },
                { label: "Replies", value: "158" },
                { label: "Meetings", value: "23" },
              ].map((metric) => (
                <div key={metric.label} className="rounded-xl border border-slate-100 bg-slate-50/60 p-3">
                  <p className="text-[11px] font-semibold text-slate-500">{metric.label}</p>
                  <p className="mt-1 text-xl font-bold tracking-tight text-slate-950">{metric.value}</p>
                </div>
              ))}
            </div>
            <div className="mt-6 flex h-44 items-end gap-2 border-b border-slate-100 pb-2 sm:gap-3">
              {chart.map((bar) => (
                <div key={bar.day} className="flex h-full flex-1 flex-col items-center justify-end gap-2">
                  <div className="w-full max-w-9 rounded-t-lg bg-gradient-to-t from-ink-500 to-violet-400" style={{ height: `${bar.height}%` }} />
                  <span className="text-[10px] font-medium text-slate-400">{bar.day}</span>
                </div>
              ))}
            </div>
            <div className="mt-5 flex items-center gap-3 rounded-xl bg-emerald-50/70 p-3 text-xs text-emerald-800">
              <Zap className="h-4 w-4 shrink-0" /> Dottie flagged 3 replies worth answering today.
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

const plans = [
  {
    name: "Preview",
    price: "$0",
    unit: "to explore",
    description: "Get a feel for the full workflow with local demo data.",
    features: ["Local demo workspace", "Lead search and enrichment", "AI sequence drafting", "Dottie assistant"],
    popular: false,
  },
  {
    name: "Team",
    price: "$49",
    unit: "per user / month",
    description: "For teams running repeatable, personalized outbound.",
    features: ["Everything in Preview", "Connected Gmail & Calendar", "Unlimited campaigns", "Reply automation and analytics"],
    popular: true,
  },
  {
    name: "Scale",
    price: "Custom",
    unit: "for your org",
    description: "For larger teams that need more control and support.",
    features: ["Everything in Team", "Advanced roles and controls", "Custom integrations", "Priority onboarding"],
    popular: false,
  },
];

export function Pricing() {
  return (
    <section id="pricing" className="scroll-mt-20 border-y border-slate-200 bg-slate-50 py-20 sm:py-24">
      <div className="mx-auto max-w-7xl px-5 sm:px-8">
        <SectionHeading
          eyebrow="Pricing"
          title="Start simple. Grow when it clicks."
          description="Pick a plan that fits your team today. Every workspace begins with the same core Connector workflow."
          center
        />
        <div className="mt-12 grid gap-4 lg:grid-cols-3">
          {plans.map((plan) => (
            <div key={plan.name} className={`card relative flex flex-col p-6 ${plan.popular ? "border-ink-300 shadow-lift ring-1 ring-ink-200" : ""}`}>
              {plan.popular && <span className="absolute -top-3 left-6 rounded-full bg-ink-600 px-3 py-1 text-[10px] font-bold uppercase tracking-wide text-white">Most popular</span>}
              <h3 className="text-base font-bold text-slate-900">{plan.name}</h3>
              <p className="mt-3 flex items-baseline gap-2"><span className="text-4xl font-bold tracking-tight text-slate-950">{plan.price}</span><span className="text-xs font-medium text-slate-500">{plan.unit}</span></p>
              <p className="mt-3 min-h-[48px] text-sm leading-6 text-slate-600">{plan.description}</p>
              <ul className="mt-5 flex-1 space-y-3 border-t border-slate-100 pt-5">
                {plan.features.map((feature) => (
                  <li key={feature} className="flex items-start gap-2.5 text-sm text-slate-600"><Check className="mt-0.5 h-4 w-4 shrink-0 text-ink-600" /> {feature}</li>
                ))}
              </ul>
              <Link href="/signup" className={`mt-6 w-full ${plan.popular ? "btn-primary" : "btn-secondary"}`}>
                Get started <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          ))}
        </div>
        <p className="mt-6 text-center text-xs text-slate-500">Illustrative plan overview — billing is not enabled in this preview. Every workspace starts at signup.</p>
      </div>
    </section>
  );
}

const faqs = [
  { question: "What is Connector?", answer: "Connector is an AI sales workspace. It helps you find leads that match your ideal customer profile, enrich them, write and run outreach, handle replies and track what is working." },
  { question: "Do I need API keys to try it?", answer: "No. Local demo mode includes simulated providers so you can explore lead generation, campaigns, replies and Dottie without connecting external accounts." },
  { question: "Can I send from my own Gmail account?", answer: "Yes. Connect Google Workspace from the integrations area to send from your own mailbox and keep meetings in sync with your calendar." },
  { question: "How does Dottie use my data?", answer: "Dottie works from the context in your workspace — your profile, ICP, leads and campaign activity — to suggest next actions. You review every recommendation before it is sent." },
  { question: "Can I bring my own leads?", answer: "Absolutely. You can create leads manually or import them, then use Connector to enrich and enroll them into campaigns." },
  { question: "How do I get started?", answer: "Create an account, complete a short onboarding wizard and Connector will prepare a workspace tailored to your product and ideal customer." },
];

export function Faq() {
  return (
    <section id="faq" className="scroll-mt-20 bg-white py-20 sm:py-24">
      <div className="mx-auto grid max-w-6xl gap-10 px-5 sm:px-8 lg:grid-cols-[0.8fr_1.2fr]">
        <div>
          <SectionHeading eyebrow="FAQ" title="Good questions, clear answers" description="Everything you need to know before you set up your workspace." />
          <Link href="/signup" className="btn-secondary mt-7">Create an account <ArrowRight className="h-4 w-4" /></Link>
        </div>
        <div className="divide-y divide-slate-100 rounded-2xl border border-slate-200 bg-white px-5">
          {faqs.map((faq) => (
            <details key={faq.question} className="group py-4">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-sm font-semibold text-slate-900 marker:hidden">
                {faq.question}
                <ChevronDown className="h-4 w-4 shrink-0 text-slate-400 transition group-open:rotate-180" aria-hidden="true" />
              </summary>
              <p className="mt-3 pr-6 text-sm leading-6 text-slate-600">{faq.answer}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}

export function FinalCta() {
  return (
    <section className="relative overflow-hidden bg-gradient-to-br from-ink-900 via-ink-800 to-violet-900 py-20 sm:py-24">
      <div className="grid-pattern pointer-events-none absolute inset-0 opacity-10" aria-hidden="true" />
      <div className="pointer-events-none absolute left-1/2 top-1/2 h-72 w-[600px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-violet-400/20 blur-3xl" aria-hidden="true" />
      <div className="relative mx-auto max-w-3xl px-5 text-center sm:px-8">
        <Sparkles className="mx-auto h-7 w-7 text-ink-300" />
        <h2 className="mt-5 text-3xl font-bold tracking-[-0.03em] text-white sm:text-4xl">Your next conversation starts here.</h2>
        <p className="mx-auto mt-4 max-w-xl text-base leading-7 text-slate-300">Set up your workspace in minutes and let Connector handle the work between finding a lead and booking the meeting.</p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Link href="/signup" className="btn-primary px-5 py-3 shadow-lift">Start for free <ArrowRight className="h-4 w-4" /></Link>
          <Link href="/login" className="btn border border-white/20 bg-white/10 px-5 py-3 text-white hover:bg-white/20">Sign in</Link>
        </div>
      </div>
    </section>
  );
}
