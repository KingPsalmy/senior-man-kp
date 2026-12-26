import { neon } from "@neondatabase/serverless"

// Server only. Callers supply fixed table/column names. All values go through
// PostgreSQL parameters, including lists, RPC arguments and pagination.
export function database() {
  const url = process.env.KP_DATABASE_URL
  if (!url) throw new Error("Store database is not configured")
  return neon(url)
}

const tables = new Set([
  "admin_users", "beats", "orders", "cart_items", "favorites", "purchases",
  "upgrade_requests", "receipt_outbox", "studio_messages", "studio_replies",
  "studio_alerts", "studio_devices", "studio_deliveries",
])
const functions = new Map<string, [string[], boolean]>([
  ["consume_request_limit", [["p_key","p_limit","p_window"], false]],
  ["increment_play_count", [["beat_id"], false]],
  ["fulfill_verified_order", [["p_quote"], false]],
  ["record_completed_refund", [["p_reference","p_beat_id"], false]],
  ["claim_receipt", [["p_reference"], true]],
  ["studio_overview", [[], false]],
  ["studio_customers", [["page_offset"], true]],
  ["claim_studio_notifications", [[], true]],
])

function identifier(name: string) {
  if (!/^[a-z_][a-z0-9_]*$/.test(name)) throw new Error("Unknown column")
  return '"' + name + '"'
}

function projection(fields: string) {
  const nested = fields.match(/(?:^|,)\s*beats\(([^()]+)\)\s*$/)
  const flat = (nested ? fields.slice(0, nested.index) : fields).trim()
  const parts = flat ? flat.split(",").map(s => s.trim() === "*" ? "t.*" : "t." + identifier(s.trim())) : []
  if (nested) {
    const selected = nested[1].split(",").map(s => "b." + identifier(s.trim())).join(",")
    parts.push("(select row_to_json(r) from (select " + selected + " from public.beats b where b.id=t.beat_id) r) as beats")
  }
  if (!parts.length) throw new Error("Missing columns")
  return parts.join(",")
}

function failure(cause: unknown) {
  const code = (cause as {code?: string})?.code
  return { code: code && /^[A-Z0-9]{5}$/.test(code) ? code : "DB_ERROR", message: "Database request failed" }
}

type Values = Record<string, unknown>
type Conflict = { onConflict: string; ignoreDuplicates?: boolean }
type Result<T> = { data: T; error: ReturnType<typeof failure> | null; count: number | null }
// SQL projections vary across handlers. Resolve field types at each consumer.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Row = Record<string, any>
type Operation = "select" | "insert" | "update" | "delete"

// One query per instance. This implements only the operations used by the store.
class StoreQuery implements PromiseLike<Result<Row[]>> {
  private action: Operation = "select"
  private values: Values = {}
  private conflict?: Conflict
  private fields?: string
  private countOnly = false
  private filters: string[] = []
  private params: unknown[] = []
  private sorts: string[] = []
  private take?: number
  private skip?: number
  private signal?: AbortSignal

  constructor(private table: string) {
    if (!tables.has(table)) throw new Error("Unknown table")
  }
  private bind(value: unknown) {
    this.params.push(value)
    return "$" + this.params.length
  }
  select(fields = "*", options?: { count?: "exact"; head?: boolean }) {
    this.fields = projection(fields)
    this.countOnly = options?.head === true
    return this
  }
  insert(values: Values) { this.action = "insert"; this.values = values; return this }
  upsert(values: Values, options: Conflict) { this.conflict = options; return this.insert(values) }
  update(values: Values) { this.action = "update"; this.values = values; return this }
  delete() { this.action = "delete"; return this }
  private where(key: string, operator: string, value: unknown) {
    this.filters.push("t." + identifier(key) + " " + operator + " " + this.bind(value))
    return this
  }
  eq(key: string, value: unknown) { return this.where(key, "=", value) }
  neq(key: string, value: unknown) { return this.where(key, "<>", value) }
  gte(key: string, value: unknown) { return this.where(key, ">=", value) }
  lt(key: string, value: unknown) { return this.where(key, "<", value) }
  lte(key: string, value: unknown) { return this.where(key, "<=", value) }
  is(key: string, value: null) {
    if (value !== null) throw new Error("Expected null")
    this.filters.push("t." + identifier(key) + " is null")
    return this
  }
  in(key: string, items: unknown[]) {
    this.filters.push(items.length ? "t." + identifier(key) + " in (" + items.map(i => this.bind(i)).join(",") + ")" : "false")
    return this
  }
  not(key: string, op: string, value: string) {
    if (op === "like") return this.where(key, "not like", value)
    if (op !== "in" || !/^\([a-f0-9,-]+\)$/i.test(value)) throw new Error("Unexpected filter")
    this.filters.push("t." + identifier(key) + " not in (" + value.slice(1,-1).split(",").map(id => this.bind(id)).join(",") + ")")
    return this
  }
  order(key: string, options?: { ascending?: boolean }) {
    this.sorts.push("t." + identifier(key) + (options?.ascending === false ? " desc" : " asc"))
    return this
  }
  limit(n: number) { this.take = n; return this }
  range(start: number, end: number) { this.skip = start; return this.limit(end - start + 1) }
  abortSignal(signal: AbortSignal) { this.signal = signal; return this }

  private compile() {
    const table = "public." + identifier(this.table) + " as t"
    const where = this.filters.length ? " where " + this.filters.join(" and ") : ""
    if (this.action === "select") {
      const columns = this.countOnly ? "count(*)::int as n" : this.fields
      if (!columns) throw new Error("Missing fields")
      return "select " + columns + " from " + table + where +
        (this.sorts.length ? " order by " + this.sorts.join(",") : "") +
        (this.take !== undefined ? " limit " + this.bind(this.take) : "") +
        (this.skip !== undefined ? " offset " + this.bind(this.skip) : "")
    }
    const returning = this.fields ? " returning " + this.fields : ""
    if (!where && this.action !== "insert") throw new Error("Unfiltered write")
    if (this.action === "delete") return "delete from " + table + where + returning
    const keys = Object.keys(this.values)
    const params = keys.map(k => this.bind(k === "items" ? JSON.stringify(this.values[k]) : this.values[k]))
    if (this.action === "update")
      return "update " + table + " set " + keys.map((k,i) => identifier(k) + "=" + params[i]).join(",") + where + returning
    let statement = "insert into " + table + " (" + keys.map(identifier).join(",") + ") values (" + params.join(",") + ")"
    if (this.conflict) {
      const target = this.conflict.onConflict.split(",")
      statement += " on conflict (" + target.map(identifier).join(",") + ") do "
      statement += this.conflict.ignoreDuplicates ? "nothing" : "update set " +
        keys.filter(k => !target.includes(k)).map(k => identifier(k) + "=excluded." + identifier(k)).join(",")
    }
    return statement + returning
  }

  private async execute(): Promise<Result<Row[]>> {
    try {
      const statement = this.compile()
      const rows = await database().query(statement, this.params, { fetchOptions: { signal: this.signal, cache: "no-store" } })
      for (const row of rows) {
        for (const key of ["basic_price", "premium_price", "exclusive_price", "unlimited_price", "subtotal", "discount", "total", "amount_paid", "price_difference"]) {
          if (typeof row[key] === "string") row[key] = Number(row[key])
        }
      }
      return { data: rows, error: null, count: this.countOnly ? rows[0].n : null }
    } catch (e) {
      return { data: [], error: failure(e), count: null }
    }
  }
  then<A = Result<Row[]>, B = never>(ok?: ((value: Result<Row[]>) => A | PromiseLike<A>) | null, fail?: ((cause: unknown) => B | PromiseLike<B>) | null) {
    return this.execute().then(ok,fail)
  }
  async maybeSingle(): Promise<Result<Row | null>> {
    const { data, error, count } = await this.execute()
    return { data: data.length === 1 ? data[0] : null, error: data.length > 1 ? failure(null) : error, count }
  }
  async single() {
    const result = await this.maybeSingle()
    if (!result.data && !result.error) result.error = failure(null)
    return result
  }
}

export function postgresStore() {
  return {
    from: (table: string) => new StoreQuery(table),
    async rpc(name: string, args: Values = {}) {
      const spec = functions.get(name)
      if (!spec) throw new Error("Unknown database function")
      const [keys, set] = spec
      const values = keys.map(key => key === "p_quote" ? JSON.stringify(args[key]) : args[key])
      const call = "public." + identifier(name) + "(" + values.map((_,i) => "$" + (i+1)).join(",") + ")"
      try {
        const rows = await database().query(set ? "select * from " + call : "select " + call + " as result", values,
          { fetchOptions: { cache: "no-store" } })
        return { data: set ? rows : rows[0].result, error: null }
      } catch (e) {
        return { data: null, error: failure(e) }
      }
    },
  }
}
