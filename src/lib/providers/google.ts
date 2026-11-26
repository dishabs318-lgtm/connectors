import { IS_LOCAL_MODE } from "../config";
import { serverEnv } from "../env";
import type { Adapter } from "../data/adapter";
import { decryptSecret, encryptSecret, createSignedState, verifySignedState } from "../security";
import { uid } from "../utils";
import { ProviderError } from "./apollo";

export const GOOGLE_SCOPES = [
  "https://www.googleapis.com/auth/gmail.readonly",
  "https://www.googleapis.com/auth/gmail.send",
  "https://www.googleapis.com/auth/gmail.modify",
  "https://www.googleapis.com/auth/calendar.events",
  "https://www.googleapis.com/auth/calendar.readonly",
  "https://www.googleapis.com/auth/userinfo.email",
  "openid",
];

export interface GoogleTokens {
  access_token: string;
  refresh_token?: string;
  expires_in?: number;
  scope?: string;
  token_type?: string;
}

export function googleConfigured() {
  return Boolean(serverEnv.googleClientId && serverEnv.googleClientSecret);
}

export async function createGoogleOAuthUrl(userId: string) {
  if (!googleConfigured()) {
    if (IS_LOCAL_MODE) throw new ProviderError("LOCAL_GOOGLE", "local_google");
    throw new ProviderError("Google OAuth is not configured. Add GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET.", "google_not_configured");
  }
  const state = await createSignedState({ userId, nonce: uid() }, "10m");
  const params = new URLSearchParams({
    client_id: serverEnv.googleClientId,
    redirect_uri: serverEnv.googleRedirectUri,
    response_type: "code",
    scope: GOOGLE_SCOPES.join(" "),
    access_type: "offline",
    prompt: "consent",
    include_granted_scopes: "true",
    state,
  });
  return { url: `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`, state };
}

export async function validateGoogleState(state: string | null, userId: string) {
  if (!state) return false;
  const payload = await verifySignedState<{ userId?: string }>(state);
  return payload?.userId === userId;
}

export async function exchangeGoogleCode(code: string): Promise<GoogleTokens> {
  const response = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code,
      client_id: serverEnv.googleClientId,
      client_secret: serverEnv.googleClientSecret,
      redirect_uri: serverEnv.googleRedirectUri,
      grant_type: "authorization_code",
    }),
    signal: AbortSignal.timeout(20000),
  });
  if (!response.ok) {
    const detail = await response.text().catch(() => "");
    throw new ProviderError(`Google authorization failed (${response.status}). ${detail.slice(0, 200)}`, "google_oauth_error");
  }
  return response.json() as Promise<GoogleTokens>;
}

export async function getGoogleProfile(accessToken: string): Promise<{ email?: string }> {
  const response = await fetch("https://www.googleapis.com/oauth2/v3/userinfo", {
    headers: { Authorization: `Bearer ${accessToken}` },
    signal: AbortSignal.timeout(15000),
  });
  if (!response.ok) return {};
  return response.json() as Promise<{ email?: string }>;
}

async function refreshGoogleToken(adapter: Adapter, userId: string): Promise<string> {
  const record = await adapter.getIntegration(userId, "google");
  if (!record || record.status !== "connected" || !record.refreshTokenEnc) {
    throw new ProviderError("Connect your Gmail and Calendar account first.", "google_not_connected");
  }
  const refreshToken = decryptSecret(record.refreshTokenEnc);
  if (!refreshToken) throw new ProviderError("Google token could not be decrypted. Reconnect the integration.", "google_token_invalid");
  const response = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: serverEnv.googleClientId,
      client_secret: serverEnv.googleClientSecret,
      refresh_token: refreshToken,
      grant_type: "refresh_token",
    }),
    signal: AbortSignal.timeout(20000),
  });
  if (!response.ok) {
    const detail = await response.text().catch(() => "");
    await adapter.upsertIntegration(userId, "google", { status: "error", lastError: detail.slice(0, 240) });
    throw new ProviderError(`Google token refresh failed (${response.status}). Reconnect your account.`, "google_refresh_failed");
  }
  const tokens = (await response.json()) as GoogleTokens;
  await adapter.upsertIntegration(userId, "google", {
    accessTokenEnc: encryptSecret(tokens.access_token),
    refreshTokenEnc: tokens.refresh_token ? encryptSecret(tokens.refresh_token) : record.refreshTokenEnc,
    expiresAt: new Date(Date.now() + (tokens.expires_in || 3600) * 1000).toISOString(),
    scopes: tokens.scope || record.scopes,
    status: "connected",
    lastError: null,
  });
  return tokens.access_token;
}

export async function getGoogleAccessToken(adapter: Adapter, userId: string): Promise<string> {
  const record = await adapter.getIntegration(userId, "google");
  if (!record || record.status !== "connected") {
    if (IS_LOCAL_MODE) return "local-simulation";
    throw new ProviderError("Connect your Gmail and Calendar account first.", "google_not_connected");
  }
  const expires = record.expiresAt ? new Date(record.expiresAt).getTime() : 0;
  if (record.accessTokenEnc && expires > Date.now() + 60000) {
    const token = decryptSecret(record.accessTokenEnc);
    if (token) return token;
  }
  return refreshGoogleToken(adapter, userId);
}

async function googleFetch<T>(url: string, accessToken: string, init: RequestInit = {}): Promise<T> {
  const response = await fetch(url, {
    ...init,
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
      ...(init.headers || {}),
    },
    signal: AbortSignal.timeout(20000),
  });
  if (!response.ok) {
    const detail = await response.text().catch(() => "");
    throw new ProviderError(`Google API request failed (${response.status}). ${detail.slice(0, 240)}`, "google_api_error");
  }
  return (await response.json()) as T;
}

export interface SendMailInput {
  to: string;
  subject: string;
  body: string;
  threadId?: string | null;
  from?: string | null;
}

export async function sendGmail(adapter: Adapter, userId: string, input: SendMailInput) {
  const integration = await adapter.getIntegration(userId, "google");
  const token = await getGoogleAccessToken(adapter, userId);
  if (!googleConfigured() && IS_LOCAL_MODE) {
    return {
      id: `local-msg-${uid()}`,
      threadId: input.threadId || `local-thread-${uid()}`,
      provider: "local_simulation",
      from: integration?.email || "local@connector.local",
    };
  }
  const from = input.from || integration?.email || "me";
  const mime = [
    `From: ${from}`,
    `To: ${input.to}`,
    `Subject: ${input.subject.replace(/[\r\n]/g, " ")}`,
    "MIME-Version: 1.0",
    "Content-Type: text/plain; charset=UTF-8",
    "",
    input.body,
  ].join("\r\n");
  const payload: Record<string, string> = { raw: Buffer.from(mime).toString("base64url") };
  if (input.threadId) payload.threadId = input.threadId;
  const result = await googleFetch<{ id: string; threadId: string }>(
    "https://gmail.googleapis.com/gmail/v1/users/me/messages",
    token,
    { method: "POST", body: JSON.stringify(payload) },
  );
  return { ...result, provider: "gmail", from };
}

export interface GmailMessageSummary {
  id: string;
  threadId: string;
  from: string;
  subject: string;
  body: string;
  receivedAt: string;
  labels: string[];
}

function header(headers: Array<{ name?: string; value?: string }>, name: string) {
  return headers.find((item) => item.name?.toLowerCase() === name.toLowerCase())?.value || "";
}

export function extractEmailAddress(value: string | null | undefined): string | null {
  if (!value) return null;
  const match = value.match(/<([^>]+)>/);
  const email = (match ? match[1] : value).trim().toLowerCase();
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? email : null;
}

function extractBody(payload: { mimeType?: string; body?: { data?: string }; parts?: unknown[] }): string {
  if (payload.body?.data) {
    const decoded = Buffer.from(payload.body.data.replace(/-/g, "+").replace(/_/g, "/"), "base64").toString("utf8");
    return payload.mimeType === "text/html" ? decoded.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim() : decoded;
  }
  for (const part of payload.parts || []) {
    const typed = part as { mimeType?: string; body?: { data?: string }; parts?: unknown[] };
    if (typed.mimeType === "text/plain" || typed.mimeType === "text/html") {
      const decoded = extractBody(typed);
      if (decoded) return decoded;
    }
  }
  return "";
}

export async function listUnreadGmailMessages(adapter: Adapter, userId: string, maxResults = 30): Promise<GmailMessageSummary[]> {
  if (!googleConfigured() && IS_LOCAL_MODE) return [];
  const token = await getGoogleAccessToken(adapter, userId);
  const query = new URLSearchParams({
    maxResults: String(Math.min(maxResults, 100)),
    q: "is:unread newer_than:3d -from:me",
  });
  const list = await googleFetch<{ messages?: Array<{ id: string; threadId: string }> }>(
    `https://gmail.googleapis.com/gmail/v1/users/me/messages?${query}`,
    token,
  );
  const messages: GmailMessageSummary[] = [];
  for (const item of list.messages || []) {
    const detail = await googleFetch<{
      id: string;
      threadId: string;
      internalDate: string;
      labelIds?: string[];
      payload?: { headers?: Array<{ name?: string; value?: string }>; mimeType?: string; body?: { data?: string }; parts?: unknown[] };
      snippet?: string;
    }>(`https://gmail.googleapis.com/gmail/v1/users/me/messages/${item.id}?format=full`, token);
    const headers = detail.payload?.headers || [];
    messages.push({
      id: detail.id,
      threadId: detail.threadId,
      from: header(headers, "From"),
      subject: header(headers, "Subject"),
      body: (detail.payload && extractBody(detail.payload)) || detail.snippet || "",
      receivedAt: new Date(Number(detail.internalDate)).toISOString(),
      labels: detail.labelIds || [],
    });
  }
  return messages;
}

export async function markGmailRead(adapter: Adapter, userId: string, messageId: string) {
  if (!googleConfigured() && IS_LOCAL_MODE) return;
  const token = await getGoogleAccessToken(adapter, userId);
  await googleFetch(`https://gmail.googleapis.com/gmail/v1/users/me/messages/${messageId}/modify`, token, {
    method: "POST",
    body: JSON.stringify({ removeLabelIds: ["UNREAD"] }),
  });
}

export async function sendReply(adapter: Adapter, userId: string, input: SendMailInput & { messageId?: string }) {
  const result = await sendGmail(adapter, userId, input);
  if (input.messageId) await markGmailRead(adapter, userId, input.messageId);
  return result;
}

export interface CalendarSlot {
  startAt: string;
  endAt: string;
}

function localHourParts(date: Date, timezone: string) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: timezone,
    weekday: "short",
    hour: "numeric",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(date);
  const get = (type: Intl.DateTimeFormatPartTypes) => parts.find((part) => part.type === type)?.value || "";
  return { weekday: get("weekday"), hour: Number(get("hour")), minute: Number(get("minute")) };
}

export async function findFreeSlot(adapter: Adapter, userId: string, options: { durationMin?: number; timezone?: string; daysAhead?: number } = {}): Promise<CalendarSlot> {
  const duration = options.durationMin || 30;
  const timezone = options.timezone || "UTC";
  const daysAhead = options.daysAhead || 10;
  if (!googleConfigured() && IS_LOCAL_MODE) {
    const start = new Date(Date.now() + 24 * 3600_000);
    start.setMinutes(0, 0, 0);
    return { startAt: start.toISOString(), endAt: new Date(start.getTime() + duration * 60000).toISOString() };
  }
  const token = await getGoogleAccessToken(adapter, userId);
  const timeMin = new Date(Date.now() + 3600_000).toISOString();
  const timeMax = new Date(Date.now() + daysAhead * 86400_000).toISOString();
  const busyResult = await googleFetch<{ calendars?: Record<string, { busy?: Array<{ start: string; end: string }> }> }>(
    "https://www.googleapis.com/calendar/v3/freeTime/busy",
    token,
    { method: "POST", body: JSON.stringify({ timeMin, timeMax, items: [{ id: "primary" }] }) },
  );
  const busy = busyResult.calendars?.primary?.busy || [];
  const isBusy = (start: Date, end: Date) => busy.some((item) => new Date(item.start) < end && new Date(item.end) > start);
  const cursor = new Date(timeMin);
  cursor.setUTCMinutes(0, 0, 0);
  const deadline = Date.now() + daysAhead * 86400_000;
  while (cursor.getTime() < deadline) {
    const local = localHourParts(cursor, timezone);
    const end = new Date(cursor.getTime() + duration * 60000);
    if (!["Sat", "Sun"].includes(local.weekday) && local.hour >= 9 && local.hour < 17 && !isBusy(cursor, end)) {
      return { startAt: cursor.toISOString(), endAt: end.toISOString() };
    }
    cursor.setUTCMinutes(cursor.getUTCMinutes() + 30);
  }
  throw new ProviderError("No free meeting slot found in the next few days.", "no_slot");
}

export interface CreateEventInput {
  title: string;
  startAt: string;
  endAt: string;
  attendeeEmail: string;
  description?: string;
  timezone?: string;
}

export async function createCalendarEvent(adapter: Adapter, userId: string, input: CreateEventInput) {
  if (!googleConfigured() && IS_LOCAL_MODE) {
    return { eventId: `local-event-${uid()}`, meetLink: null, provider: "local_simulation" };
  }
  const token = await getGoogleAccessToken(adapter, userId);
  const event = {
    summary: input.title,
    description: input.description || "Scheduled automatically by Connector.",
    start: { dateTime: input.startAt, timeZone: input.timezone || "UTC" },
    end: { dateTime: input.endAt, timeZone: input.timezone || "UTC" },
    attendees: [{ email: input.attendeeEmail }],
    conferenceData: {
      createRequest: { requestId: `connector-${uid()}`, conferenceSolutionKey: { type: "hangoutsMeet" } },
    },
    reminders: { useDefault: false, overrides: [{ method: "email", minutes: 24 * 60 }, { method: "popup", minutes: 10 }] },
  };
  const result = await googleFetch<{ id: string; hangoutLink?: string }>(
    "https://www.googleapis.com/calendar/v3/calendars/primary/events?conferenceDataVersion=1&sendUpdates=all",
    token,
    { method: "POST", body: JSON.stringify(event) },
  );
  return { eventId: result.id, meetLink: result.hangoutLink || null, provider: "google" };
}

export async function cancelCalendarEvent(adapter: Adapter, userId: string, eventId: string) {
  if (!googleConfigured() && IS_LOCAL_MODE) return;
  const token = await getGoogleAccessToken(adapter, userId);
  await fetch(`https://www.googleapis.com/calendar/v3/calendars/primary/events/${encodeURIComponent(eventId)}?sendUpdates=all`, {
    method: "DELETE",
    headers: { Authorization: `Bearer ${token}` },
    signal: AbortSignal.timeout(15000),
  });
}
