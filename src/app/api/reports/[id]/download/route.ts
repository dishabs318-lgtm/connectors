import { NextResponse } from "next/server";
import { apiRoute } from "@/lib/api";
import { downloadCsv } from "@/lib/utils";

export const GET = apiRoute(
  async ({ adapter, params }) => {
    const report = await adapter.getReport(params.id);
    if (!report) throw new Error("Report not found.");
    const rows = (report.content.rows || []) as Array<Record<string, unknown>>;
    const columns = rows.length ? Object.keys(rows[0]) : ["Result"];
    const escape = (value: unknown) => `"${String(value ?? "").replace(/"/g, '""')}"`;
    const csv = [columns.join(","), ...(rows.length ? rows.map((row) => columns.map((column) => escape(row[column])).join(",")) : [escape("No rows")])].join("\r\n");
    return new NextResponse(`\ufeff${csv}`, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="${report.name.replace(/[^a-z0-9]+/gi, "-").toLowerCase()}.csv"`,
      },
    });
  },
  { methods: ["GET"] },
);
