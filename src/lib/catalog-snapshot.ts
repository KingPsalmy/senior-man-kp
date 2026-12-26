import { createHash } from "node:crypto"
import { PUBLIC_BEAT_FIELDS } from "./catalog"
import { postgresStore } from "./postgres"

// Keep the SSR and Worker reads identical, including availability, prices,
// ordering and play counts. A changing row must invalidate the rendered page.
export async function publishedBeats() {
  const { data, error } = await postgresStore().from("beats")
    .select(PUBLIC_BEAT_FIELDS).eq("is_published", true).eq("is_exclusive_sold", false)
    .order("created_at", { ascending: false }).limit(1000)
    .abortSignal(AbortSignal.timeout(10000))
  if (error) throw new Error("The catalog is temporarily unavailable")
  return data ?? []
}

export function catalogVersion(beats: unknown[]) {
  return createHash("sha256").update(JSON.stringify(beats)).digest("hex")
}
