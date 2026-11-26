import { DatabaseSync } from "node:sqlite";
import fs from "node:fs";
import path from "node:path";
import type { FilterOp, QueryFilter } from "../types";
import { uid } from "../utils";

const DATA_DIR = path.join(process.cwd(), ".data");
const DB_PATH = path.join(DATA_DIR, "connector.db");

let database: DatabaseSync | null = null;

const TABLES = new Set([
  "users",
  "profiles",
  "leads",
  "campaigns",
  "campaign_steps",
  "campaign_enrollments",
  "emails",
  "inbound_replies",
  "tasks",
  "notifications",
  "meetings",
  "integrations",
  "ai_recommendations",
  "files",
  "activities",
  "reports",
]);

const JSON_COLUMNS = new Set(["icp", "enrichment", "settings", "metadata", "action", "filters", "content"]);
const DATE_COLUMNS = new Set([
  "created_at",
  "updated_at",
  "last_contacted_at",
  "expires_at",
  "next_send_at",
  "sent_at",
  "received_at",
  "due_at",
  "start_at",
  "end_at",
]);
const BOOL_COLUMNS = new Set(["onboarding_complete", "meeting_intent", "processed", "read"]);

function camelToSnake(value: string) {
  return value.replace(/[A-Z]/g, (letter) => `_${letter.toLowerCase()}`);
}

function snakeToCamel(value: string) {
  return value.replace(/_([a-z])/g, (_, letter: string) => letter.toUpperCase());
}

function assertIdentifier(value: string) {
  if (!/^[a-z][a-z0-9_]*$/.test(value)) throw new Error(`Invalid SQL identifier: ${value}`);
  return value;
}

function toSqlValue(value: unknown, column?: string): string | number | null {
  if (value === undefined || value === null) return null;
  if (value instanceof Date) return value.getTime();
  if (typeof value === "boolean") return value ? 1 : 0;
  if (typeof value === "string" && column && DATE_COLUMNS.has(column)) {
    const parsed = Date.parse(value);
    return Number.isNaN(parsed) ? value : parsed;
  }
  if (typeof value === "number" || typeof value === "string") return value;
  return JSON.stringify(value);
}

function fromSqlValue(column: string, value: unknown): unknown {
  if (value === null || value === undefined) return null;
  if (JSON_COLUMNS.has(column)) {
    if (typeof value === "string") {
      try {
        return JSON.parse(value);
      } catch {
        return {};
      }
    }
    return value;
  }
  if (DATE_COLUMNS.has(column)) {
    if (typeof value === "number") return new Date(value).toISOString();
    if (typeof value === "string") return value;
  }
  if (BOOL_COLUMNS.has(column)) return Boolean(value);
  return value;
}

export function getLocalDb(): DatabaseSync {
  if (database) return database;
  fs.mkdirSync(DATA_DIR, { recursive: true });
  database = new DatabaseSync(DB_PATH);
  database.exec("PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 5000;");
  database.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      email TEXT NOT NULL UNIQUE COLLATE NOCASE,
      password_hash TEXT NOT NULL,
      full_name TEXT NOT NULL DEFAULT '',
      reset_token TEXT,
      reset_expires INTEGER,
      created_at INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS profiles (
      id TEXT PRIMARY KEY,
      email TEXT,
      full_name TEXT NOT NULL DEFAULT '',
      company TEXT NOT NULL DEFAULT '',
      role TEXT NOT NULL DEFAULT '',
      timezone TEXT NOT NULL DEFAULT 'UTC',
      icp TEXT NOT NULL DEFAULT '{}',
      tone TEXT NOT NULL DEFAULT 'professional',
      product_description TEXT NOT NULL DEFAULT '',
      onboarding_complete INTEGER NOT NULL DEFAULT 0,
      created_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS leads (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      name TEXT NOT NULL,
      title TEXT,
      company TEXT,
      email TEXT,
      phone TEXT,
      linkedin_url TEXT,
      location TEXT,
      industry TEXT,
      source TEXT NOT NULL DEFAULT 'manual',
      provider TEXT NOT NULL DEFAULT 'manual',
      status TEXT NOT NULL DEFAULT 'new',
      score INTEGER,
      insight TEXT,
      enrichment TEXT NOT NULL DEFAULT '{}',
      last_contacted_at INTEGER,
      created_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS campaigns (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      name TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      goal TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'draft',
      settings TEXT NOT NULL DEFAULT '{}',
      created_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS campaign_steps (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      campaign_id TEXT NOT NULL,
      step_order INTEGER NOT NULL,
      subject TEXT NOT NULL,
      body TEXT NOT NULL,
      delay_days INTEGER NOT NULL DEFAULT 0,
      channel TEXT NOT NULL DEFAULT 'email',
      created_at INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS campaign_enrollments (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      campaign_id TEXT NOT NULL,
      lead_id TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'active',
      current_step INTEGER NOT NULL DEFAULT 0,
      next_send_at INTEGER NOT NULL,
      gmail_thread_id TEXT,
      last_error TEXT,
      created_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL,
      UNIQUE(campaign_id, lead_id)
    );
    CREATE TABLE IF NOT EXISTS emails (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      lead_id TEXT,
      campaign_id TEXT,
      enrollment_id TEXT,
      direction TEXT NOT NULL DEFAULT 'outbound',
      from_email TEXT,
      to_email TEXT,
      subject TEXT,
      body TEXT,
      gmail_message_id TEXT,
      gmail_thread_id TEXT,
      provider TEXT NOT NULL DEFAULT 'gmail',
      status TEXT NOT NULL DEFAULT 'sent',
      error TEXT,
      sent_at INTEGER NOT NULL,
      created_at INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS inbound_replies (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      lead_id TEXT,
      email_id TEXT,
      gmail_message_id TEXT,
      gmail_thread_id TEXT,
      from_email TEXT,
      subject TEXT,
      body TEXT NOT NULL,
      received_at INTEGER NOT NULL,
      ai_intent TEXT,
      sentiment TEXT,
      confidence REAL,
      suggested_reply TEXT,
      meeting_intent INTEGER NOT NULL DEFAULT 0,
      processed INTEGER NOT NULL DEFAULT 0,
      created_at INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS tasks (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      lead_id TEXT,
      title TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      due_at INTEGER,
      status TEXT NOT NULL DEFAULT 'pending',
      source TEXT NOT NULL DEFAULT 'manual',
      metadata TEXT NOT NULL DEFAULT '{}',
      created_at INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS notifications (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      title TEXT NOT NULL,
      body TEXT NOT NULL DEFAULT '',
      type TEXT NOT NULL DEFAULT 'info',
      href TEXT,
      read INTEGER NOT NULL DEFAULT 0,
      created_at INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS meetings (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      lead_id TEXT,
      title TEXT NOT NULL,
      start_at INTEGER NOT NULL,
      end_at INTEGER NOT NULL,
      attendee_email TEXT NOT NULL,
      google_event_id TEXT,
      meet_link TEXT,
      status TEXT NOT NULL DEFAULT 'scheduled',
      source TEXT NOT NULL DEFAULT 'manual',
      created_at INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS integrations (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      provider TEXT NOT NULL,
      email TEXT,
      access_token_enc TEXT,
      refresh_token_enc TEXT,
      scopes TEXT,
      expires_at INTEGER,
      status TEXT NOT NULL DEFAULT 'disconnected',
      last_error TEXT,
      updated_at INTEGER NOT NULL,
      UNIQUE(user_id, provider)
    );
    CREATE TABLE IF NOT EXISTS ai_recommendations (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      lead_id TEXT,
      campaign_id TEXT,
      kind TEXT NOT NULL,
      severity TEXT NOT NULL DEFAULT 'medium',
      title TEXT NOT NULL,
      detail TEXT NOT NULL DEFAULT '',
      action TEXT NOT NULL DEFAULT '{}',
      status TEXT NOT NULL DEFAULT 'pending',
      created_at INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS files (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      lead_id TEXT,
      name TEXT NOT NULL,
      path TEXT NOT NULL,
      mime_type TEXT,
      size INTEGER NOT NULL DEFAULT 0,
      created_at INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS activities (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      lead_id TEXT,
      campaign_id TEXT,
      type TEXT NOT NULL,
      summary TEXT NOT NULL,
      metadata TEXT NOT NULL DEFAULT '{}',
      created_at INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS reports (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      name TEXT NOT NULL,
      type TEXT NOT NULL,
      filters TEXT NOT NULL DEFAULT '{}',
      content TEXT NOT NULL DEFAULT '{}',
      created_at INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_leads_user ON leads(user_id, created_at);
    CREATE INDEX IF NOT EXISTS idx_emails_user ON emails(user_id, sent_at);
    CREATE INDEX IF NOT EXISTS idx_replies_user ON inbound_replies(user_id, received_at);
    CREATE INDEX IF NOT EXISTS idx_enrollments_due ON campaign_enrollments(status, next_send_at);
    CREATE INDEX IF NOT EXISTS idx_activities_user ON activities(user_id, created_at);
  `);
  for (const table of TABLES) {
    database.exec(`UPDATE ${assertIdentifier(table)} SET id = lower(hex(randomblob(16))) WHERE id IS NULL`);
  }
  return database;
}

export interface SelectOptions {
  filters?: QueryFilter[];
  orderBy?: { col: string; ascending?: boolean }[];
  limit?: number;
}

export const localDb = {
  select<T = Record<string, unknown>>(table: string, options: SelectOptions = {}): T[] {
    if (!TABLES.has(table)) throw new Error(`Unknown table: ${table}`);
    const clauses: string[] = [];
    const params: Array<string | number | null> = [];
    for (const filter of options.filters || []) {
      const col = assertIdentifier(camelToSnake(filter.col));
      const op = filter.op as FilterOp;
      if (op === "isNull") clauses.push(`${col} IS NULL`);
      else if (op === "notNull") clauses.push(`${col} IS NOT NULL`);
      else if (op === "in") {
        const values = Array.isArray(filter.value) ? filter.value : [];
        if (!values.length) return [];
        clauses.push(`${col} IN (${values.map(() => "?").join(",")})`);
        params.push(...values.map((value) => toSqlValue(value, col)));
      } else {
        const operator = op === "neq" ? "!=" : op === "lte" ? "<=" : op === "gte" ? ">=" : "=";
        clauses.push(`${col} ${operator} ?`);
        params.push(toSqlValue(filter.value, col));
      }
    }
    let sql = `SELECT * FROM ${assertIdentifier(table)}`;
    if (clauses.length) sql += ` WHERE ${clauses.join(" AND ")}`;
    if (options.orderBy?.length) {
      sql += ` ORDER BY ${options.orderBy.map((o) => `${assertIdentifier(camelToSnake(o.col))} ${o.ascending === false ? "DESC" : "ASC"}`).join(", ")}`;
    }
    if (options.limit) sql += ` LIMIT ${Math.max(1, Math.min(10000, Math.floor(options.limit)))}`;
    const statement = getLocalDb().prepare(sql);
    const rows = statement.all(...params) as Array<Record<string, unknown>>;
    return rows.map((row) => {
      const result: Record<string, unknown> = {};
      for (const [key, value] of Object.entries(row)) result[snakeToCamel(key)] = fromSqlValue(key, value);
      return result as T;
    });
  },

  insert<T = Record<string, unknown>>(table: string, rows: Array<Record<string, unknown>>): T[] {
    if (!TABLES.has(table) || !rows.length) return [];
    const db = getLocalDb();
    const inserted: T[] = [];
    const prepared = rows.map((row) => ({ ...row, id: row.id || uid() }));
    const keys = Object.keys(prepared[0]).map(camelToSnake);
    const placeholders = keys.map(() => "?").join(",");
    const sql = `INSERT INTO ${assertIdentifier(table)} (${keys.map(assertIdentifier).join(",")}) VALUES (${placeholders})`;
    const statement = db.prepare(sql);
    for (const row of prepared) {
      const values = Object.keys(prepared[0]).map((key) => toSqlValue((row as Record<string, unknown>)[key], camelToSnake(key)));
      statement.run(...values);
      const found = localDb.select<T>(table, { filters: [{ col: "id", op: "eq", value: row.id }], limit: 1 })[0];
      if (found) inserted.push(found);
    }
    return inserted;
  },

  update<T = Record<string, unknown>>(table: string, filters: QueryFilter[], patch: Record<string, unknown>): T[] {
    if (!TABLES.has(table) || !Object.keys(patch).length) return [];
    const columns = Object.keys(patch).map(camelToSnake);
    const set = columns.map((col) => `${assertIdentifier(col)} = ?`).join(", ");
    const values = Object.keys(patch).map((key) => toSqlValue(patch[key], camelToSnake(key)));
    const clauses: string[] = [];
    const filterValues: Array<string | number | null> = [];
    for (const filter of filters) {
      const col = assertIdentifier(camelToSnake(filter.col));
      if (filter.op === "isNull") clauses.push(`${col} IS NULL`);
      else if (filter.op === "notNull") clauses.push(`${col} IS NOT NULL`);
      else if (filter.op === "in") {
        const list = Array.isArray(filter.value) ? filter.value : [];
        if (!list.length) return [];
        clauses.push(`${col} IN (${list.map(() => "?").join(",")})`);
        filterValues.push(...list.map((value) => toSqlValue(value, col)));
      } else {
        const operator = filter.op === "neq" ? "!=" : filter.op === "lte" ? "<=" : filter.op === "gte" ? ">=" : "=";
        clauses.push(`${col} ${operator} ?`);
        filterValues.push(toSqlValue(filter.value, col));
      }
    }
    const sql = `UPDATE ${assertIdentifier(table)} SET ${set} WHERE ${clauses.join(" AND ")}`;
    getLocalDb().prepare(sql).run(...values, ...filterValues);
    return localDb.select<T>(table, { filters });
  },

  delete(table: string, filters: QueryFilter[]): number {
    if (!TABLES.has(table)) return 0;
    const clauses: string[] = [];
    const values: Array<string | number | null> = [];
    for (const filter of filters) {
      const col = assertIdentifier(camelToSnake(filter.col));
      if (filter.op === "isNull") clauses.push(`${col} IS NULL`);
      else if (filter.op === "in") {
        const list = Array.isArray(filter.value) ? filter.value : [];
        if (!list.length) return 0;
        clauses.push(`${col} IN (${list.map(() => "?").join(",")})`);
        values.push(...list.map((value) => toSqlValue(value, col)));
      } else {
        clauses.push(`${col} = ?`);
        values.push(toSqlValue(filter.value, col));
      }
    }
    const result = getLocalDb().prepare(`DELETE FROM ${assertIdentifier(table)} WHERE ${clauses.join(" AND ")}`).run(...values);
    return Number(result.changes);
  },
};
