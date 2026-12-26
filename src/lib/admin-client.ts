"use client"

export async function adminPost(path: string, body: Record<string, unknown>) {
  const res = await fetch("/api/admin/" + path, {
    method: "POST", credentials: "same-origin", cache: "no-store",
    headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
  })
  const result = await res.json()
  if (!res.ok) throw new Error(result.error || "Unable to connect to Studio Manager")
  return result
}
export function signInStep(values: { email: string } | { code: string }) {
  return adminPost("session", { action: "email" in values ? "code" : "verify", ...values })
}
type AdminSession = { user: { id: string; email: string } }
export async function getSession(): Promise<{ data: { session: AdminSession | null } }> {
  try { return { data: { session: await adminPost("session", { action: "session" }) } } }
  catch { return { data: { session: null } } }
}
export async function signOut(all = false) {
  try { await adminPost("session", { action: "logout", all }); return { error: false } }
  catch { return { error: true } }
}
export const dashboardData = (view: string) => adminPost("dashboard", { view })
