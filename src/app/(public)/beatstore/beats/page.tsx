import CatalogClient from "./CatalogClient"
import { getPublicCatalog } from "@/lib/catalog-server"
import { pageMetadata } from "@/lib/site-metadata"

export const dynamic = "force-dynamic"
export const metadata = pageMetadata("Discover beats", "Browse and preview original beats by Senior Man KP, filter by genre, mood and tempo, and choose your license", "/beatstore/beats")

export default async function BeatsPage() {
  // Retain the client retry UI if the catalog service is temporarily unavailable.
  const beats = await getPublicCatalog().catch(() => null)
  return <CatalogClient initialBeats={beats} />
}
