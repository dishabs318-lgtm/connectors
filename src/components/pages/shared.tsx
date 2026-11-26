"use client";

import { useEffect, useState, type ComponentProps } from "react";
import { Check, Copy } from "lucide-react";
import { Badge, Button, Card, Skeleton } from "@/components/ui/primitives";
import { useToast } from "@/components/ui/toast";
import { cn, safeError } from "@/lib/utils";

export type Tone = NonNullable<ComponentProps<typeof Badge>["tone"]>;

const TONES: Record<string, Tone> = {
  positive: "green",
  success: "green",
  connected: "green",
  applied: "green",
  read: "green",
  active: "green",
  healthy: "green",
  negative: "rose",
  critical: "rose",
  cancelled: "rose",
  error: "rose",
  failed: "rose",
  unread: "rose",
  high: "amber",
  medium: "amber",
  pending: "amber",
  paused: "amber",
  warning: "amber",
  question: "blue",
  info: "blue",
  local: "blue",
  scheduled: "blue",
  draft: "blue",
  neutral: "slate",
  completed: "slate",
  dismissed: "slate",
  configured: "slate",
  low: "slate",
  meeting: "purple",
  opportunity: "purple",
  outofoffice: "indigo",
  reply: "indigo",
  dottie: "purple",
};

export function badgeTone(value: string | null | undefined): Tone {
  const key = (value || "").toLowerCase().replace(/[\s_-]+/g, "");
  return TONES[key] || "slate";
}

export function LoadingCards({ count = 3, className }: { count?: number; className?: string }) {
  return (
    <div className={cn("grid gap-4 md:grid-cols-2 xl:grid-cols-3", className)}>
      {Array.from({ length: count }, (_, index) => (
        <Card key={index} className="p-5">
          <div className="flex items-center gap-3">
            <Skeleton className="h-10 w-10 rounded-xl" />
            <div className="flex-1 space-y-2">
              <Skeleton className="h-3.5 w-2/3" />
              <Skeleton className="h-3 w-1/2" />
            </div>
          </div>
          <Skeleton className="mt-5 h-3 w-full" />
          <Skeleton className="mt-2 h-3 w-5/6" />
          <Skeleton className="mt-5 h-9 w-full" />
        </Card>
      ))}
    </div>
  );
}

export function CopySnippet({ title, code }: { title: string; code: string }) {
  const { toast } = useToast();
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 2000);
    return () => clearTimeout(timer);
  }, [copied]);

  async function copy() {
    try {
      if (!navigator.clipboard?.writeText) throw new Error("Clipboard access is unavailable in this browser.");
      await navigator.clipboard.writeText(code);
      setCopied(true);
      toast("Copied to clipboard", `${title} is ready to paste into .env.local.`, "success");
    } catch (error) {
      toast("Could not copy", safeError(error), "error");
    }
  }

  return (
    <div className="rounded-xl border border-slate-200 bg-slate-950 p-3 text-slate-200">
      <div className="mb-2 flex items-center justify-between gap-3">
        <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">{title}</span>
        <Button type="button" size="sm" variant="secondary" onClick={() => void copy()}>
          {copied ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
          {copied ? "Copied" : "Copy"}
        </Button>
      </div>
      <pre className="scrollbar-thin overflow-x-auto whitespace-pre-wrap break-all font-mono text-[11px] leading-relaxed">{code}</pre>
    </div>
  );
}
