// The serverless driver talks to a test-only fetch implementation. Never
// include store credentials in a unit test or make a real database request.
process.env.KP_DATABASE_URL = "postgresql://test:fixture@ep-example.example.invalid/test"
export const adminHeaders = { origin: "https://example.com", "content-type": "application/json", cookie: "kp_admin=" + "d".repeat(64) }
export function queryOf(init?: RequestInit): { query: string; params: string[] } {
  return JSON.parse(String(init?.body))
}
export function results(rows: Record<string,unknown>[] = []) {
  const names = Object.keys(rows[0] ?? {})
  return Response.json({
    fields: names.map(name => ({ name, dataTypeID: 3802 })),
    rows: rows.map(row => names.map(key => JSON.stringify(row[key]))),
    rowCount: rows.length,
  })
}
