import { IS_LOCAL_MODE } from "../config";
import { serverEnv } from "../env";

export interface LeadSearchFilters {
  titles: string[];
  locations: string[];
  industries: string[];
  keywords?: string;
  employeeMin?: number;
  employeeMax?: number;
  limit?: number;
}

export interface ApolloPerson {
  name?: string;
  first_name?: string;
  last_name?: string;
  title?: string;
  organization?: { name?: string; industry?: string; estimated_num_employees?: number };
  email?: string;
  phone_numbers?: Array<{ raw_number?: string; number?: string; type?: string }>;
  city?: string;
  state?: string;
  country?: string;
  linkedin_url?: string;
  [key: string]: unknown;
}

export interface NormalizedProspect {
  name: string;
  title: string | null;
  company: string | null;
  email: string | null;
  phone: string | null;
  location: string | null;
  industry: string | null;
  linkedinUrl: string | null;
  enrichment: Record<string, unknown>;
}

export class ProviderError extends Error {
  constructor(message: string, public code = "provider_error") {
    super(message);
  }
}

function normalize(person: ApolloPerson): NormalizedProspect {
  const name = person.name || [person.first_name, person.last_name].filter(Boolean).join(" ").trim() || "Unknown prospect";
  return {
    name,
    title: person.title || null,
    company: person.organization?.name || null,
    email: person.email || null,
    phone: person.phone_numbers?.[0]?.raw_number || person.phone_numbers?.[0]?.number || null,
    location: [person.city, person.state, person.country].filter(Boolean).join(", ") || null,
    industry: person.organization?.industry || null,
    linkedinUrl: person.linkedin_url || null,
    enrichment: {
      employees: person.organization?.estimated_num_employees || null,
      apolloId: person.id || null,
    },
  };
}

const LOCAL_NAMES = [
  ["Avery Brooks", "VP Sales", "Ridgeline Software", "SaaS", "San Francisco, CA"],
  ["Nina Patel", "Head of Revenue", "Cobalt Metrics", "Fintech", "New York, NY"],
  ["Owen Foster", "Sales Director", "Harborline", "Logistics", "Chicago, IL"],
  ["Isabella Rossi", "RevOps Lead", "Meridian Labs", "SaaS", "Boston, MA"],
  ["Ethan Cole", "VP Growth", "Northwind", "E-commerce", "Austin, TX"],
  ["Camille Laurent", "Sales Manager", "Boreal Systems", "Manufacturing", "Toronto, ON"],
  ["Rahul Mehta", "Revenue Director", "Quanta Works", "AI", "Seattle, WA"],
  ["Grace Okafor", "Head of Sales", "Juniper Cloud", "SaaS", "Denver, CO"],
] as const;

function localSearch(filters: LeadSearchFilters): NormalizedProspect[] {
  const selectedTitle = filters.titles[0] || "Sales Leader";
  const selectedIndustry = filters.industries[0] || "SaaS";
  const count = Math.max(1, Math.min(filters.limit || 5, 20));
  return LOCAL_NAMES.slice(0, count).map(([name, title, company, industry, location], index) => ({
    name,
    title: filters.titles.length ? selectedTitle : title,
    company,
    email: `${name.toLowerCase().replace(/\s+/g, ".")}@${company.toLowerCase().replace(/[^a-z]/g, "")}.com`,
    phone: `+1 202 555 ${String(1000 + index).slice(-4)}`,
    location,
    industry: filters.industries.length ? selectedIndustry : industry,
    linkedinUrl: `https://linkedin.com/in/${name.toLowerCase().replace(/\s+/g, "-")}`,
    enrichment: { employees: 40 + index * 17, source: "local_simulation" },
  }));
}

export async function searchApolloPeople(filters: LeadSearchFilters): Promise<NormalizedProspect[]> {
  if (!serverEnv.apolloKey) {
    if (IS_LOCAL_MODE) return localSearch(filters);
    throw new ProviderError("Apollo API key is not configured. Add APOLLO_API_KEY to .env.local.", "apollo_not_configured");
  }
  const body: Record<string, unknown> = {
    page: 1,
    per_page: Math.max(1, Math.min(filters.limit || 10, 100)),
    person_titles: filters.titles,
    person_locations: filters.locations,
    organization_industry_tag_ids: filters.industries.length ? filters.industries : undefined,
    q_organization_domains: filters.keywords || undefined,
    organization_num_employees_ranges:
      filters.employeeMin || filters.employeeMax
        ? [`${filters.employeeMin || 1},${filters.employeeMax || 10000}`]
        : undefined,
    api_key: serverEnv.apolloKey,
  };
  const response = await fetch("https://api.apollo.io/api/v1/mixed_people/search", {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-Api-Key": serverEnv.apolloKey, Accept: "application/json" },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(25000),
  });
  if (!response.ok) {
    const detail = await response.text().catch(() => "");
    throw new ProviderError(`Apollo search failed (${response.status}). ${detail.slice(0, 240)}`, "apollo_http_error");
  }
  const data = (await response.json()) as { people?: ApolloPerson[] };
  return (data.people || []).map(normalize);
}

export async function enrichApolloPerson(input: NormalizedProspect): Promise<NormalizedProspect> {
  if (!serverEnv.apolloKey) {
    if (IS_LOCAL_MODE) {
      return {
        ...input,
        email: input.email || `${input.name.toLowerCase().replace(/\s+/g, ".")}@${(input.company || "company").toLowerCase().replace(/[^a-z]/g, "")}.com`,
        phone: input.phone || "+1 202 555 0142",
        enrichment: { ...input.enrichment, verified: true, source: "local_simulation", LinkedIn: input.linkedinUrl },
      };
    }
    throw new ProviderError("Apollo API key is not configured. Add APOLLO_API_KEY to .env.local.", "apollo_not_configured");
  }
  const response = await fetch("https://api.apollo.io/api/v1/people/match", {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-Api-Key": serverEnv.apolloKey, Accept: "application/json" },
    body: JSON.stringify({
      api_key: serverEnv.apolloKey,
      email: input.email,
      first_name: input.name.split(" ")[0],
      last_name: input.name.split(" ").slice(-1)[0],
      organization_name: input.company,
      reveal_personal_emails: true,
    }),
    signal: AbortSignal.timeout(20000),
  });
  if (!response.ok) {
    const detail = await response.text().catch(() => "");
    throw new ProviderError(`Apollo enrichment failed (${response.status}). ${detail.slice(0, 240)}`, "apollo_http_error");
  }
  const data = (await response.json()) as { person?: ApolloPerson };
  if (!data.person) return { ...input, enrichment: { ...input.enrichment, verified: false } };
  const enriched = normalize(data.person);
  return {
    ...input,
    email: enriched.email || input.email,
    phone: enriched.phone || input.phone,
    location: enriched.location || input.location,
    linkedinUrl: enriched.linkedinUrl || input.linkedinUrl,
    enrichment: { ...input.enrichment, ...enriched.enrichment, verified: Boolean(enriched.email || enriched.phone) },
  };
}
