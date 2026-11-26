"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { ArrowRight, CheckCircle2, KeyRound, Mail } from "lucide-react";
import { AuthShell } from "@/components/landing/auth-shell";
import { Button, Input } from "@/components/ui/primitives";
import { useToast } from "@/components/ui/toast";
import { post } from "@/lib/client/api";
import { safeError } from "@/lib/utils";

interface ResetRequestResponse {
  sent?: boolean;
  devToken?: string;
  message?: string;
}

export default function ForgotPasswordPage() {
  const { toast } = useToast();
  const [email, setEmail] = useState("");
  const [token, setToken] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [devToken, setDevToken] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [resetBusy, setResetBusy] = useState(false);
  const [complete, setComplete] = useState(false);

  async function handleRequest(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    if (!email.trim()) { setError("Enter your email address."); return; }
    setBusy(true);
    try {
      const result = await post<ResetRequestResponse>("/api/auth/reset", { email: email.trim() });
      setMessage(result.message || (result.devToken ? "A local reset token is ready below." : "If an account exists, a reset link has been sent. Check your inbox."));
      if (result.devToken) {
        setDevToken(result.devToken);
        setToken(result.devToken);
      }
      toast("Reset requested", result.devToken ? "Use the local token below to set a new password." : "Check your inbox for the reset link.", "success");
    } catch (caught) {
      const failure = safeError(caught);
      setError(failure);
      toast("Request failed", failure, "error");
    } finally {
      setBusy(false);
    }
  }

  async function handleReset(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    if (!token.trim()) { setError("Enter your reset token."); return; }
    if (password.length < 8) { setError("Use a password with at least 8 characters."); return; }
    if (password !== confirmPassword) { setError("Passwords do not match."); return; }
    setResetBusy(true);
    try {
      await post("/api/auth/reset", { token: token.trim(), password });
      setComplete(true);
      toast("Password updated", "You can now sign in with your new password.", "success");
    } catch (caught) {
      const failure = safeError(caught);
      setError(failure);
      toast("Reset failed", failure, "error");
    } finally {
      setResetBusy(false);
    }
  }

  if (complete) {
    return (
      <AuthShell
        title="Password updated"
        description="Your password has been changed successfully."
        footer={<Link href="/login" className="font-semibold text-ink-600 hover:underline">Back to sign in</Link>}
      >
        <div className="mt-7 rounded-2xl border border-emerald-100 bg-emerald-50/70 p-5">
          <CheckCircle2 className="h-6 w-6 text-emerald-600" />
          <p className="mt-3 text-sm leading-6 text-emerald-900">You&apos;re all set. Sign in with your new password to continue.</p>
          <Link href="/login" className="btn-primary mt-5 w-full">Go to sign in <ArrowRight className="h-4 w-4" /></Link>
        </div>
      </AuthShell>
    );
  }

  return (
    <AuthShell
      title="Reset your password"
      description="Enter your email and we'll help you get back into your workspace."
      footer={<Link href="/login" className="font-semibold text-ink-600 hover:underline">Back to sign in</Link>}
    >
      <form onSubmit={handleRequest} className="mt-7 space-y-4" noValidate>
        <div>
          <label htmlFor="reset-email" className="label">Email address</label>
          <div className="relative">
            <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
            <Input id="reset-email" type="email" autoComplete="email" placeholder="you@company.com" value={email} onChange={(event) => setEmail(event.target.value)} className="pl-10" required />
          </div>
        </div>
        {error && !message && <p role="alert" className="rounded-xl border border-rose-100 bg-rose-50 px-3 py-2.5 text-sm text-rose-700">{error}</p>}
        <Button type="submit" loading={busy} className="w-full">
          Send reset instructions <ArrowRight className="h-4 w-4" />
        </Button>
      </form>

      {message && (
        <div className="mt-5 rounded-2xl border border-ink-100 bg-ink-50/60 p-4">
          <p className="text-sm leading-6 text-slate-700">{message}</p>
          {devToken && (
            <div className="mt-3 rounded-xl border border-dashed border-ink-200 bg-white p-3">
              <p className="text-[11px] font-bold uppercase tracking-wide text-ink-700">Local reset token</p>
              <code className="mt-2 block break-all text-xs text-slate-700">{devToken}</code>
              <p className="mt-2 text-[11px] leading-5 text-slate-500">Use this token below to set a new password without an email provider.</p>
            </div>
          )}
        </div>
      )}

      {message && (
        <form onSubmit={handleReset} className="mt-5 space-y-4 border-t border-slate-100 pt-5" noValidate>
          <div>
            <label htmlFor="reset-token" className="label">Reset token</label>
            <Input id="reset-token" value={token} onChange={(event) => setToken(event.target.value)} placeholder="Paste your reset token" required />
          </div>
          <div>
            <label htmlFor="reset-password" className="label">New password</label>
            <div className="relative">
              <KeyRound className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
              <Input id="reset-password" type="password" autoComplete="new-password" placeholder="At least 8 characters" value={password} onChange={(event) => setPassword(event.target.value)} className="pl-10" required />
            </div>
          </div>
          <div>
            <label htmlFor="reset-confirm" className="label">Confirm new password</label>
            <Input id="reset-confirm" type="password" autoComplete="new-password" placeholder="Repeat your new password" value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} required />
          </div>
          {error && message && <p role="alert" className="rounded-xl border border-rose-100 bg-rose-50 px-3 py-2.5 text-sm text-rose-700">{error}</p>}
          <Button type="submit" loading={resetBusy} className="w-full">Set new password</Button>
        </form>
      )}
    </AuthShell>
  );
}
