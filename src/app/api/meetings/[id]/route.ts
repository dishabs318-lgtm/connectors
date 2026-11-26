import { apiRoute, ok, readJson } from "@/lib/api";
import { cancelCalendarEvent } from "@/lib/providers/google";

export const PATCH = apiRoute(
  async ({ req, adapter, params, user }) => {
    if (!user) throw new Error("UNAUTHORIZED");
    const body = (await readJson(req)) as Record<string, unknown>;
    if (body.action !== "cancel") throw new Error("Unsupported action.");
    const meeting = await adapter.listMeetings().then((items) => items.find((item) => item.id === params.id));
    if (!meeting) throw new Error("Meeting not found.");
    if (meeting.googleEventId) await cancelCalendarEvent(adapter, user.id, meeting.googleEventId).catch(() => undefined);
    const updated = await adapter.updateMeeting(meeting.id, { status: "cancelled" });
    await adapter.createNotification({ title: "Meeting cancelled", body: meeting.title, type: "meeting", href: "/meetings" });
    return ok({ meeting: updated });
  },
  { methods: ["PATCH"] },
);
