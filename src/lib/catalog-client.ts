import type { CatalogBeat } from "@/components/store/BeatCollection"
export async function fetchCatalog(
  params: Record<string, string> = {},
): Promise<{ data: CatalogBeat[] | null; error: Error | null }> {
  try {
    const query = new URLSearchParams(params).toString()
    const path = "/api/beats" + (query ? "?" + query : "")
    // Retry a transient gateway/network failure once, never replay a write.
    const first = await fetch(path).catch(() => null)
    const response = !first || [502, 503, 504].includes(first.status) ? await fetch(path) : first
    if (!response.ok) throw new Error("Catalog unavailable")
    const { beats } = await response.json()
    return { data: beats, error: null }
  } catch (error) {
    return {
      data: null,
      error: error instanceof Error ? error : new Error("Catalog unavailable"),
    }
  }
}
