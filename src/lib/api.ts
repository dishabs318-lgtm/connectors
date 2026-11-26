import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { getCurrentAuthUser } from "./auth";
import { getAdapter } from "./data";
import type { Adapter } from "./data/adapter";
import type { AuthUser } from "./types";
import { safeError } from "./utils";

export class HttpError extends Error {
  constructor(message: string, public status = 400) {
    super(message);
  }
}

export interface ApiContext {
  req: NextRequest;
  user: AuthUser | null;
  adapter: Adapter;
  params: Record<string, string>;
}

type Handler = (context: ApiContext) => Promise<NextResponse> | NextResponse;

interface RouteOptions {
  requireAuth?: boolean;
  methods?: string[];
  rateLimit?: { limit: number; windowMs: number };
}

const buckets = new Map<string, { count: number; reset: number }>();

function rateCheck(key: string, limit: number, windowMs: number) {
  const now = Date.now();
  const bucket = buckets.get(key);
  if (!bucket || bucket.reset < now) {
    buckets.set(key, { count: 1, reset: now + windowMs });
    return true;
  }
  bucket.count += 1;
  return bucket.count <= limit;
}

function originAllowed(req: NextRequest): boolean {
  const origin = req.headers.get("origin");
  if (!origin) return true;
  try {
    const originHost = new URL(origin).host;
    const host = req.headers.get("host");
    const configured = new URL(process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000").host;
    return originHost === host || originHost === configured;
  } catch {
    return false;
  }
}

export function apiRoute(handler: Handler, options: RouteOptions = {}) {
  return async (req: NextRequest, context: { params: Promise<Record<string, string>> }): Promise<NextResponse> => {
    try {
      if (options.methods && !options.methods.includes(req.method)) {
        return NextResponse.json({ error: `Method ${req.method} not allowed` }, { status: 405, headers: { Allow: options.methods.join(", ") } });
      }
      if (!originAllowed(req)) return NextResponse.json({ error: "Invalid request origin" }, { status: 403 });
      if (options.rateLimit) {
        const identity = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
        if (!rateCheck(`${identity}:${req.nextUrl.pathname}`, options.rateLimit.limit, options.rateLimit.windowMs)) {
          return NextResponse.json({ error: "Too many requests. Please slow down." }, { status: 429 });
        }
      }
      const user = await getCurrentAuthUser();
      if (options.requireAuth !== false && !user) return NextResponse.json({ error: "Please sign in to continue." }, { status: 401 });
      const adapter = await getAdapter();
      const params = context ? await context.params : {};
      return await handler({ req, user, adapter, params });
    } catch (error) {
      if (error instanceof HttpError) return NextResponse.json({ error: error.message }, { status: error.status });
      const message = safeError(error);
      if (message === "UNAUTHORIZED") return NextResponse.json({ error: "Please sign in to continue." }, { status: 401 });
      console.error(`[api] ${req.method} ${req.nextUrl.pathname}:`, error);
      return NextResponse.json({ error: message }, { status: 500 });
    }
  };
}

const jsonBodyCache = new WeakMap<NextRequest, unknown>();

export async function readJson<T>(req: NextRequest, schema?: z.ZodType<T>): Promise<T> {
  let body: unknown;
  if (jsonBodyCache.has(req)) {
    body = jsonBodyCache.get(req);
  } else {
    try {
      body = await req.json();
    } catch {
      throw new HttpError("Invalid JSON body.");
    }
    jsonBodyCache.set(req, body);
  }
  if (!schema) return body as T;
  const result = schema.safeParse(body);
  if (!result.success) {
    const message = result.error.issues.map((issue) => `${issue.path.join(".") || "body"}: ${issue.message}`).join("; ");
    throw new HttpError(message);
  }
  return result.data;
}

export function ok<T>(data: T, status = 200) {
  return NextResponse.json(data, { status });
}
