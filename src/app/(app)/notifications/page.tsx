"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, Bell, BellRing, Check, CheckCheck, RefreshCw } from "lucide-react";
import { apiFetch, patch } from "@/lib/client/api";
import { Badge, Button, Card, EmptyState, SectionHeader, Skeleton } from "@/components/ui/primitives";
import { useToast } from "@/components/ui/toast";
import { badgeTone } from "@/components/pages/shared";
import type { Notification } from "@/lib/types";
import { formatRelative, safeError, titleCase } from "@/lib/utils";
import { cn } from "@/lib/utils";

type Filter = "all" | "unread" | "read";

export default function NotificationsPage() {
  const router = useRouter();
  const { toast } = useToast();
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [filter, setFilter] = useState<Filter>("all");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [markingAll, setMarkingAll] = useState(false);

  const load = useCallback(async () => {
    const result = await apiFetch<{ notifications: Notification[] }>("/api/notifications");
    setNotifications(result.notifications.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()));
  }, []);

  useEffect(() => {
    void load()
      .catch((error) => toast("Could not load notifications", safeError(error), "error"))
      .finally(() => setLoading(false));
  }, [load, toast]);

  const unreadCount = useMemo(() => notifications.filter((item) => !item.read).length, [notifications]);
  const visible = useMemo(() => notifications.filter((item) => {
    if (filter === "unread") return !item.read;
    if (filter === "read") return item.read;
    return true;
  }), [notifications, filter]);

  async function refresh() {
    setRefreshing(true);
    try {
      await load();
      toast("Notifications refreshed", undefined, "success");
    } catch (error) {
      toast("Could not refresh notifications", safeError(error), "error");
    } finally {
      setRefreshing(false);
    }
  }

  async function markRead(id: string, silent = false) {
    setBusyId(id);
    try {
      await patch("/api/notifications", { id });
      setNotifications((current) => current.map((item) => item.id === id ? { ...item, read: true } : item));
      if (!silent) toast("Marked as read", undefined, "success");
    } catch (error) {
      if (!silent) toast("Could not mark as read", safeError(error), "error");
    } finally {
      setBusyId(null);
    }
  }

  async function markAllRead() {
    if (!unreadCount) return;
    setMarkingAll(true);
    try {
      await patch("/api/notifications", { all: true });
      setNotifications((current) => current.map((item) => ({ ...item, read: true })));
      toast("All notifications marked read", undefined, "success");
    } catch (error) {
      toast("Could not update notifications", safeError(error), "error");
    } finally {
      setMarkingAll(false);
    }
  }

  async function open(item: Notification) {
    if (!item.href) return;
    if (!item.read) await markRead(item.id, true);
    router.push(item.href);
  }

  return (
    <div>
      <SectionHeader
        title="Notifications"
        description="Updates from Dottie, replies, meetings and your campaigns."
        action={
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" onClick={() => void refresh()} loading={refreshing}><RefreshCw className="h-4 w-4" /> Refresh</Button>
            <Button variant="secondary" onClick={() => void markAllRead()} loading={markingAll} disabled={!unreadCount}><CheckCheck className="h-4 w-4" /> Mark all read</Button>
          </div>
        }
      />

      <div className="grid gap-3 sm:grid-cols-2">
        <Card className="flex items-center gap-3 p-4">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-100 text-slate-600"><Bell className="h-5 w-5" /></span>
          <div>
            <p className="text-xs font-medium text-slate-500">Total</p>
            {loading ? <Skeleton className="mt-1 h-6 w-10" /> : <p className="text-xl font-bold text-slate-900">{notifications.length}</p>}
          </div>
        </Card>
        <Card className="flex items-center gap-3 p-4">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-rose-50 text-rose-600"><BellRing className="h-5 w-5" /></span>
          <div>
            <p className="text-xs font-medium text-slate-500">Unread</p>
            {loading ? <Skeleton className="mt-1 h-6 w-10" /> : <p className="text-xl font-bold text-slate-900">{unreadCount}</p>}
          </div>
        </Card>
      </div>

      <div className="mt-5 flex flex-wrap gap-2">
        {([
          { key: "all" as Filter, label: "All" },
          { key: "unread" as Filter, label: "Unread" },
          { key: "read" as Filter, label: "Read" },
        ]).map((tab) => (
          <Button key={tab.key} size="sm" variant={filter === tab.key ? "primary" : "secondary"} onClick={() => setFilter(tab.key)}>{tab.label}</Button>
        ))}
      </div>

      <div className="mt-4">
        {loading ? (
          <Card className="divide-y divide-slate-100 p-2">
            {[0, 1, 2, 3].map((index) => <div key={index} className="p-4"><Skeleton className="h-4 w-1/3" /><Skeleton className="mt-3 h-3 w-3/4" /></div>)}
          </Card>
        ) : visible.length ? (
          <Card className="divide-y divide-slate-100 overflow-hidden">
            {visible.map((item) => (
              <div key={item.id} className={cn("flex flex-wrap items-start gap-3 p-4 transition hover:bg-slate-50/60 sm:flex-nowrap", !item.read && "bg-ink-50/40")}>
                <span className={cn("mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl", item.read ? "bg-slate-100 text-slate-500" : "bg-ink-100 text-ink-700")}>
                  {item.read ? <Bell className="h-4 w-4" /> : <BellRing className="h-4 w-4" />}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className={cn("text-sm", item.read ? "font-medium text-slate-700" : "font-bold text-slate-900")}>{item.title}</h3>
                    <Badge tone={badgeTone(item.type)}>{titleCase(item.type)}</Badge>
                    {!item.read && <Badge tone="rose">Unread</Badge>}
                  </div>
                  <p className="mt-1 whitespace-pre-wrap text-xs leading-relaxed text-slate-500">{item.body}</p>
                  <p className="mt-1.5 text-[11px] text-slate-400">{formatRelative(item.createdAt)}</p>
                </div>
                <div className="flex w-full shrink-0 flex-wrap gap-2 sm:w-auto">
                  {!item.read && (
                    <Button size="sm" variant="secondary" loading={busyId === item.id} onClick={() => void markRead(item.id)}>
                      <Check className="h-3.5 w-3.5" /> Mark read
                    </Button>
                  )}
                  {item.href && (
                    <Button size="sm" variant={item.read ? "secondary" : "primary"} onClick={() => void open(item)}>
                      Open <ArrowRight className="h-3.5 w-3.5" />
                    </Button>
                  )}
                </div>
              </div>
            ))}
          </Card>
        ) : (
          <EmptyState
            icon={<Bell className="h-5 w-5" />}
            title={filter === "unread" ? "Nothing unread" : "No notifications yet"}
            description={filter === "unread"
              ? "You're up to date. New updates will appear here."
              : "Dottie will notify you about warm replies, meetings and campaign issues."}
          />
        )}
      </div>
    </div>
  );
}
