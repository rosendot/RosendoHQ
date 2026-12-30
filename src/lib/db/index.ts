import { env } from "cloudflare:workers";
import { COLUMNS, type ColumnType, type TableName } from "./columns";

/**
 * Small query builder over D1.
 *
 * Queries resolve to `{ data, error }` and never throw, so route handlers can turn
 * `error` into a response. Table and column names are checked against COLUMNS before
 * they reach SQL; values are always bound.
 */

/* eslint-disable @typescript-eslint/no-explicit-any */
type Row = Record<string, any>;
// Rows are untyped for callers, who assign them to the types in src/types.
type AnyRow = any;
/* eslint-enable @typescript-eslint/no-explicit-any */
type DbError = { message: string };
type Result<T> = { data: T; error: null } | { data: null; error: DbError };

type Statement = { sql: string; params: unknown[] };
type Embed = { table: TableName; column: string; columns: string[] };

/** Column that points at each table that can be embedded, e.g. select("*, home_area(id, name)"). */
const FOREIGN_KEYS: Partial<Record<TableName, string>> = {
  habit: "habit_id",
  home_appliance: "appliance_id",
  home_area: "area_id",
  home_contractor: "contractor_id",
  home_maintenance_template: "template_id",
  home_supply_item: "supply_item_id",
  maintenance_template: "template_id",
  media_item: "media_item_id",
};

/** Columns that sort by meaning rather than alphabetically. */
const SORT_ORDER: Record<string, string[]> = {
  "goal.status": ["active", "completed", "abandoned", "on_hold"],
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function typeOf(table: TableName, column: string): ColumnType {
  const columns: Record<string, ColumnType> = COLUMNS[table];
  if (!Object.hasOwn(columns, column)) {
    throw new Error(`Could not find the '${column}' column of '${table}'`);
  }
  return columns[column];
}

function invalid(type: string, value: unknown): never {
  throw new Error(`Invalid input for type ${type}: ${JSON.stringify(value)}`);
}

/** Convert a JavaScript value to what the column stores, rejecting values of the wrong type. */
function encode(type: ColumnType, value: unknown): string | number | null {
  if (value === null || value === undefined) return null;

  switch (type) {
    case "text":
      return typeof value === "object" ? JSON.stringify(value) : String(value);
    case "json":
      return JSON.stringify(value);
    case "uuid":
      if (typeof value !== "string" || !UUID.test(value)) invalid("uuid", value);
      return value.toLowerCase();
    case "bool":
      if (value === true || value === "true" || value === 1) return 1;
      if (value === false || value === "false" || value === 0) return 0;
      return invalid("boolean", value);
    case "int":
    case "real":
    case "real2":
    case "real3": {
      const isNumeric =
        typeof value === "number" || (typeof value === "string" && value.trim() !== "");
      const number = isNumeric ? Number(value) : NaN;
      if (!Number.isFinite(number)) invalid("number", value);
      if (type === "int" && !Number.isInteger(number)) invalid("integer", value);
      if (type === "real2") return Math.round(number * 100) / 100;
      if (type === "real3") return Math.round(number * 1000) / 1000;
      return number;
    }
    case "date": {
      // Timestamps are accepted and cut down to their date.
      const day = typeof value === "string" ? value.slice(0, 10) : "";
      const parsed = /^\d{4}-\d{2}-\d{2}$/.test(day) ? new Date(`${day}T00:00:00Z`) : null;
      if (!parsed || isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== day) {
        invalid("date", value);
      }
      return day;
    }
    case "time": {
      const match = /^([01]\d|2[0-3]):([0-5]\d)(?::([0-5]\d))?/.exec(String(value));
      if (!match) return invalid("time", value);
      return `${match[1]}:${match[2]}:${match[3] ?? "00"}`;
    }
    case "timestamp": {
      const parsed = new Date(value as string);
      if (value === "" || isNaN(parsed.getTime())) invalid("timestamp", value);
      return parsed.toISOString();
    }
  }
}

function decode(table: TableName, row: Row): Row {
  const out: Row = {};
  for (const [column, value] of Object.entries(row)) {
    const type = typeOf(table, column);
    if (value === null) out[column] = null;
    else if (type === "bool") out[column] = value === 1;
    else if (type === "json") out[column] = JSON.parse(value);
    else out[column] = value;
  }
  return out;
}

function parseColumns(table: TableName, list: string): string[] {
  const columns = list.split(",").map((c) => c.trim());
  if (columns.includes("*")) return ["*"];
  columns.forEach((c) => typeOf(table, c));
  return columns;
}

/** Split `*, home_area(id, name)` into the table's own columns and its embedded rows. */
function parseSelect(table: TableName, select: string): { columns: string[]; embeds: Embed[] } {
  const embeds: Embed[] = [];
  const own = select.replace(/,?\s*(\w+)\s*\(([^)]*)\)/g, (_, name: TableName, list: string) => {
    const column = FOREIGN_KEYS[name];
    if (!column) throw new Error(`Cannot embed '${name}' in '${table}'`);
    typeOf(table, column);
    embeds.push({ table: name, column, columns: parseColumns(name, list) });
    return "";
  });
  return { columns: parseColumns(table, own), embeds };
}

const columnSql = (columns: string[]) =>
  columns[0] === "*" ? "*" : columns.map((c) => `"${c}"`).join(", ");

const prepare = ({ sql, params }: Statement) => env.DB.prepare(sql).bind(...params);

const run = async ({ sql, params }: Statement): Promise<Row[]> =>
  (await prepare({ sql, params }).all<Row>()).results;

/** `id IN (...)` bound as one JSON parameter, because D1 allows only 100 per query. */
const idIn = "id IN (SELECT value FROM json_each(?))";

class Query<T = AnyRow[]> implements PromiseLike<Result<T>> {
  private action: "select" | "insert" | "update" | "delete" = "select";
  private rows: Row[] = [];
  private returning: string | null = null;
  private cardinality: "many" | "one" | "maybe" = "many";
  private filters: (() => Statement)[] = [];
  private orders: string[] = [];

  constructor(private table: TableName) {}

  select(columns = "*"): this {
    this.returning = columns;
    return this;
  }

  insert(rows: object | object[]): this {
    this.action = "insert";
    this.rows = Array.isArray(rows) ? rows : [rows];
    return this;
  }

  update(values: object): this {
    this.action = "update";
    this.rows = [values];
    return this;
  }

  delete(): this {
    this.action = "delete";
    return this;
  }

  eq(column: string, value: unknown): this {
    return this.compare(column, "=", value);
  }

  gte(column: string, value: unknown): this {
    return this.compare(column, ">=", value);
  }

  lte(column: string, value: unknown): this {
    return this.compare(column, "<=", value);
  }

  /** Rows that match the value, plus rows where the column is empty. */
  eqOrNull(column: string, value: unknown): this {
    return this.compare(column, "=", value, true);
  }

  /** Rows on or after the value, plus rows where the column is empty. */
  gteOrNull(column: string, value: unknown): this {
    return this.compare(column, ">=", value, true);
  }

  in(column: string, values: unknown[]): this {
    return this.where(() => ({
      sql: `"${column}" IN (SELECT value FROM json_each(?))`,
      params: [JSON.stringify(values.map((v) => encode(typeOf(this.table, column), v)))],
    }));
  }

  /** Case-insensitive "contains" across any of the columns. */
  search(columns: string[], term: string): this {
    return this.where(() => {
      columns.forEach((c) => typeOf(this.table, c));
      return {
        // instr, not LIKE: D1 rejects LIKE patterns over 50 bytes.
        sql: `(${columns.map((c) => `instr(lower("${c}"), lower(?)) > 0`).join(" OR ")})`,
        params: columns.map(() => term),
      };
    });
  }

  /** Empty values sort last when ascending and first when descending, unless told otherwise. */
  order(column: string, options: { ascending?: boolean; nullsFirst?: boolean } = {}): this {
    const { ascending = true, nullsFirst = !ascending } = options;
    const ranks = SORT_ORDER[`${this.table}.${column}`];
    const key = ranks
      ? `CASE "${column}" ${ranks.map((v, i) => `WHEN '${v}' THEN ${i}`).join(" ")} END`
      : `"${column}" COLLATE NOCASE`;
    typeOf(this.table, column);
    this.orders.push(`${key} ${ascending ? "ASC" : "DESC"} NULLS ${nullsFirst ? "FIRST" : "LAST"}`);
    return this;
  }

  /** Expect exactly one row; anything else is an error. */
  single(): Query<AnyRow> {
    this.cardinality = "one";
    return this as unknown as Query<AnyRow>;
  }

  /** Expect one row or none; none gives `data: null`. */
  maybeSingle(): Query<AnyRow | null> {
    this.cardinality = "maybe";
    return this as unknown as Query<AnyRow | null>;
  }

  then<A = Result<T>, B = never>(
    onfulfilled?: ((value: Result<T>) => A | PromiseLike<A>) | null,
    onrejected?: ((reason: unknown) => B | PromiseLike<B>) | null,
  ): Promise<A | B> {
    return this.execute().then(onfulfilled, onrejected);
  }

  private where(filter: () => Statement): this {
    this.filters.push(filter);
    return this;
  }

  private compare(column: string, operator: string, value: unknown, orNull = false): this {
    return this.where(() => {
      const params = [encode(typeOf(this.table, column), value)];
      const sql = `"${column}" ${operator} ?`;
      return { sql: orNull ? `(${sql} OR "${column}" IS NULL)` : sql, params };
    });
  }

  private whereClause(): Statement {
    const parts = this.filters.map((f) => f());
    return {
      sql: parts.length ? ` WHERE ${parts.map((p) => p.sql).join(" AND ")}` : "",
      params: parts.flatMap((p) => p.params),
    };
  }

  private async execute(): Promise<Result<T>> {
    try {
      const rows = await this.rowsFor();
      if (this.cardinality === "many") return { data: rows as T, error: null };
      if (rows.length > 1 || (rows.length === 0 && this.cardinality === "one")) {
        throw new Error(`Expected one row from '${this.table}' but found ${rows.length}`);
      }
      return { data: (rows[0] ?? null) as T, error: null };
    } catch (e) {
      return { data: null, error: { message: e instanceof Error ? e.message : String(e) } };
    }
  }

  private async rowsFor(): Promise<Row[]> {
    if (this.action === "select") return this.read(this.whereClause());

    const ids = await this.write();
    if (this.returning === null) return [];
    // Read rows back instead of using RETURNING, which misses changes made by triggers.
    return this.read({ sql: ` WHERE ${idIn}`, params: [JSON.stringify(ids)] });
  }

  private async read(where: Statement): Promise<Row[]> {
    const { columns, embeds } = parseSelect(this.table, this.returning ?? "*");
    const order = this.orders.length ? ` ORDER BY ${this.orders.join(", ")}` : "";
    const found = await run({
      sql: `SELECT ${columnSql(columns)} FROM ${this.table}${where.sql}${order}`,
      params: where.params,
    });
    const rows = found.map((r) => decode(this.table, r));

    await Promise.all(
      embeds.map(async (embed) => {
        const ids = [...new Set(rows.map((r) => r[embed.column]).filter(Boolean))];
        const related = ids.length
          ? await run({
              sql: `SELECT id AS _id, ${columnSql(embed.columns)} FROM ${embed.table} WHERE ${idIn}`,
              params: [JSON.stringify(ids)],
            })
          : [];
        const byId = new Map(related.map(({ _id, ...r }) => [_id, decode(embed.table, r)]));
        rows.forEach((r) => (r[embed.table] = byId.get(r[embed.column]) ?? null));
      }),
    );
    return rows;
  }

  /** Run the write and return the ids of the rows it touched. */
  private async write(): Promise<string[]> {
    const entriesOf = (row: Row) =>
      Object.entries(row)
        .filter(([, value]) => value !== undefined)
        .map(([column, value]) => ({ column, value: encode(typeOf(this.table, column), value) }));

    if (this.action === "insert") {
      const ids: string[] = [];
      const statements = this.rows.map((row) => {
        const entries = entriesOf({ id: crypto.randomUUID(), ...row });
        ids.push(entries.find((e) => e.column === "id")!.value as string);
        return prepare({
          sql: `INSERT INTO ${this.table} (${entries.map((e) => `"${e.column}"`).join(", ")}) VALUES (${entries.map(() => "?").join(", ")})`,
          params: entries.map((e) => e.value),
        });
      });
      // A batch is one transaction: either every row is added or none is.
      if (statements.length) await env.DB.batch(statements);
      return ids;
    }

    const where = this.whereClause();
    if (!where.sql) throw new Error(`Refusing to ${this.action} every row of '${this.table}'`);

    const entries = this.action === "update" ? entriesOf(this.rows[0]) : [];
    let sql = `DELETE FROM ${this.table}${where.sql} RETURNING id`;
    if (this.action === "update") {
      sql = entries.length
        ? `UPDATE ${this.table} SET ${entries.map((e) => `"${e.column}" = ?`).join(", ")}${where.sql} RETURNING id`
        : `SELECT id FROM ${this.table}${where.sql}`;
    }
    const touched = await run({ sql, params: [...entries.map((e) => e.value), ...where.params] });
    return touched.map((r) => r.id);
  }
}

export const db = {
  from: (table: TableName) => new Query(table),
};
