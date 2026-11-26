"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type KeyboardEvent } from "react";
import { ArrowLeft, ArrowRight, Check, CheckCircle2, Plug, Sparkles, Target, UserRound, X } from "lucide-react";
import { Brand } from "@/components/landing/brand";
import { Button, Input, Progress, Select, Textarea } from "@/components/ui/primitives";
import { useToast } from "@/components/ui/toast";
import { apiFetch, post } from "@/lib/client/api";
import type { IntegrationStatus, Profile } from "@/lib/types";
import { profileSchema } from "@/lib/validations";
import { cn, safeError } from "@/lib/utils";

type Tone = "professional" | "consultative" | "direct" | "friendly" | "executive";

interface OnboardingForm {
  fullName: string;
  company: string;
  role: string;
  timezone: string;
  tone: Tone;
  productDescription: string;
  icp: {
    titles: string[];
    industries: string[];
    locations: string[];
    employeeMin?: number;
    employeeMax?: number;
    keywords: string;
  };
}

const TONES: Array<{ value: Tone; label: string; description: string; sample: string }> = [
  { value: "professional", label: "Professional", description: "Clear, polished and credible.", sample: "I wanted to share how we help teams like yours shorten the path from first touch to first meeting." },
  { value: "consultative", label: "Consultative", description: "Curious and insight-led.", sample: "I noticed a few patterns in how teams in your space approach outbound — thought one might be useful for you." },
  { value: "direct", label: "Direct", description: "Short, specific and to the point.", sample: "We help revenue teams book more meetings from the same list. Worth a 10-minute look?" },
  { value: "friendly", label: "Friendly", description: "Warm and conversational.", sample: "Hey — I came across your work and thought I'd reach out with an idea that might make prospecting a little easier." },
  { value: "executive", label: "Executive", description: "Confident and outcome-focused.", sample: "We give revenue leaders one place to find, engage and convert their highest-fit accounts." },
];

const TIMEZONES = [
  "UTC",
  "America/Los_Angeles",
  "America/Denver",
  "America/Chicago",
  "America/New_York",
  "America/Sao_Paulo",
  "Europe/London",
  "Europe/Berlin",
  "Europe/Paris",
  "Asia/Dubai",
  "Asia/Kolkata",
  "Asia/Singapore",
  "Asia/Tokyo",
  "Australia/Sydney",
  "Pacific/Auckland",
];

const STEPS = ["Workspace basics", "Ideal customer profile", "Messaging tone", "Integrations & launch"];

const INITIAL_FORM: OnboardingForm = {
  fullName: "",
  company: "",
  role: "",
  timezone: "UTC",
  tone: "professional",
  productDescription: "",
  icp: { titles: [], industries: [], locations: [], keywords: "" },
};

function isTone(value: unknown): value is Tone {
  return typeof value === "string" && TONES.some((tone) => tone.value === value);
}

function TagInput({ id, label, value, onChange, placeholder, hint }: {
  id: string; label: string; value: string[]; onChange: (next: string[]) => void; placeholder: string; hint?: string;
}) {
  const [draft, setDraft] = useState("");

  function addTag(raw: string) {
    const tag = raw.trim().replace(/,$/, "").trim();
    if (!tag) return;
    if (!value.some((item) => item.toLowerCase() === tag.toLowerCase())) onChange([...value, tag]);
    setDraft("");
  }

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Enter" || event.key === ",") {
      event.preventDefault();
      addTag(draft);
    }
    if (event.key === "Backspace" && !draft && value.length) onChange(value.slice(0, -1));
  }

  return (
    <div>
      <label htmlFor={id} className="label">{label}</label>
      <div className="input flex min-h-[46px] flex-wrap items-center gap-1.5 py-2">
        {value.map((tag) => (
          <span key={tag} className="badge bg-ink-50 text-ink-700">
            {tag}
            <button
              type="button"
              onClick={() => onChange(value.filter((item) => item !== tag))}
              className="ml-0.5 rounded-full p-0.5 text-ink-500 hover:bg-ink-100 hover:text-ink-800"
              aria-label={`Remove ${tag}`}
            >
              <X className="h-3 w-3" />
            </button>
          </span>
        ))}
        <input
          id={id}
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          onKeyDown={handleKeyDown}
          onBlur={() => addTag(draft)}
          placeholder={value.length ? "" : placeholder}
          className="min-w-[150px] flex-1 bg-transparent text-sm text-slate-900 outline-none placeholder:text-slate-400"
        />
      </div>
      {hint && <p className="mt-1.5 text-xs text-slate-500">{hint}</p>}
    </div>
  );
}

export default function OnboardingPage() {
  const router = useRouter();
  const { toast } = useToast();
  const [step, setStep] = useState(0);
  const [form, setForm] = useState<OnboardingForm>(INITIAL_FORM);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [loadingProfile, setLoadingProfile] = useState(true);
  const [integrations, setIntegrations] = useState<IntegrationStatus[]>([]);

  useEffect(() => {
    let active = true;

    apiFetch<{ profile?: Profile | null; user?: { fullName?: string } | null }>("/api/auth/session")
      .then((session) => {
        if (!active) return;
        const profile = session.profile;
        const browserZone = typeof Intl !== "undefined" ? Intl.DateTimeFormat().resolvedOptions().timeZone : "";
        setForm((current) => ({
          fullName: profile?.fullName || session.user?.fullName || current.fullName,
          company: profile?.company || current.company,
          role: profile?.role || current.role,
          timezone: profile?.timezone || (TIMEZONES.includes(browserZone) ? browserZone : current.timezone),
          tone: isTone(profile?.tone) ? profile.tone : current.tone,
          productDescription: profile?.productDescription || current.productDescription,
          icp: {
            titles: profile?.icp?.titles || current.icp.titles,
            industries: profile?.icp?.industries || current.icp.industries,
            locations: profile?.icp?.locations || current.icp.locations,
            employeeMin: typeof profile?.icp?.employeeMin === "number" ? profile.icp.employeeMin : current.icp.employeeMin,
            employeeMax: typeof profile?.icp?.employeeMax === "number" ? profile.icp.employeeMax : current.icp.employeeMax,
            keywords: typeof profile?.icp?.keywords === "string" ? profile.icp.keywords : current.icp.keywords,
          },
        }));
      })
      .catch(() => undefined)
      .finally(() => { if (active) setLoadingProfile(false); });

    apiFetch<{ integrations: IntegrationStatus[] }>("/api/integrations")
      .then((data) => { if (active) setIntegrations(data.integrations || []); })
      .catch(() => undefined);

    return () => { active = false; };
  }, []);

  function update<K extends keyof OnboardingForm>(key: K, value: OnboardingForm[K]) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  function updateIcp<K extends keyof OnboardingForm["icp"]>(key: K, value: OnboardingForm["icp"][K]) {
    setForm((current) => ({ ...current, icp: { ...current.icp, [key]: value } }));
  }

  function validateStep(index: number): string | null {
    if (index === 0) {
      if (!form.fullName.trim()) return "Add your full name to continue.";
      if (form.company.length > 120 || form.role.length > 120) return "Keep company and role under 120 characters.";
      return null;
    }
    if (index === 1) {
      if (form.productDescription.trim().length < 10) return "Describe your product in at least 10 characters.";
      const { employeeMin, employeeMax } = form.icp;
      if (employeeMin !== undefined && employeeMax !== undefined && employeeMin > employeeMax) {
        return "Minimum company size must be less than the maximum.";
      }
      if (!form.icp.titles.length && !form.icp.industries.length && !form.icp.locations.length) {
        return "Add at least one title, industry or location so Connector knows who to find.";
      }
      return null;
    }
    return null;
  }

  function goNext() {
    const problem = validateStep(step);
    if (problem) { setError(problem); return; }
    setError("");
    setStep((current) => Math.min(STEPS.length - 1, current + 1));
  }

  function goBack() {
    setError("");
    setStep((current) => Math.max(0, current - 1));
  }

  async function finish() {
    const basicsProblem = validateStep(0);
    if (basicsProblem) { setStep(0); setError(basicsProblem); return; }
    const icpProblem = validateStep(1);
    if (icpProblem) { setStep(1); setError(icpProblem); return; }

    const parsed = profileSchema.safeParse({
      fullName: form.fullName.trim(),
      company: form.company.trim(),
      role: form.role.trim(),
      timezone: form.timezone || "UTC",
      tone: form.tone,
      productDescription: form.productDescription.trim(),
      icp: {
        titles: form.icp.titles,
        industries: form.icp.industries,
        locations: form.icp.locations,
        ...(form.icp.employeeMin !== undefined ? { employeeMin: form.icp.employeeMin } : {}),
        ...(form.icp.employeeMax !== undefined ? { employeeMax: form.icp.employeeMax } : {}),
        keywords: form.icp.keywords.trim(),
      },
      onboardingComplete: true,
    });

    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message || "Check your details and try again.");
      return;
    }

    setBusy(true);
    setError("");
    try {
      await post("/api/onboarding", parsed.data);
      toast("Workspace ready", "Connector is set up with your ICP and messaging tone.", "success");
      router.push("/dashboard");
      router.refresh();
    } catch (caught) {
      const message = safeError(caught);
      setError(message);
      toast("Could not finish setup", message, "error");
    } finally {
      setBusy(false);
    }
  }

  const toneSample = TONES.find((tone) => tone.value === form.tone)?.sample || "";

  return (
    <main className="relative min-h-screen overflow-hidden bg-surface">
      <div className="grid-pattern pointer-events-none absolute inset-0 opacity-60" aria-hidden="true" />
      <div className="pointer-events-none absolute -top-40 left-1/2 h-[360px] w-[720px] -translate-x-1/2 rounded-full bg-ink-200/50 blur-3xl" aria-hidden="true" />
      <div className="relative mx-auto max-w-5xl px-5 py-6 sm:px-8">
        <header className="flex items-center justify-between gap-4">
          <Brand />
          <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">Workspace setup</span>
        </header>

        <div className="mt-10 animate-fade-up">
          <div className="mb-7">
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-ink-600">Welcome to Connector</p>
            <h1 className="mt-2 text-3xl font-bold tracking-tight text-slate-950">Let&apos;s set up your workspace</h1>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-500">A few details help Connector find better leads and write messages that sound like you.</p>
          </div>

          <div className="card p-5 shadow-lift sm:p-8">
            <div>
              <div className="flex items-center justify-between gap-3">
                <p className="text-xs font-bold uppercase tracking-wide text-ink-600">Step {step + 1} of {STEPS.length}: {STEPS[step]}</p>
                <div className="flex items-center gap-2">
                  {loadingProfile && <span className="text-xs text-slate-400">Loading saved details…</span>}
                  <span className="text-xs text-slate-500">{Math.round(((step + 1) / STEPS.length) * 100)}%</span>
                </div>
              </div>
              <Progress value={((step + 1) / STEPS.length) * 100} className="mt-3" />
              <ol className="mt-4 grid grid-cols-4 gap-2">
                {STEPS.map((label, index) => (
                  <li key={label} className="flex items-center gap-2" aria-current={index === step ? "step" : undefined}>
                    <span className={cn(
                      "flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[10px] font-bold",
                      index < step ? "bg-emerald-100 text-emerald-700" : index === step ? "bg-ink-600 text-white" : "bg-slate-100 text-slate-400",
                    )}>
                      {index < step ? <Check className="h-3 w-3" /> : index + 1}
                    </span>
                    <span className={cn("hidden text-[11px] font-medium sm:block", index === step ? "text-slate-900" : "text-slate-400")}>{label}</span>
                  </li>
                ))}
              </ol>
            </div>

            <div className="mt-8">
              {step === 0 && (
                <div className="animate-fade-up">
                  <div className="flex items-center gap-2 text-sm font-bold text-slate-900"><UserRound className="h-4 w-4 text-ink-600" /> Workspace basics</div>
                  <p className="mt-1.5 text-sm text-slate-500">Tell Connector who you are and where you work.</p>
                  <div className="mt-5 grid gap-4 sm:grid-cols-2">
                    <div>
                      <label htmlFor="onb-name" className="label">Full name</label>
                      <Input id="onb-name" value={form.fullName} onChange={(event) => update("fullName", event.target.value)} placeholder="Alex Morgan" autoComplete="name" />
                    </div>
                    <div>
                      <label htmlFor="onb-company" className="label">Company</label>
                      <Input id="onb-company" value={form.company} onChange={(event) => update("company", event.target.value)} placeholder="Northwind" autoComplete="organization" />
                    </div>
                    <div>
                      <label htmlFor="onb-role" className="label">Role</label>
                      <Input id="onb-role" value={form.role} onChange={(event) => update("role", event.target.value)} placeholder="Head of Sales" autoComplete="organization-title" />
                    </div>
                    <div>
                      <label htmlFor="onb-timezone" className="label">Timezone</label>
                      <Select id="onb-timezone" value={form.timezone} onChange={(event) => update("timezone", event.target.value)}>
                        {TIMEZONES.map((zone) => <option key={zone} value={zone}>{zone}</option>)}
                      </Select>
                    </div>
                  </div>
                </div>
              )}

              {step === 1 && (
                <div className="animate-fade-up">
                  <div className="flex items-center gap-2 text-sm font-bold text-slate-900"><Target className="h-4 w-4 text-ink-600" /> Ideal customer profile</div>
                  <p className="mt-1.5 text-sm text-slate-500">Define who Connector should find and what makes them a good fit.</p>
                  <div className="mt-5 space-y-5">
                    <div>
                      <label htmlFor="onb-product" className="label">What do you sell?</label>
                      <Textarea id="onb-product" value={form.productDescription} onChange={(event) => update("productDescription", event.target.value)} placeholder="Describe your product, the problem it solves and who it helps." />
                      <p className="mt-1.5 text-xs text-slate-500">At least 10 characters. This shapes every email Dottie writes.</p>
                    </div>
                    <div className="grid gap-4 sm:grid-cols-2">
                      <TagInput id="onb-titles" label="Job titles" value={form.icp.titles} onChange={(value) => updateIcp("titles", value)} placeholder="VP Revenue, type and press Enter" hint="Type and press Enter or comma to add." />
                      <TagInput id="onb-industries" label="Industries" value={form.icp.industries} onChange={(value) => updateIcp("industries", value)} placeholder="SaaS, type and press Enter" hint="Type and press Enter or comma to add." />
                      <TagInput id="onb-locations" label="Locations" value={form.icp.locations} onChange={(value) => updateIcp("locations", value)} placeholder="United States, type and press Enter" hint="Type and press Enter or comma to add." />
                      <div>
                        <label htmlFor="onb-keywords" className="label">Keywords</label>
                        <Input id="onb-keywords" value={form.icp.keywords} onChange={(event) => updateIcp("keywords", event.target.value)} placeholder="funding, expansion, hiring" />
                        <p className="mt-1.5 text-xs text-slate-500">Extra signals for lead scoring, separated by commas.</p>
                      </div>
                    </div>
                    <div className="grid gap-4 sm:grid-cols-2">
                      <div>
                        <label htmlFor="onb-min" className="label">Min employees</label>
                        <Input id="onb-min" type="number" min={0} value={form.icp.employeeMin ?? ""} onChange={(event) => updateIcp("employeeMin", event.target.value === "" ? undefined : Number(event.target.value))} placeholder="10" />
                      </div>
                      <div>
                        <label htmlFor="onb-max" className="label">Max employees</label>
                        <Input id="onb-max" type="number" min={0} value={form.icp.employeeMax ?? ""} onChange={(event) => updateIcp("employeeMax", event.target.value === "" ? undefined : Number(event.target.value))} placeholder="500" />
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {step === 2 && (
                <div className="animate-fade-up">
                  <div className="flex items-center gap-2 text-sm font-bold text-slate-900"><Sparkles className="h-4 w-4 text-ink-600" /> Messaging tone</div>
                  <p className="mt-1.5 text-sm text-slate-500">Choose how Dottie should sound when drafting emails and replies.</p>
                  <div className="mt-5 grid gap-2.5 sm:grid-cols-2">
                    {TONES.map((tone) => (
                      <button
                        key={tone.value}
                        type="button"
                        onClick={() => update("tone", tone.value)}
                        aria-pressed={form.tone === tone.value}
                        className={cn(
                          "rounded-2xl border p-4 text-left transition focus:outline-none focus-visible:ring-4 focus-visible:ring-ink-100",
                          form.tone === tone.value ? "border-ink-400 bg-ink-50/70 ring-2 ring-ink-100" : "border-slate-200 bg-white hover:border-ink-200 hover:bg-slate-50",
                        )}
                      >
                        <div className="flex items-center justify-between gap-3">
                          <span className="text-sm font-bold text-slate-900">{tone.label}</span>
                          {form.tone === tone.value && <Check className="h-4 w-4 text-ink-600" />}
                        </div>
                        <p className="mt-1 text-xs text-slate-500">{tone.description}</p>
                      </button>
                    ))}
                  </div>
                  <div className="mt-5 rounded-2xl border border-slate-100 bg-slate-50/70 p-4">
                    <p className="text-[11px] font-bold uppercase tracking-wide text-slate-500">Example opening line</p>
                    <p className="mt-2 text-sm leading-6 text-slate-700">&ldquo;{toneSample}&rdquo;</p>
                  </div>
                </div>
              )}

              {step === 3 && (
                <div className="animate-fade-up">
                  <div className="flex items-center gap-2 text-sm font-bold text-slate-900"><Plug className="h-4 w-4 text-ink-600" /> Integrations &amp; launch</div>
                  <p className="mt-1.5 text-sm text-slate-500">Connect tools now or later — nothing here blocks your setup.</p>

                  <div className="mt-5 grid gap-2.5 sm:grid-cols-3">
                    {(integrations.length ? integrations : [
                      { provider: "google", connected: false, configured: false, mode: "unconfigured" },
                      { provider: "apollo", connected: false, configured: false, mode: "unconfigured" },
                      { provider: "openai", connected: false, configured: false, mode: "unconfigured" },
                    ] as IntegrationStatus[]).map((integration) => (
                      <div key={integration.provider} className="rounded-2xl border border-slate-200 bg-white p-4">
                        <div className="flex items-center justify-between gap-2">
                          <p className="text-sm font-bold capitalize text-slate-900">{integration.provider === "google" ? "Google" : integration.provider}</p>
                          {integration.connected ? <CheckCircle2 className="h-4 w-4 text-emerald-500" /> : <span className="h-2 w-2 rounded-full bg-slate-300" />}
                        </div>
                        <p className="mt-1.5 text-xs text-slate-500">{integration.connected ? "Connected" : integration.mode === "local" ? "Available in demo mode" : "Not connected"}</p>
                      </div>
                    ))}
                  </div>
                  <Link href="/integrations" className="btn-secondary mt-4">Manage integrations</Link>

                  <div className="mt-6 rounded-2xl border border-ink-100 bg-ink-50/60 p-4">
                    <p className="text-xs font-bold uppercase tracking-wide text-ink-700">Your workspace at a glance</p>
                    <dl className="mt-3 grid gap-2 text-sm text-slate-600 sm:grid-cols-2">
                      <div><dt className="text-xs text-slate-500">Owner</dt><dd className="font-semibold text-slate-800">{form.fullName || "—"}</dd></div>
                      <div><dt className="text-xs text-slate-500">Company</dt><dd className="font-semibold text-slate-800">{form.company || "—"}</dd></div>
                      <div><dt className="text-xs text-slate-500">ICP signals</dt><dd className="font-semibold text-slate-800">{form.icp.titles.length + form.icp.industries.length + form.icp.locations.length} added</dd></div>
                      <div><dt className="text-xs text-slate-500">Tone</dt><dd className="font-semibold capitalize text-slate-800">{form.tone}</dd></div>
                    </dl>
                  </div>
                </div>
              )}
            </div>

            {error && <p role="alert" className="mt-6 rounded-xl border border-rose-100 bg-rose-50 px-3 py-2.5 text-sm text-rose-700">{error}</p>}

            <div className="mt-8 flex items-center justify-between gap-3 border-t border-slate-100 pt-5">
              <Button type="button" variant="secondary" onClick={goBack} disabled={step === 0 || busy}>
                <ArrowLeft className="h-4 w-4" /> Back
              </Button>
              {step < STEPS.length - 1 ? (
                <Button type="button" onClick={goNext}>Continue <ArrowRight className="h-4 w-4" /></Button>
              ) : (
                <Button type="button" onClick={finish} loading={busy}>
                  Finish setup <Check className="h-4 w-4" />
                </Button>
              )}
            </div>
          </div>
          <p className="mt-5 text-center text-xs text-slate-500">You can update these details anytime in Settings.</p>
        </div>
      </div>
    </main>
  );
}
