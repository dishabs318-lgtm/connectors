import { NextResponse } from "next/server";
import { apiRoute } from "@/lib/api";
import { getSignedFileUrl, readLocalFile } from "@/lib/storage";
import { IS_LOCAL_MODE } from "@/lib/config";

export const GET = apiRoute(
  async ({ req, user }) => {
    if (!user) throw new Error("UNAUTHORIZED");
    const targetPath = req.nextUrl.searchParams.get("path");
    if (!targetPath) throw new Error("Missing file path.");
    if (IS_LOCAL_MODE) {
      const { bytes, name } = await readLocalFile(user.id, targetPath);
      return new NextResponse(new Uint8Array(bytes), {
        headers: { "Content-Type": "application/octet-stream", "Content-Disposition": `attachment; filename="${name}"` },
      });
    }
    const url = await getSignedFileUrl(user.id, targetPath);
    return NextResponse.redirect(url);
  },
  { methods: ["GET"] },
);
