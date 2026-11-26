"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { ArrowRight, Eye, EyeOff, KeyRound, Mail } from "lucide-react";
import { AuthShell } from "@/components/landing/auth-shell";
import { Button, Input } from "@/components/ui/primitives";
import { useToast } from "@/components/ui/toast";
import { apiFetch, post } from "@/lib/client/api";
import { safeError } from "@/lib/utils";

interface SessionInfo {
  isLocal?: boolean;
  demo?: { email: string; password: string } | null;
}

function LoginForm() {
  const router = useRouter();
  const { toast } = useToast();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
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
    if (!email.trim() || !password) {
      setError("Enter both your email and password.");
      return;
    }
    setBusy(true);
    try {
      await post("/api/auth/signin", { email: email.trim(), password });
      toast("Welcome back", "You are signed in to Connector.", "success");
      router.push("/dashboard");
      router.refresh();
    } catch (caught) {
      const message = safeError(caught);
      setError(message);
      toast("Sign in failed", message, "error");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <form onSubmit={handleSubmit} className="mt-7 space-y-4" noValidate>
        <div>
          <label htmlFor="login-email" className="label">Email address</label>
          <div className="relative">
            <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
            <Input id="login-email" type="email" autoComplete="email" placeholder="you@company.com" value={email} onChange={(event) => setEmail(event.target.value)} className="pl-10" required />
          </div>
        </div>
        <div>
          <div className="flex items-center justify-between gap-3">
            <label htmlFor="login-password" className="label">Password</label>
            <Link href="/forgot-password" className="mb-1.5 text-xs font-semibold text-ink-600 hover:underline">Forgot password?</Link>
          </div>
          <div className="relative">
            <KeyRound className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
            <Input id="login-password" type={showPassword ? "text" : "password"} autoComplete="current-password" placeholder="Your password" value={password} onChange={(event) => setPassword(event.target.value)} className="px-10" required />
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
        {error && <p role="alert" className="rounded-xl border border-rose-100 bg-rose-50 px-3 py-2.5 text-sm text-rose-700">{error}</p>}
        <Button type="submit" loading={busy} className="w-full">
          Sign in <ArrowRight className="h-4 w-4" />
        </Button>
      </form>

      {demo && (
        <div className="mt-6 rounded-2xl border border-ink-100 bg-ink-50/70 p-4">
          <p className="text-xs font-bold uppercase tracking-wide text-ink-700">Local demo account</p>
          <p className="mt-1.5 text-xs leading-5 text-slate-600">Use these credentials to explore Connector in local mode.</p>
          <div className="mt-3 space-y-1 text-xs text-slate-600">
            <p><span className="font-semibold text-slate-700">Email:</span> {demo.email}</p>
            <p><span className="font-semibold text-slate-700">Password:</span> {demo.password}</p>
          </div>
          <button
            type="button"
            onClick={() => { setEmail(demo.email); setPassword(demo.password); setError(""); }}
            className="mt-3 text-xs font-bold text-ink-700 underline-offset-2 hover:underline"
          >
            Fill demo credentials
          </button>
        </div>
      )}
    </>
  );
}

export default function LoginPage() {
  return (
    <AuthShell
      title="Welcome back"
      description="Sign in to pick up where your pipeline left off."
      footer={<>New to Connector? <Link href="/signup" className="font-semibold text-ink-600 hover:underline">Create an account</Link></>}
    >
      <LoginForm />
    </AuthShell>
  );
}
