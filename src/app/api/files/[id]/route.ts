import { apiRoute, ok } from "@/lib/api";
import { deleteUserFile } from "@/lib/storage";

export const DELETE = apiRoute(
  async ({ adapter, params, user }) => {
    if (!user) throw new Error("UNAUTHORIZED");
    const files = await adapter.listFiles();
    const file = files.find((item) => item.id === params.id);
    if (!file) throw new Error("File not found.");
    await deleteUserFile(user.id, file.path);
    await adapter.deleteFile(file.id);
    return ok({ deleted: true });
  },
  { methods: ["DELETE"] },
);
