"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import {
  Activity, BarChart3, Bell, Bot, CalendarDays, ChevronDown, CircleHelp, Inbox, LogOut,
  Menu, PlugZap, Search, Settings, Sparkles, Target, Users, X, Zap,
} from "lucide-react";
import { APP_NAME, AGENT_NAME, NAV_ITEMS } from "@/lib/config";
import type { AuthUser, IntegrationStatus, Notification, Profile, RuntimeMode } from "@/lib/types";
import { apiFetch, post, patch } from "@/lib/client/api";
import { cn, formatRelative, initials } from "@/lib/utils";
import { useToast } from "@/components/ui/toast";
import { Badge } from "@/components/ui/primitives";

const ICONS: Record<string, React.ElementType> = {
  "/dashboard": Zap,
  "/leads": Users,
  "/campaigns": Target,
  "/replies": Inbox,
  "/meetings": CalendarDays,
  "/dottie": Bot,
  "/analytics": BarChart3,
  "/reports": Activity,
  "/integrations": PlugZap,
  "/settings": Settings,
};

interface Props {
  user: AuthUser;
  profile: Profile | null;
  mode: RuntimeMode;
  integrations: IntegrationStatus[];
  children: React.ReactNode;
}

export function AppShell({ user, profile, mode, integrations, children }: Props) {
  const pathname = usePathname();
  const router = useRouter();
  const { toast } = useToast();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [search, setSearch] = useState("");

  const loadNotifications = async () => {
    try {
      const result = await apiFetch<{ notifications: Notification[] }>("/api/notifications");
      setNotifications(result.notifications);
    } catch { /* handled on interaction */ }
  };
  useEffect(() => { void loadNotifications(); }, []);
  const unread = notifications.filter((item) => !item.read).length;

  const groups = useMemo(() => {
    const output: Record<string, typeof NAV_ITEMS[number][]> = {};
    for (const item of NAV_ITEMS) (output[item.group] ||= []).push(item);
    return output;
  }, []);

  const google = integrations.find((item) => item.provider === "google");

  async function markRead(id?: string) {
    try {
      await patch("/api/notifications", id ? { id } : { all: true });
      await loadNotifications();
    } catch { /* non-blocking */ }
  }

  async function signOut() {
    try {
      await post("/api/auth/signout");
      router.push("/login");
      router.refresh();
    } catch (error) {
      toast("Could not sign out", error instanceof Error ? error.message : undefined, "error");
    }
  }

  function submitSearch(event: React.FormEvent) {
    event.preventDefault();
    router.push(`/leads${search.trim() ? `?q=${encodeURIComponent(search.trim())}` : ""}`);
  }

  const sidebar = (
    <div className="flex h-full flex-col bg-[#11152b] text-slate-300">
      <div className="flex h-16 items-center justify-between border-b border-white/10 px-5">
        <Link href="/dashboard" className="flex items-center gap-2.5" onClick={() => setMobileOpen(false)}>
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-400 to-violet-600 shadow-lg shadow-indigo-900/30"><Zap className="h-5 w-5 text-white" fill="currentColor" /></span>
          <span className="text-lg font-bold tracking-tight text-white">{APP_NAME}</span>
        </Link>
        <button className="text-slate-400 lg:hidden" onClick={() => setMobileOpen(false)} aria-label="Close navigation"><X className="h-5 w-5" /></button>
      </div>
      <nav className="scrollbar-thin flex-1 space-y-5 overflow-y-auto px-3 py-5">
        {Object.entries(groups).map(([group, items]) => (
          <div key={group}>
            <p className="mb-2 px-3 text-[10px] font-bold uppercase tracking-[.18em] text-slate-500">{group}</p>
            <div className="space-y-1">
              {items.map((item) => {
                const Icon = ICONS[item.href] || CircleHelp;
                const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMobileOpen(false)}
                    className={cn("flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition", active ? "bg-white/10 text-white shadow-sm" : "hover:bg-white/5 hover:text-white")}
                  >
                    <Icon className={cn("h-4.5 w-4.5", active ? "text-indigo-300" : "text-slate-500")} />
                    {item.label}
                    {item.href === "/replies" && unread > 0 && <span className="ml-auto rounded-full bg-rose-500 px-1.5 py-0.5 text-[10px] text-white">{unread}</span>}
                  </Link>
                );
              })}
            </div>
          </div>
        ))}
      </nav>
      <div className="p-3">
        <div className="rounded-2xl border border-indigo-400/20 bg-gradient-to-br from-indigo-500/20 to-violet-600/10 p-4">
          <div className="mb-2 flex items-center gap-2"><Bot className="h-4 w-4 text-indigo-300" /><span className="text-sm font-semibold text-white">{AGENT_NAME} AI</span></div>
          <p className="text-xs leading-relaxed text-slate-400">Watching your pipeline for cold leads, warm replies and next best actions.</p>
          <Link href="/dottie" onClick={() => setMobileOpen(false)} className="mt-3 inline-flex text-xs font-semibold text-indigo-300 hover:text-white">Open {AGENT_NAME} →</Link>
        </div>
        {mode === "local" && <p className="mt-3 px-2 text-[10px] text-slate-500">Local development mode · SQLite data</p>}
      </div>
    </div>
  );

  return (
    <div className="min-h-screen">
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-[248px] lg:block">{sidebar}</aside>
      {mobileOpen && <div className="fixed inset-0 z-50 lg:hidden"><div className="absolute inset-0 bg-slate-950/50" onClick={() => setMobileOpen(false)} /><aside className="absolute inset-y-0 left-0 w-[268px]">{sidebar}</aside></div>}
      <div className="lg:pl-[248px]">
        <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/85 backdrop-blur-xl">
          <div className="mx-auto flex h-16 max-w-[1500px] items-center gap-3 px-4 sm:px-6">
            <button className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 lg:hidden" onClick={() => setMobileOpen(true)} aria-label="Open navigation"><Menu className="h-5 w-5" /></button>
            <form onSubmit={submitSearch} className="relative hidden max-w-md flex-1 sm:block">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search leads, companies, emails…" className="input h-10 pl-9" aria-label="Search leads" />
            </form>
            <div className="ml-auto flex items-center gap-2">
              {!google?.connected && (
                <Link href="/integrations" className="hidden items-center gap-2 rounded-xl bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-700 hover:bg-amber-100 md:flex">
                  <PlugZap className="h-4 w-4" /> Connect Gmail
                </Link>
              )}
              <div className="relative">
                <button onClick={() => { setNotifOpen((value) => !value); setProfileOpen(false); }} className="relative rounded-xl p-2 text-slate-600 hover:bg-slate-100" aria-label="Notifications">
                  <Bell className="h-5 w-5" />
                  {unread > 0 && <span className="absolute right-1 top-1 h-2 w-2 rounded-full bg-rose-500 ring-2 ring-white" />}
                </button>
                {notifOpen && (
                  <div className="absolute right-0 top-12 z-50 w-[min(90vw,360px)] overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-lift">
                    <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
                      <p className="text-sm font-semibold">Notifications</p>
                      <button onClick={() => void markRead()} className="text-xs font-semibold text-ink-600 hover:underline">Mark all read</button>
                    </div>
                    <div className="scrollbar-thin max-h-80 overflow-y-auto">
                      {notifications.length ? notifications.slice(0, 20).map((item) => (
                        <button key={item.id} onClick={() => { void markRead(item.id); if (item.href) router.push(item.href); setNotifOpen(false); }} className={cn("block w-full border-b border-slate-50 px-4 py-3 text-left hover:bg-slate-50", !item.read && "bg-ink-50/40")}>
                          <p className="text-sm font-semibold text-slate-900">{item.title}</p>
                          <p className="mt-0.5 line-clamp-2 text-xs text-slate-500">{item.body}</p>
                          <p className="mt-1 text-[10px] text-slate-400">{formatRelative(item.createdAt)}</p>
                        </button>
                      )) : <p className="px-4 py-8 text-center text-sm text-slate-500">No notifications yet.</p>}
                    </div>
                  </div>
                )}
              </div>
              <div className="relative">
                <button onClick={() => { setProfileOpen((value) => !value); setNotifOpen(false); }} className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white py-1.5 pl-1.5 pr-2 hover:bg-slate-50">
                  <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-ink-600 text-[11px] font-bold text-white">{initials(profile?.fullName || user.email || "U")}</span>
                  <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
                </button>
                {profileOpen && (
                  <div className="absolute right-0 top-12 z-50 w-60 rounded-2xl border border-slate-200 bg-white p-2 shadow-lift">
                    <div className="px-3 py-2">
                      <p className="text-sm font-semibold text-slate-900">{profile?.fullName || user.fullName || "Your account"}</p>
                      <p className="truncate text-xs text-slate-500">{user.email}</p>
                    </div>
                    <Link href="/settings" onClick={() => setProfileOpen(false)} className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-slate-700 hover:bg-slate-50"><Settings className="h-4 w-4" />Settings</Link>
                    <button onClick={() => void signOut()} className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm text-rose-600 hover:bg-rose-50"><LogOut className="h-4 w-4" />Sign out</button>
                  </div>
                )}
              </div>
            </div>
          </div>
        </header>
        {mode === "local" && (
          <div className="border-b border-amber-200 bg-amber-50 px-4 py-1.5 text-center text-[11px] font-medium text-amber-800">
            Local development mode — AI, Apollo, Gmail and Calendar use clearly labeled local simulators when keys are absent. Configure .env.local for live integrations.
          </div>
        )}
        <main className="mx-auto max-w-[1500px] px-4 py-6 sm:px-6 lg:py-8">{children}</main>
      </div>
    </div>
  );
}
