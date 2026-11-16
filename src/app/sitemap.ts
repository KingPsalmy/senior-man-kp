import type { MetadataRoute } from "next"
import { getPublicCatalog } from "@/lib/catalog-server"
import { siteUrl } from "@/lib/site-metadata"

export const dynamic = "force-dynamic"

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const beats = await getPublicCatalog()
  return [
    ...["", "/beatstore", "/beatstore/beats", "/beatstore/licensing", "/beatstore/contact", "/beatstore/faq", "/beatstore/terms", "/beatstore/privacy"].map(path => ({ url: `${siteUrl}${path}` })),
    ...beats.map(beat => ({ url: `${siteUrl}/beatstore/${encodeURIComponent(beat.slug)}` })),
  ]
}
