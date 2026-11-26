import "server-only";
import fs from "node:fs/promises";
import path from "node:path";
import { createClient } from "@supabase/supabase-js";
import { RUNTIME_MODE } from "./config";
import { serverEnv } from "./env";
import { uid } from "./utils";

const BUCKET = "user-files";
const LOCAL_UPLOADS = path.join(process.cwd(), ".data", "uploads");

function safeName(name: string) {
  return name.replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 120) || "file";
}

export async function uploadUserFile(userId: string, leadId: string | null, file: File) {
  const pathname = `${userId}/${leadId || "general"}/${uid()}-${safeName(file.name)}`;
  const bytes = new Uint8Array(await file.arrayBuffer());
  if (bytes.byteLength > 10 * 1024 * 1024) throw new Error("Files must be 10 MB or smaller.");
  if (RUNTIME_MODE === "local") {
    const target = path.join(LOCAL_UPLOADS, pathname);
    await fs.mkdir(path.dirname(target), { recursive: true });
    await fs.writeFile(target, bytes);
    return { path: pathname, size: bytes.byteLength };
  }
  const client = createClient(serverEnv.supabaseUrl, serverEnv.serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { error } = await client.storage.from(BUCKET).upload(pathname, bytes, {
    contentType: file.type || "application/octet-stream",
    upsert: false,
  });
  if (error) throw new Error(error.message);
  return { path: pathname, size: bytes.byteLength };
}

export async function getSignedFileUrl(userId: string, pathname: string) {
  if (!pathname.startsWith(`${userId}/`)) throw new Error("Invalid file path.");
  if (RUNTIME_MODE === "local") return `/api/files?path=${encodeURIComponent(pathname)}`;
  const client = createClient(serverEnv.supabaseUrl, serverEnv.serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data, error } = await client.storage.from(BUCKET).createSignedUrl(pathname, 3600);
  if (error) throw new Error(error.message);
  return data.signedUrl;
}

export async function readLocalFile(userId: string, pathname: string) {
  if (!pathname.startsWith(`${userId}/`) || pathname.includes("..")) throw new Error("Invalid file path.");
  const target = path.join(LOCAL_UPLOADS, pathname);
  return { bytes: await fs.readFile(target), name: path.basename(pathname) };
}

export async function deleteUserFile(userId: string, pathname: string) {
  if (!pathname.startsWith(`${userId}/`)) throw new Error("Invalid file path.");
  if (RUNTIME_MODE === "local") {
    await fs.unlink(path.join(LOCAL_UPLOADS, pathname)).catch(() => undefined);
    return;
  }
  const client = createClient(serverEnv.supabaseUrl, serverEnv.serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { error } = await client.storage.from(BUCKET).remove([pathname]);
  if (error) throw new Error(error.message);
}
