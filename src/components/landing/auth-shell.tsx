import type { ReactNode } from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { Brand } from "./brand";

export function AuthShell({ title, description, children, footer }: {
  title: string; description: string; children: ReactNode; footer?: ReactNode;
}) {
  return (
    <main className="relative min-h-screen overflow-hidden bg-surface">
      <div className="grid-pattern pointer-events-none absolute inset-0 opacity-60" aria-hidden="true" />
      <div className="pointer-events-none absolute -top-40 left-1/2 h-[420px] w-[760px] -translate-x-1/2 rounded-full bg-ink-200/50 blur-3xl" aria-hidden="true" />
      <div className="relative mx-auto flex min-h-screen w-full max-w-6xl flex-col px-5 py-6 sm:px-8">
        <div className="flex items-center justify-between gap-4">
          <Brand />
          <Link href="/" className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-500 transition hover:text-slate-900">
            <ArrowLeft className="h-4 w-4" /> Back to home
          </Link>
        </div>
        <div className="flex flex-1 items-center justify-center py-10 sm:py-14">
          <div className="w-full max-w-md animate-fade-up">
            <div className="card p-6 shadow-lift sm:p-8">
              <h1 className="text-2xl font-bold tracking-tight text-slate-950">{title}</h1>
              <p className="mt-2 text-sm leading-6 text-slate-500">{description}</p>
              {children}
            </div>
            {footer && <div className="mt-5 text-center text-sm text-slate-500">{footer}</div>}
          </div>
        </div>
        <p className="pb-1 text-center text-xs text-slate-400">© {new Date().getFullYear()} Connector</p>
      </div>
    </main>
  );
}
