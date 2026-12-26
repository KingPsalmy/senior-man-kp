"use client"
import Image from "next/image"
import { usePortraitRotation } from "@/hooks/usePortraitRotation"
import { mediaAssets } from "@/lib/media-assets"
import { useEffect, useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import {
  ArrowDown,
  ArrowRight,
  ArrowUpRight,
  Headphones,
  Search,
  Pause,
  Play,
} from "lucide-react"
import HeroParticles from "@/components/ui/HeroParticles"
import Navbar from "@/components/layout/Navbar"
import {
  BeatCard,
  BeatSkeletons,
  type CatalogBeat,
} from "@/components/store/BeatCollection"
import { fetchCatalog } from "@/lib/catalog-client"
import { useFavoritesStore } from "@/store/favoritesStore"
import { usePlayerStore } from "@/store/playerStore"
const portraits = [
  mediaAssets["hero-pic-left"],
  mediaAssets["hero-pic-left-2"],
  mediaAssets["hero-pic-left-3"],
]
export default function HomePage() {
  const router = useRouter()
  const [search, setSearch] = useState("")
  const [beats, setBeats] = useState<CatalogBeat[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(false)
  const [retry, setRetry] = useState(0)
  const [motionPaused, setMotionPaused] = useState(false)
  const [reducedMotion, setReducedMotion] = useState(true)
  const { portrait, requestedPortraits, selectPortrait, onPortraitLoad, onPortraitError } = usePortraitRotation(portraits.length, !motionPaused && !reducedMotion)
  useEffect(() => {
    const preference = window.matchMedia("(prefers-reduced-motion: reduce)")
    const update = () => setReducedMotion(preference.matches)
    update()
    preference.addEventListener("change", update)
    return () => preference.removeEventListener("change", update)
  }, [])
  const lastPlayed = usePlayerStore((s) => s.lastPlayed)
  useEffect(() => {
    let active = true
    useFavoritesStore
      .getState()
      .load()
      .catch(() => {})
    usePlayerStore.getState().hydrateHistory()
    // Share one fresh catalog between the full shuffle queue and the homepage.
    fetchCatalog()
      .then(({ data, error }) => {
        if (active) {
          if (data) usePlayerStore.getState().startRadio(data)
          setBeats((data ?? []).slice(0, 12))
          setError(!!error)
          setLoading(false)
        }
      })
    return () => {
      active = false
    }
  }, [retry])
  const latest = beats.slice(0, 4)
  const history = lastPlayed
    .map((stored) => beats.find((b) => String(b.id) === String(stored.id)))
    .filter((b): b is CatalogBeat => !!b)
    .slice(0, 4)
  return (
    <main className="kp-home">
      <Navbar />
      <section className="home-hero blended-hero">
        <div className="hero-studio-layer">
          <Image unoptimized width={1518} height={1036} loading="eager"
            src={mediaAssets["hero-pic"]}
            alt="Senior Man KP producing in the studio"
            fetchPriority="high"
          />
          <div className="studio-fade" />
          <div className="studio-floor" />
        </div>
        <div className="hero-portrait-layer">
          {portraits.map((src, i) => requestedPortraits.includes(i) && (
            <Image unoptimized width={1536} height={1024} loading="eager"
              key={src}
              src={src}
              ref={(image) => { if (image?.complete && image.naturalWidth) onPortraitLoad(i) }}
              onLoad={() => onPortraitLoad(i)}
              onError={() => onPortraitError(i)}
              fetchPriority={i === 0 ? "high" : "low"}
              decoding="async"
              alt={i === portrait ? "Portrait of Senior Man KP" : ""}
              className={portrait === i ? "portrait-active" : ""}
              aria-hidden={i !== portrait}
            />
          ))}
          <div className="portrait-fades" />
        </div>
        {!motionPaused && !reducedMotion && <HeroParticles />}
        <div className="hero-editorial">
          <h1>
            <span className="hero-headline-line">YOUR NEXT BIGGEST RECORD</span>
            <em>STARTS HERE</em>
          </h1>
          <div className="hero-buttons">
            <Link prefetch={false} href="/beatstore/beats" className="button primary">
              Discover beats <ArrowUpRight size={20} />
            </Link>
            <Link href="/beatstore/licensing" className="text-link">
              Licensing <ArrowRight size={16} />
            </Link>
          </div>
        </div>
        <div className="blend-caption">
          <span className="eyebrow">SENIOR MAN KP / ORIGINALS</span>
          <div className="portrait-controls">
            {portraits.map((_, i) => (
              <button
                key={i}
                onClick={() => {
                  selectPortrait(i)
                  setMotionPaused(true)
                }}
                aria-label={"Show portrait " + (i + 1)}
                aria-pressed={portrait === i}
              />
            ))}
            {!reducedMotion && (
              <button
                className="motion-toggle"
                onClick={() => setMotionPaused((p) => !p)}
                aria-label={
                  motionPaused ? "Resume hero motion" : "Pause hero motion"
                }
              >
                {motionPaused ? <Play size={12} /> : <Pause size={12} />}
              </button>
            )}
          </div>
        </div>
      </section>
      <div className="discovery-band">
        <div className="container">
          <span className="eyebrow">
            Find your frequency <ArrowDown size={15} />
          </span>
          <form
            onSubmit={(e) => {
              e.preventDefault()
              router.push("/beatstore/beats?search=" + encodeURIComponent(search.trim()))
            }}
            className="discovery-search"
          >
            <Search size={21} />
            <input
              aria-label="Search beats"
              placeholder="Search by title, mood or genre"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            <button type="submit" aria-label="Search the catalog">
              <ArrowRight size={22} />
            </button>
          </form>
          <div className="discovery-genres">
            {["Afrobeat", "Afro Fusion", "Amapiano", "R&B"].map((genre) => (
              <Link
                prefetch={false} href={"/beatstore/beats?genre=" + encodeURIComponent(genre)}
                key={genre}
              >
                {genre}
              </Link>
            ))}
          </div>
        </div>
      </div>
      <section className="section container" id="latest">
        <div className="section-heading">
          <div>
            <h2>The latest works</h2>
          </div>
          <Link prefetch={false} href="/beatstore/beats" className="text-link">
            Full catalog <ArrowUpRight size={18} />
          </Link>
        </div>
        {loading ? (
          <BeatSkeletons />
        ) : error ? (
          <div className="empty-panel">
            <h3>Couldn’t load the beats</h3>
            <button
              className="button"
              onClick={() => {
                setLoading(true)
                setRetry((v) => v + 1)
              }}
            >
              Try again
            </button>
          </div>
        ) : latest.length ? (
          <div className="catalog-grid">
            {latest.map((beat) => (
              <BeatCard beat={beat} queue={latest} key={beat.id} />
            ))}
          </div>
        ) : (
          <div className="empty-panel">
            <Headphones size={32} />
            <h3>No beats available yet</h3>
          </div>
        )}
      </section>
      <section className="bundle-banner container">
        <div className="bundle-mark">
          2<span>+1</span>
        </div>
        <div>
          <h2>Buy 2 beats, get 1 free</h2>
          <p>Choose three beats with the same license and the lowest-priced beat is free</p>
        </div>
        <Link prefetch={false} href="/beatstore/beats" className="button primary">
          Choose beats <ArrowRight size={18} />
        </Link>
      </section>
      {history.length > 0 && (
        <section className="section container">
          <div className="section-heading">
            <div>
              <h2>Recently played</h2>
            </div>
          </div>
          <div className="catalog-grid">
            {history.map((beat) => (
              <BeatCard beat={beat} queue={history} key={beat.id} />
            ))}
          </div>
        </section>
      )}
    </main>
  )
}
