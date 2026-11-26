"use client";

import { createContext, useCallback, useContext, useMemo, useState } from "react";
import { AlertCircle, CheckCircle2, Info, X } from "lucide-react";
import { cn } from "@/lib/utils";

type ToastKind = "success" | "error" | "info";
interface Toast { id: string; title: string; message?: string; kind: ToastKind }
interface ToastContextValue { toast: (title: string, message?: string, kind?: ToastKind) => void }

const ToastContext = createContext<ToastContextValue>({ toast: () => undefined });

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<Toast[]>([]);
  const remove = useCallback((id: string) => setItems((current) => current.filter((item) => item.id !== id)), []);
  const toast = useCallback((title: string, message?: string, kind: ToastKind = "info") => {
    const id = Math.random().toString(36).slice(2);
    setItems((current) => [...current, { id, title, message, kind }]);
    setTimeout(() => remove(id), 5200);
  }, [remove]);
  const value = useMemo(() => ({ toast }), [toast]);
  return (
    <ToastContext.Provider value={value}>
      {children}
      <div className="fixed bottom-5 right-5 z-[100] flex w-[min(92vw,380px)] flex-col gap-2">
        {items.map((item) => (
          <div key={item.id} className="animate-fade-up rounded-2xl border border-slate-200 bg-white p-4 shadow-lift">
            <div className="flex gap-3">
              {item.kind === "success" ? <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-500" /> : item.kind === "error" ? <AlertCircle className="h-5 w-5 shrink-0 text-rose-500" /> : <Info className="h-5 w-5 shrink-0 text-ink-500" />}
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-slate-900">{item.title}</p>
                {item.message && <p className="mt-0.5 break-words text-xs text-slate-500">{item.message}</p>}
              </div>
              <button onClick={() => remove(item.id)} className="text-slate-400 hover:text-slate-700" aria-label="Dismiss"><X className="h-4 w-4" /></button>
            </div>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  return useContext(ToastContext);
}
