import "server-only";
import { cookies } from "next/headers";
import { SignJWT, jwtVerify } from "jose";
import bcrypt from "bcryptjs";
import { getLocalJwtKey } from "../env";
import { localDb } from "../local/db";
import { uid } from "../utils";
import type { AuthUser } from "../types";

export const LOCAL_SESSION_COOKIE = "connector_local_session";

export interface LocalUserRow {
  id: string;
  email: string;
  passwordHash: string;
  fullName: string;
  resetToken: string | null;
  resetExpires: number | null;
  createdAt: string;
}

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 12);
}

export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

export async function createLocalSession(userId: string): Promise<void> {
  const token = await new SignJWT({ sub: userId })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("30d")
    .sign(getLocalJwtKey());
  const store = await cookies();
  store.set(LOCAL_SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  });
}

export async function clearLocalSession(): Promise<void> {
  const store = await cookies();
  store.delete(LOCAL_SESSION_COOKIE);
}

export async function getLocalSessionUser(): Promise<AuthUser | null> {
  const store = await cookies();
  const token = store.get(LOCAL_SESSION_COOKIE)?.value;
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, getLocalJwtKey());
    if (!payload.sub) return null;
    const user = localDb.select<LocalUserRow>("users", {
      filters: [{ col: "id", op: "eq", value: payload.sub }],
      limit: 1,
    })[0];
    if (!user) return null;
    return { id: user.id, email: user.email, fullName: user.fullName };
  } catch {
    return null;
  }
}

export async function createLocalUser(email: string, password: string, fullName: string): Promise<AuthUser> {
  const existing = localDb.select("users", { filters: [{ col: "email", op: "eq", value: email.toLowerCase() }], limit: 1 })[0];
  if (existing) throw new Error("An account with this email already exists.");
  const id = uid();
  localDb.insert("users", [
    {
      id,
      email: email.toLowerCase(),
      passwordHash: await hashPassword(password),
      fullName,
      createdAt: Date.now(),
    },
  ]);
  localDb.insert("profiles", [
    {
      id,
      email: email.toLowerCase(),
      fullName,
      company: "",
      role: "",
      timezone: "UTC",
      icp: {},
      tone: "professional",
      productDescription: "",
      onboardingComplete: false,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    },
  ]);
  await createLocalSession(id);
  return { id, email: email.toLowerCase(), fullName };
}

export async function authenticateLocalUser(email: string, password: string): Promise<AuthUser> {
  const user = localDb.select<LocalUserRow>("users", {
    filters: [{ col: "email", op: "eq", value: email.toLowerCase() }],
    limit: 1,
  })[0];
  if (!user || !(await verifyPassword(password, user.passwordHash))) {
    throw new Error("Invalid email or password.");
  }
  await createLocalSession(user.id);
  return { id: user.id, email: user.email, fullName: user.fullName };
}

export async function createLocalPasswordReset(email: string): Promise<string | null> {
  const user = localDb.select<LocalUserRow>("users", {
    filters: [{ col: "email", op: "eq", value: email.toLowerCase() }],
    limit: 1,
  })[0];
  if (!user) return null;
  const token = uid() + uid();
  localDb.update("users", [{ col: "id", op: "eq", value: user.id }], {
    resetToken: token,
    resetExpires: Date.now() + 60 * 60 * 1000,
  });
  return token;
}

export async function resetLocalPassword(token: string, password: string): Promise<void> {
  const user = localDb.select<LocalUserRow>("users", {
    filters: [{ col: "resetToken", op: "eq", value: token }],
    limit: 1,
  })[0];
  if (!user || !user.resetExpires || user.resetExpires < Date.now()) {
    throw new Error("This reset link is invalid or has expired.");
  }
  localDb.update("users", [{ col: "id", op: "eq", value: user.id }], {
    passwordHash: await hashPassword(password),
    resetToken: null,
    resetExpires: null,
  });
}
