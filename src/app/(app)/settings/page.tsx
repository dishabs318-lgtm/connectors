"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { BadgeCheck, Briefcase, Building2, Globe2, Save, Sparkles, Target, Undo2, UserRound } from "lucide-react";
import { apiFetch, patch } from "@/lib/client/api";
import { Badge, Button, Card, Input, SectionHeader, Select, Skeleton, Textarea } from "@/components/ui/primitives";
import { useToast } from "@/components/ui/toast";
import type { Profile } from "@/lib/types";
import { formatDate, safeError } from "@/lib/utils";

const TONES = ["professional", "consultative", "direct", "friendly", "executive"] as const;

interface SettingsForm {
  fullName: string;
  company: string;
  role: string;
  timezone: string;
  tone: string;
  productDescription: string;
  titles: string;
  industries: string;
  locations: string;
  keywords: string;
  employeeMin: string;
  employeeMax: string;
}

function asList(value: string[] | undefined): string {
  return Array.isArray(value) ? value.join(", ") : "";
}

function splitList(value: string): string[] {
  return value.split(",").map((item) => item.trim()).filter(Boolean);
}

function formFromProfile(profile: Profile | null): SettingsForm {
  const keywords = profile?.icp?.keywords;
  const employeeMin = profile?.icp?.employeeMin;
  const employeeMax = profile?.icp?.employeeMax;
  return {
    fullName: profile?.fullName || "",
    company: profile?.company || "",
    role: profile?.role || "",
    timezone: profile?.timezone || "UTC",
    tone: profile?.tone || "professional",
    productDescription: profile?.productDescription || "",
    titles: asList(profile?.icp?.titles),
    industries: asList(profile?.icp?.industries),
    locations: asList(profile?.icp?.locations),
    keywords: typeof keywords === "string" ? keywords : "",
    employeeMin: typeof employeeMin === "number" ? String(employeeMin) : "",
    employeeMax: typeof employeeMax === "number" ? String(employeeMax) : "",
  };
}

export default function SettingsPage() {
  const router = useRouter();
  const { toast } = useToast();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [form, setForm] = useState<SettingsForm>(formFromProfile(null));
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    const result = await apiFetch<{ profile: Profile | null }>("/api/settings");
    setProfile(result.profile);
    setForm(formFromProfile(result.profile));
  }, []);

  useEffect(() => {
    void load()
      .catch((error) => toast("Could not load settings", safeError(error), "error"))
      .finally(() => setLoading(false));
  }, [load, toast]);

  function update<K extends keyof SettingsForm>(key: K, value: SettingsForm[K]) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  async function save() {
    if (!form.fullName.trim()) {
      toast("Name is required", "Add your full name before saving.", "error");
      return;
    }
    if (!form.timezone.trim()) {
      toast("Timezone is required", "Use a value such as UTC or America/New_York.", "error");
      return;
    }
    if (form.productDescription.trim().length < 10) {
      toast("Add more product detail", "Describe your product in at least 10 characters.", "error");
      return;
    }
    const min = form.employeeMin.trim() ? Number(form.employeeMin) : null;
    const max = form.employeeMax.trim() ? Number(form.employeeMax) : null;
    if ((min !== null && (!Number.isInteger(min) || min < 0)) || (max !== null && (!Number.isInteger(max) || max < 0))) {
      toast("Invalid company size", "Employee limits must be whole, non-negative numbers.", "error");
      return;
    }
    if (min !== null && max !== null && min > max) {
      toast("Invalid company size", "The minimum cannot be greater than the maximum.", "error");
      return;
    }

    setSaving(true);
    try {
      const result = await patch<{ profile: Profile }>("/api/settings", {
        fullName: form.fullName.trim(),
        company: form.company.trim(),
        role: form.role.trim(),
        timezone: form.timezone.trim(),
        tone: form.tone,
        productDescription: form.productDescription.trim(),
        icp: {
          titles: splitList(form.titles),
          industries: splitList(form.industries),
          locations: splitList(form.locations),
          keywords: form.keywords.trim(),
          ...(min !== null ? { employeeMin: min } : {}),
          ...(max !== null ? { employeeMax: max } : {}),
        },
        onboardingComplete: true,
      });
      setProfile(result.profile);
      setForm(formFromProfile(result.profile));
      toast("Settings saved", "Your profile and Dottie's context are up to date.", "success");
      router.refresh();
    } catch (error) {
      toast("Could not save settings", safeError(error), "error");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div>
      <SectionHeader
        title="Settings"
        description="Tune your profile, outbound voice and ideal customer profile so Connector writes like you."
        action={
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" onClick={() => setForm(formFromProfile(profile))} disabled={loading || saving}><Undo2 className="h-4 w-4" /> Reset</Button>
            <Button onClick={() => void save()} loading={saving} disabled={loading}><Save className="h-4 w-4" /> Save changes</Button>
          </div>
        }
      />

      {loading ? (
        <div className="grid gap-5 lg:grid-cols-2">
          {[0, 1, 2, 3].map((index) => <Card key={index} className="p-6"><Skeleton className="h-5 w-40" /><Skeleton className="mt-5 h-10 w-full" /><Skeleton className="mt-4 h-10 w-full" /><Skeleton className="mt-4 h-24 w-full" /></Card>)}
        </div>
      ) : (
        <div className="grid gap-5 lg:grid-cols-2">
          <Card className="p-5 sm:p-6">
            <div className="mb-5 flex items-center gap-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600"><UserRound className="h-5 w-5" /></span>
              <div>
                <h2 className="text-base font-bold text-slate-900">Your profile</h2>
                <p className="text-xs text-slate-500">Used to personalize outreach.</p>
              </div>
            </div>
            <div className="space-y-4">
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-600" htmlFor="settings-name">Full name</label>
                <Input id="settings-name" value={form.fullName} onChange={(event) => update("fullName", event.target.value)} placeholder="Alex Morgan" />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-600" htmlFor="settings-email">Email</label>
                <Input id="settings-email" value={profile?.email || ""} readOnly className="bg-slate-50 text-slate-500" />
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-slate-600" htmlFor="settings-company">Company</label>
                  <Input id="settings-company" value={form.company} onChange={(event) => update("company", event.target.value)} placeholder="Acme Inc." />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-slate-600" htmlFor="settings-role">Role</label>
                  <Input id="settings-role" value={form.role} onChange={(event) => update("role", event.target.value)} placeholder="Head of Sales" />
                </div>
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-600" htmlFor="settings-timezone">Timezone</label>
                <Input id="settings-timezone" value={form.timezone} onChange={(event) => update("timezone", event.target.value)} placeholder="America/New_York" />
                <p className="mt-1 text-[11px] text-slate-400">Used when finding open meeting slots.</p>
              </div>
            </div>
          </Card>

          <Card className="p-5 sm:p-6">
            <div className="mb-5 flex items-center gap-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-violet-50 text-violet-600"><Sparkles className="h-5 w-5" /></span>
              <div>
                <h2 className="text-base font-bold text-slate-900">Outbound voice</h2>
                <p className="text-xs text-slate-500">How Dottie writes emails and replies.</p>
              </div>
            </div>
            <div className="space-y-4">
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-600" htmlFor="settings-tone">Tone</label>
                <Select id="settings-tone" value={form.tone} onChange={(event) => update("tone", event.target.value)}>
                  {TONES.map((tone) => <option key={tone} value={tone}>{tone.charAt(0).toUpperCase() + tone.slice(1)}</option>)}
                </Select>
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-600" htmlFor="settings-product">Product description</label>
                <Textarea id="settings-product" rows={6} value={form.productDescription} onChange={(event) => update("productDescription", event.target.value)} placeholder="We help revenue teams…" />
                <p className="mt-1 text-[11px] text-slate-400">Minimum 10 characters. This shapes generated sequences.</p>
              </div>
            </div>
          </Card>

          <Card className="p-5 sm:p-6 lg:col-span-2">
            <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600"><Target className="h-5 w-5" /></span>
                <div>
                  <h2 className="text-base font-bold text-slate-900">Ideal customer profile</h2>
                  <p className="text-xs text-slate-500">Separate multiple values with commas.</p>
                </div>
              </div>
              {profile?.onboardingComplete && <Badge tone="green"><BadgeCheck className="mr-1 h-3.5 w-3.5" /> Onboarding complete</Badge>}
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-slate-600" htmlFor="settings-titles"><Briefcase className="h-3.5 w-3.5" /> Job titles</label>
                <Input id="settings-titles" value={form.titles} onChange={(event) => update("titles", event.target.value)} placeholder="VP Sales, Head of Growth" />
              </div>
              <div>
                <label className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-slate-600" htmlFor="settings-industries"><Building2 className="h-3.5 w-3.5" /> Industries</label>
                <Input id="settings-industries" value={form.industries} onChange={(event) => update("industries", event.target.value)} placeholder="SaaS, Fintech" />
              </div>
              <div>
                <label className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-slate-600" htmlFor="settings-locations"><Globe2 className="h-3.5 w-3.5" /> Locations</label>
                <Input id="settings-locations" value={form.locations} onChange={(event) => update("locations", event.target.value)} placeholder="United States, Canada" />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-600" htmlFor="settings-keywords">Keywords</label>
                <Input id="settings-keywords" value={form.keywords} onChange={(event) => update("keywords", event.target.value)} placeholder="outbound, pipeline" />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-600" htmlFor="settings-min">Minimum employees</label>
                <Input id="settings-min" type="number" min={0} value={form.employeeMin} onChange={(event) => update("employeeMin", event.target.value)} placeholder="10" />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-600" htmlFor="settings-max">Maximum employees</label>
                <Input id="settings-max" type="number" min={0} value={form.employeeMax} onChange={(event) => update("employeeMax", event.target.value)} placeholder="500" />
              </div>
            </div>
            {profile && <p className="mt-5 text-[11px] text-slate-400">Last saved {formatDate(profile.updatedAt, true)}</p>}
          </Card>
        </div>
      )}

      {!loading && (
        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <p className="text-xs text-slate-500">Changes to tone and ICP affect newly generated emails and Dottie recommendations.</p>
          <div className="flex gap-2">
            <Button variant="secondary" onClick={() => setForm(formFromProfile(profile))} disabled={saving}><Undo2 className="h-4 w-4" /> Reset</Button>
            <Button onClick={() => void save()} loading={saving}><Save className="h-4 w-4" /> Save changes</Button>
          </div>
        </div>
      )}
    </div>
  );
}
