import { notFound } from "next/navigation"
import BeatDetailClient from "./BeatDetailClient"
import { getPublicBeat, getPublicCatalog } from "@/lib/catalog-server"
import { pageMetadata } from "@/lib/site-metadata"

export const dynamic = "force-dynamic"
type Props = { params: Promise<{ slug: string }> }

export async function generateMetadata({ params }: Props) {
  const beat = await getPublicBeat((await params).slug)
  if (!beat) return { title: "Beat unavailable | Senior Man KP", robots: { index: false, follow: false } }
  return pageMetadata(beat.title + " — " + beat.genre + " beat", "Preview " + beat.title + ", a " + beat.bpm + " BPM " + beat.genre + " beat by Senior Man KP, and choose Basic, Premium, Unlimited or Exclusive licensing", "/beatstore/" + encodeURIComponent(beat.slug), beat.cover_url || undefined)
}

export default async function BeatPage({ params }: Props) {
  const beat = await getPublicBeat((await params).slug)
  if (!beat) notFound()
  const catalog = await getPublicCatalog().catch(() => [])
  const related = catalog.filter(item => item.id !== beat.id && item.genre === beat.genre).slice(0, 4)
  return <BeatDetailClient key={beat.id} beat={beat} related={related} />
}
