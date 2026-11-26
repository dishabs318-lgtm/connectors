"use client";

export class ApiError extends Error {
  constructor(message: string, public status: number) {
    super(message);
  }
}

export async function apiFetch<T = unknown>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, {
    ...init,
    headers: {
      ...(init?.body && !(init.body instanceof FormData) ? { "Content-Type": "application/json" } : {}),
      ...(init?.headers || {}),
    },
    credentials: "same-origin",
  });
  const contentType = response.headers.get("content-type") || "";
  const payload = contentType.includes("application/json") ? await response.json() : await response.text();
  if (!response.ok) {
    const message = typeof payload === "object" && payload && "error" in payload ? String((payload as { error: unknown }).error) : String(payload || "Request failed");
    throw new ApiError(message, response.status);
  }
  return payload as T;
}

export function post<T = unknown>(url: string, body?: unknown) {
  return apiFetch<T>(url, { method: "POST", body: body === undefined ? undefined : JSON.stringify(body) });
}

export function patch<T = unknown>(url: string, body?: unknown) {
  return apiFetch<T>(url, { method: "PATCH", body: body === undefined ? undefined : JSON.stringify(body) });
}

export function del<T = unknown>(url: string) {
  return apiFetch<T>(url, { method: "DELETE" });
}
