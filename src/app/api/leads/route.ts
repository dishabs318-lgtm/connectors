import Papa from "papaparse";
import { apiRoute, ok, readJson } from "@/lib/api";
import { leadCreateSchema, leadSearchSchema } from "@/lib/validations";
import { searchApolloPeople } from "@/lib/providers/apollo";
import { scoreLead } from "@/lib/providers/openai";
import { serverEnv } from "@/lib/env";
import type { Lead } from "@/lib/types";

export const GET = apiRoute(
  async ({ req, adapter }) => {
    const params = req.nextUrl.searchParams;
    const leads = await adapter.listLeads({
      search: params.get("search") || undefined,
      status: params.get("status") || undefined,
      source: params.get("source") || undefined,
      minScore: params.get("minScore") ? Number(params.get("minScore")) : undefined,
      limit: params.get("limit") ? Number(params.get("limit")) : undefined,
    });
    return ok({ leads });
  },
  { methods: ["GET"] },
);

export const POST = apiRoute(
  async ({ req, adapter, user }) => {
    const body = (await readJson(req)) as Record<string, unknown>;
    if (body.mode === "generate") {
      const input = await readJson(req, leadSearchSchema);
      const profile = await adapter.getProfile();
      const prospects = await searchApolloPeople(input);
      const created = await adapter.createLeads(
        prospects.map((prospect) => ({
          ...prospect,
          source: "apollo",
          provider: serverEnv.apolloKey ? "apollo" : "local_simulation",
          status: "new",
        })),
      );
      if (input.autoScore) {
        const results = await Promise.allSettled(created.map((lead) => scoreLead(lead, profile)));
        await Promise.all(results.map((result, index) => result.status === "fulfilled"
          ? adapter.updateLead(created[index].id, { score: result.value.score, insight: result.value.insight })
          : adapter.updateLead(created[index].id, { insight: `AI scoring unavailable: ${result.reason?.message || "unknown error"}` })));
      }
      await adapter.createActivity({ type: "lead_generation", summary: `Generated ${created.length} leads from ${serverEnv.apolloKey ? "Apollo" : "local lead simulator"}`, metadata: { input } });
      await adapter.createNotification({ title: `${created.length} new leads ready`, body: "Review, enrich and score your new prospects.", type: "success", href: "/leads" });
      return ok({ leads: await adapter.listLeads(), generated: created.length });
    }

    if (body.mode === "import") {
      const text = String(body.csv || "");
      const parsed = Papa.parse<Record<string, string>>(text, { header: true, skipEmptyLines: true, transformHeader: (header) => header.trim().toLowerCase() });
      if (parsed.errors.length) throw new Error(parsed.errors[0].message);
      const inputs = parsed.data.map((row) => ({
        name: row.name || row.full_name || [row.first_name, row.last_name].filter(Boolean).join(" ") || "Imported lead",
        title: row.title || null,
        company: row.company || row.organization || null,
        email: row.email || null,
        phone: row.phone || null,
        linkedinUrl: row.linkedin_url || row.linkedin || null,
        location: row.location || row.city || null,
        industry: row.industry || null,
        source: "import",
        provider: "import",
        status: "new",
      }));
      if (!inputs.length) throw new Error("No rows found in CSV.");
      const created = await adapter.createLeads(inputs);
      await adapter.createActivity({ type: "import", summary: `Imported ${created.length} leads from CSV` });
      return ok({ imported: created.length, leads: await adapter.listLeads() });
    }

    const input = leadCreateSchema.parse(body);
    const lead = await adapter.createLead({ ...input, email: input.email || null });
    await adapter.createActivity({ leadId: lead.id, type: "lead", summary: `Added ${lead.name} to the CRM` });
    return ok({ lead });
  },
  { methods: ["POST"], rateLimit: { limit: 60, windowMs: 60000 } },
);
