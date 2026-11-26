import type { SupabaseClient } from "@supabase/supabase-js";
import { localDb } from "../local/db";
import type { QueryFilter } from "../types";

export interface SelectOptions {
  filters?: QueryFilter[];
  orderBy?: { col: string; ascending?: boolean }[];
  limit?: number;
}

export interface DataDriver {
  select<T>(table: string, options?: SelectOptions): Promise<T[]>;
  insert<T>(table: string, rows: Array<Record<string, unknown>>): Promise<T[]>;
  update<T>(table: string, filters: QueryFilter[], patch: Record<string, unknown>): Promise<T[]>;
  delete(table: string, filters: QueryFilter[]): Promise<number>;
}

function camelToSnake(value: string) {
  return value.replace(/[A-Z]/g, (letter) => `_${letter.toLowerCase()}`);
}

function snakeToCamel(value: string) {
  return value.replace(/_([a-z])/g, (_, letter: string) => letter.toUpperCase());
}

function normalizeRow(row: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(row)) out[snakeToCamel(key)] = value;
  return out;
}

function denormalizeRow(row: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(row)) {
    if (value !== undefined) out[camelToSnake(key)] = value;
  }
  return out;
}

export function createSupabaseDriver(client: SupabaseClient): DataDriver {
  return {
    async select<T>(table: string, options: SelectOptions = {}): Promise<T[]> {
      let query = client.from(table).select("*");
      for (const filter of options.filters || []) {
        const col = camelToSnake(filter.col);
        switch (filter.op) {
          case "eq": query = query.eq(col, filter.value); break;
          case "neq": query = query.neq(col, filter.value); break;
          case "in": query = query.in(col, (filter.value as unknown[]) || []); break;
          case "lte": query = query.lte(col, filter.value as string | number); break;
          case "gte": query = query.gte(col, filter.value as string | number); break;
          case "isNull": query = query.is(col, null); break;
          case "notNull": query = query.not(col, "is", null); break;
        }
      }
      if (options.orderBy?.length) {
        for (const order of options.orderBy) {
          query = query.order(camelToSnake(order.col), { ascending: order.ascending !== false });
        }
      }
      if (options.limit) query = query.limit(options.limit);
      const { data, error } = await query;
      if (error) throw new Error(error.message);
      return ((data || []) as Array<Record<string, unknown>>).map((row) => normalizeRow(row) as T);
    },
    async insert<T>(table: string, rows: Array<Record<string, unknown>>): Promise<T[]> {
      if (!rows.length) return [];
      const { data, error } = await client.from(table).insert(rows.map(denormalizeRow)).select();
      if (error) throw new Error(error.message);
      return ((data || []) as Array<Record<string, unknown>>).map((row) => normalizeRow(row) as T);
    },
    async update<T>(table: string, filters: QueryFilter[], patch: Record<string, unknown>): Promise<T[]> {
      let query = client.from(table).update(denormalizeRow(patch));
      for (const filter of filters) {
        const col = camelToSnake(filter.col);
        switch (filter.op) {
          case "eq": query = query.eq(col, filter.value); break;
          case "neq": query = query.neq(col, filter.value); break;
          case "in": query = query.in(col, (filter.value as unknown[]) || []); break;
          case "lte": query = query.lte(col, filter.value as string | number); break;
          case "gte": query = query.gte(col, filter.value as string | number); break;
          case "isNull": query = query.is(col, null); break;
          case "notNull": query = query.not(col, "is", null); break;
        }
      }
      const { data, error } = await query.select();
      if (error) throw new Error(error.message);
      return ((data || []) as Array<Record<string, unknown>>).map((row) => normalizeRow(row) as T);
    },
    async delete(table: string, filters: QueryFilter[]): Promise<number> {
      let query = client.from(table).delete();
      for (const filter of filters) {
        const col = camelToSnake(filter.col);
        if (filter.op === "in") query = query.in(col, (filter.value as unknown[]) || []);
        else if (filter.op === "isNull") query = query.is(col, null);
        else query = query.eq(col, filter.value);
      }
      const { data, error } = await query.select("id");
      if (error) throw new Error(error.message);
      return data?.length || 0;
    },
  };
}

export const localDriver: DataDriver = {
  async select<T>(table: string, options: SelectOptions = {}): Promise<T[]> {
    return localDb.select<T>(table, options);
  },
  async insert<T>(table: string, rows: Array<Record<string, unknown>>): Promise<T[]> {
    return localDb.insert<T>(table, rows);
  },
  async update<T>(table: string, filters: QueryFilter[], patch: Record<string, unknown>): Promise<T[]> {
    return localDb.update<T>(table, filters, patch);
  },
  async delete(table: string, filters: QueryFilter[]): Promise<number> {
    return localDb.delete(table, filters);
  },
};
