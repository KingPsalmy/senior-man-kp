import "server-only"
import { cache } from "react"
import { serviceClient } from "./admin"
import { PUBLIC_BEAT_FIELDS } from "./catalog"
import type { CatalogBeat } from "@/components/store/BeatCollection"

// Only public fields cross the Server Component boundary. Never select paid files.
export const getPublicCatalog = cache(async (): Promise<CatalogBeat[]> => {
  const { data, error } = await serviceClient().from("beats")
    .select(PUBLIC_BEAT_FIELDS).eq("is_published", true).eq("is_exclusive_sold", false)
    .order("created_at", { ascending: false }).limit(1000)
    .abortSignal(AbortSignal.timeout(10000))
  if (error) throw new Error("The catalog is temporarily unavailable")
  return (data ?? []) as unknown as CatalogBeat[]
})

export const getPublicBeat = cache(async (slug: string): Promise<CatalogBeat | null> => {
  if (slug.length > 200) return null
  const { data, error } = await serviceClient().from("beats")
    .select(PUBLIC_BEAT_FIELDS).eq("is_published", true).eq("is_exclusive_sold", false)
    .eq("slug", slug).abortSignal(AbortSignal.timeout(10000)).maybeSingle()
  if (error) throw new Error("This beat is temporarily unavailable")
  return data as unknown as CatalogBeat | null
})
