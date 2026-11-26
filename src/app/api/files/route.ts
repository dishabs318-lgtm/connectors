import { apiRoute, ok } from "@/lib/api";
import { uploadUserFile } from "@/lib/storage";

export const GET = apiRoute(
  async ({ req, adapter }) => {
    const leadId = req.nextUrl.searchParams.get("leadId") || undefined;
    return ok({ files: await adapter.listFiles(leadId) });
  },
  { methods: ["GET"] },
);

export const POST = apiRoute(
  async ({ req, adapter, user }) => {
    if (!user) throw new Error("UNAUTHORIZED");
    const form = await req.formData();
    const file = form.get("file");
    const leadId = form.get("leadId");
    if (!(file instanceof File)) throw new Error("Choose a file to upload.");
    const uploaded = await uploadUserFile(user.id, typeof leadId === "string" ? leadId : null, file);
    const record = await adapter.addFile({
      userId: user.id,
      leadId: typeof leadId === "string" ? leadId : null,
      name: file.name,
      path: uploaded.path,
      mimeType: file.type,
      size: uploaded.size,
    });
    if (typeof leadId === "string") {
      await adapter.createActivity({ leadId, type: "file", summary: `Uploaded ${file.name}`, metadata: { path: uploaded.path } });
    }
    return ok({ file: record });
  },
  { methods: ["POST"] },
);
