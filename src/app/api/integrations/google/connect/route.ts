import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { apiRoute } from "@/lib/api";
import { createGoogleOAuthUrl } from "@/lib/providers/google";

export const GET = apiRoute(
  async ({ user }) => {
    if (!user) throw new Error("UNAUTHORIZED");
    const { url, state } = await createGoogleOAuthUrl(user.id);
    const store = await cookies();
    store.set("connector_google_state", state, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: 600 });
    return NextResponse.redirect(url);
  },
  { methods: ["GET"] },
);
