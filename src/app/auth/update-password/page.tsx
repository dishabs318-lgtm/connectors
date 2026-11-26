"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useState, type FormEvent } from "react";
import { ArrowRight, CheckCircle2, KeyRound } from "lucide-react";
import { AuthShell } from "@/components/landing/auth-shell";
import { Button, Input } from "@/components/ui/primitives";
import { useToast } from "@/components/ui/toast";
import { post } from "@/lib/client/api";
import { safeError } from "@/lib/utils";

function UpdatePasswordForm() {
  const params = useSearchParams();
  const { toast } = useToast();
  const [token, setToken] = useState(params.get("token") || "");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    if (!token.trim()) { setError("Enter the reset token from your email."); return; }
    if (password.length < 8) { setError("Use a password with at least 8 characters."); return; }
    if (password !== confirmPassword) { setError("Passwords do not match."); return; }
    setBusy(true);
    try {
      await post("/api/auth/reset", { token: token.trim(), password });
      setDone(true);
      toast("Password updated", "Sign in with your new password.", "success");
    } catch (caught) {
      const message = safeError(caught);
      setError(message);
      toast("Reset failed", message, "error");
    } finally {
      setBusy(false);
    }
  }

  if (done) {
    return (
      <div className="mt-7 rounded-2xl border border-emerald-100 bg-emerald-50/70 p-5">
        <CheckCircle2 className="h-6 w-6 text-emerald-600" />
        <p className="mt-3 text-sm leading-6 text-emerald-900">Your password is updated. You can sign in now.</p>
        <Link href="/login" className="btn-primary mt-5 w-full">Continue to sign in <ArrowRight className="h-4 w-4" /></Link>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="mt-7 space-y-4" noValidate>
      <div>
        <label htmlFor="update-token" className="label">Reset token</label>
        <Input id="update-token" value={token} onChange={(event) => setToken(event.target.value)} placeholder="Token from your reset link" required />
        {!params.get("token") && <p className="mt-1.5 text-xs text-slate-500">No token was found in the link. Paste the one you received.</p>}
      </div>
      <div>
        <label htmlFor="update-password" className="label">New password</label>
        <div className="relative">
          <KeyRound className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
          <Input id="update-password" type="password" autoComplete="new-password" placeholder="At least 8 characters" value={password} onChange={(event) => setPassword(event.target.value)} className="pl-10" required />
        </div>
      </div>
      <div>
        <label htmlFor="update-confirm" className="label">Confirm new password</label>
        <Input id="update-confirm" type="password" autoComplete="new-password" placeholder="Repeat your new password" value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} required />
      </div>
      {error && <p role="alert" className="rounded-xl border border-rose-100 bg-rose-50 px-3 py-2.5 text-sm text-rose-700">{error}</p>}
      <Button type="submit" loading={busy} className="w-full">Update password <ArrowRight className="h-4 w-4" /></Button>
    </form>
  );
}

export default function UpdatePasswordPage() {
  return (
    <AuthShell
      title="Choose a new password"
      description="Set a strong password to secure your Connector workspace."
      footer={<Link href="/login" className="font-semibold text-ink-600 hover:underline">Back to sign in</Link>}
    >
      <Suspense fallback={<p className="py-10 text-center text-sm text-slate-500">Loading reset details…</p>}>
        <UpdatePasswordForm />
      </Suspense>
    </AuthShell>
  );
}
