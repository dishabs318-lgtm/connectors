"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { ArrowRight, CheckCircle2, Eye, EyeOff, KeyRound, Mail, UserRound } from "lucide-react";
import { AuthShell } from "@/components/landing/auth-shell";
import { Button, Input } from "@/components/ui/primitives";
import { useToast } from "@/components/ui/toast";
import { apiFetch, post } from "@/lib/client/api";
import { safeError } from "@/lib/utils";

interface SignupResponse {
  needsConfirmation?: boolean;
  message?: string;
  redirect?: string;
}

interface SessionInfo {
  isLocal?: boolean;
  demo?: { email: string; password: string } | null;
}

export default function SignupPage() {
  const router = useRouter();
  const { toast } = useToast();
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [demo, setDemo] = useState<{ email: string; password: string } | null>(null);

  useEffect(() => {
    let active = true;
    apiFetch<SessionInfo>("/api/auth/session")
      .then((session) => {
        if (active && session.isLocal && session.demo) setDemo(session.demo);
      })
      .catch(() => undefined);
    return () => { active = false; };
  }, []);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    if (!fullName.trim()) { setError("Enter your full name."); return; }
    if (!email.trim()) { setError("Enter your email address."); return; }
    if (password.length < 8) { setError("Use a password with at least 8 characters."); return; }
    if (password !== confirmPassword) { setError("Passwords do not match."); return; }

    setBusy(true);
    try {
      const result = await post<SignupResponse>("/api/auth/signup", { email: email.trim(), password, fullName: fullName.trim() });
      if (result.needsConfirmation) {
        const message = result.message || "Check your inbox to confirm your email address.";
        setConfirmation(message);
        toast("Check your email", message, "success");
        return;
      }
      toast("Workspace created", "Let's set up Connector for your team.", "success");
      router.push(result.redirect || "/onboarding");
      router.refresh();
    } catch (caught) {
      const message = safeError(caught);
      setError(message);
      toast("Sign up failed", message, "error");
    } finally {
      setBusy(false);
    }
  }

  if (confirmation) {
    return (
      <AuthShell
        title="Confirm your email"
        description="One more step before your workspace is ready."
        footer={<Link href="/login" className="font-semibold text-ink-600 hover:underline">Back to sign in</Link>}
      >
        <div className="mt-7 rounded-2xl border border-emerald-100 bg-emerald-50/70 p-5">
          <CheckCircle2 className="h-6 w-6 text-emerald-600" />
          <p className="mt-3 text-sm font-semibold text-emerald-900">{confirmation}</p>
          <p className="mt-2 text-sm leading-6 text-emerald-800">Follow the link in the email, then come back here to sign in.</p>
        </div>
      </AuthShell>
    );
  }

  return (
    <AuthShell
      title="Create your workspace"
      description="Set up Connector in a couple of minutes. No credit card needed to explore."
      footer={<>Already have an account? <Link href="/login" className="font-semibold text-ink-600 hover:underline">Sign in</Link></>}
    >
      <form onSubmit={handleSubmit} className="mt-7 space-y-4" noValidate>
        <div>
          <label htmlFor="signup-name" className="label">Full name</label>
          <div className="relative">
            <UserRound className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
            <Input id="signup-name" autoComplete="name" placeholder="Alex Morgan" value={fullName} onChange={(event) => setFullName(event.target.value)} className="pl-10" required />
          </div>
        </div>
        <div>
          <label htmlFor="signup-email" className="label">Work email</label>
          <div className="relative">
            <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
            <Input id="signup-email" type="email" autoComplete="email" placeholder="you@company.com" value={email} onChange={(event) => setEmail(event.target.value)} className="pl-10" required />
          </div>
        </div>
        <div>
          <label htmlFor="signup-password" className="label">Password</label>
          <div className="relative">
            <KeyRound className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
            <Input id="signup-password" type={showPassword ? "text" : "password"} autoComplete="new-password" placeholder="At least 8 characters" value={password} onChange={(event) => setPassword(event.target.value)} className="px-10" required />
            <button
              type="button"
              onClick={() => setShowPassword((current) => !current)}
              aria-label={showPassword ? "Hide password" : "Show password"}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            >
              {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
        </div>
        <div>
          <label htmlFor="signup-confirm" className="label">Confirm password</label>
          <Input id="signup-confirm" type={showPassword ? "text" : "password"} autoComplete="new-password" placeholder="Repeat your password" value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} required />
        </div>
        {error && <p role="alert" className="rounded-xl border border-rose-100 bg-rose-50 px-3 py-2.5 text-sm text-rose-700">{error}</p>}
        <Button type="submit" loading={busy} className="w-full">
          Create account <ArrowRight className="h-4 w-4" />
        </Button>
      </form>

      {demo && (
        <div className="mt-6 rounded-2xl border border-slate-200 bg-white/70 p-4">
          <p className="text-xs font-bold uppercase tracking-wide text-slate-500">Just looking around?</p>
          <p className="mt-1.5 text-xs leading-5 text-slate-600">The local demo account is available at <span className="font-semibold text-slate-800">{demo.email}</span> / <span className="font-semibold text-slate-800">{demo.password}</span>.</p>
          <Link href="/login" className="mt-2 inline-block text-xs font-bold text-ink-700 hover:underline">Sign in with the demo</Link>
        </div>
      )}
    </AuthShell>
  );
}
