import { apiRoute, ok, readJson } from "@/lib/api";
import { meetingSchema } from "@/lib/validations";
import { createCalendarEvent, findFreeSlot } from "@/lib/providers/google";

export const GET = apiRoute(
  async ({ adapter }) => ok({ meetings: await adapter.listMeetings() }),
  { methods: ["GET"] },
);

export const POST = apiRoute(
  async ({ req, adapter, user }) => {
    if (!user) throw new Error("UNAUTHORIZED");
    const input = await readJson(req, meetingSchema);
    const profile = await adapter.getProfile();
    const slot = input.autoSlot
      ? await findFreeSlot(adapter, user.id, { timezone: profile?.timezone || "UTC", durationMin: 30 })
      : { startAt: input.startAt, endAt: input.endAt };
    if (new Date(slot.endAt) <= new Date(slot.startAt)) throw new Error("End time must be after start time.");
    const event = await createCalendarEvent(adapter, user.id, {
      title: input.title,
      startAt: slot.startAt,
      endAt: slot.endAt,
      attendeeEmail: input.attendeeEmail,
      timezone: profile?.timezone || "UTC",
    });
    const meeting = await adapter.createMeeting({
      leadId: input.leadId || null,
      title: input.title,
      startAt: slot.startAt,
      endAt: slot.endAt,
      attendeeEmail: input.attendeeEmail,
      googleEventId: event.eventId,
      meetLink: event.meetLink,
      status: "scheduled",
      source: event.provider,
    });
    if (input.leadId) await adapter.updateLead(input.leadId, { status: "meeting" });
    await adapter.createNotification({ title: "Meeting scheduled", body: `${input.title} with ${input.attendeeEmail}`, type: "meeting", href: "/meetings" });
    return ok({ meeting });
  },
  { methods: ["POST"] },
);
