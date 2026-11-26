import { apiRoute, ok, readJson } from "@/lib/api";

export const GET = apiRoute(
  async ({ adapter }) => ok({ notifications: await adapter.listNotifications() }),
  { methods: ["GET"] },
);

export const PATCH = apiRoute(
  async ({ req, adapter }) => {
    const body = (await readJson(req)) as { id?: string; all?: boolean };
    if (body.all) {
      const notifications = await adapter.listNotifications();
      await Promise.all(notifications.filter((item) => !item.read).map((item) => adapter.updateNotification(item.id, { read: true })));
      return ok({ updated: notifications.length });
    }
    if (!body.id) throw new Error("Provide a notification id.");
    const updated = await adapter.updateNotification(body.id, { read: true });
    return ok({ notification: updated });
  },
  { methods: ["PATCH"] },
);
