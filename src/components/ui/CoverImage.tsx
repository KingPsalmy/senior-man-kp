"use client"

import Image from "next/image"
import type { CSSProperties } from "react"

type Props = {
  src: string
  alt: string
  sizes?: string
  style?: CSSProperties
  loading?: "lazy" | "eager"
}

export default function CoverImage({ src, alt, sizes = "(max-width: 600px) 50vw, (max-width: 1100px) 33vw, 320px", style, loading = "lazy" }: Props) {
  // These are cached Worker responses, not static assets in the Images binding.
  return <Image src={src} alt={alt} width={1024} height={1024} unoptimized sizes={sizes} style={style} loading={loading} />
}
