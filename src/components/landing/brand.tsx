import Link from "next/link";
import { cn } from "@/lib/utils";

export function Brand({ className, compact = false, href = "/" }: { className?: string; compact?: boolean; href?: string }) {
  return (
    <Link href={href} className={cn("inline-flex items-center gap-2.5", className)} aria-label="Connector home">
      <span className="relative flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-ink-600 via-violet-500 to-sky-400 text-white shadow-sm">
        <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="h-5 w-5">
          <rect x="3" y="4" width="6.5" height="6.5" rx="2" fill="white" fillOpacity="0.95" />
          <rect x="14.5" y="13.5" width="6.5" height="6.5" rx="2" fill="white" fillOpacity="0.95" />
          <path d="M9.5 7.25h3.25a3.5 3.5 0 0 1 3.5 3.5V13.5" stroke="white" strokeWidth="1.8" strokeLinecap="round" />
        </svg>
      </span>
      {!compact && <span className="text-lg font-bold tracking-tight text-slate-950">Connector</span>}
    </Link>
  );
}
