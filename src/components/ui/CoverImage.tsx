"use client"

import Image from "next/image"
import { useState, type CSSProperties } from "react"
import { coverVariant, type coverWidths } from "@/lib/public-media"

type Props = {
  src: string
  alt: string
  sizes?: string
  width?: typeof coverWidths[number]
  style?: CSSProperties
  loading?: "lazy" | "eager"
}

export default function CoverImage({ src, alt, width = 768, sizes = "(max-width: 600px) 50vw, (max-width: 1100px) 33vw, 320px", style, loading = "lazy" }: Props) {
  const [failed, setFailed] = useState("")
  const variant = coverVariant(src, width)
  // A transformation failure must never leave the artwork blank.
  const displayed = variant === failed ? src : variant
  return <Image src={displayed} alt={alt} width={width} height={width} unoptimized sizes={sizes}
    style={style} loading={loading} onError={displayed !== src ? () => setFailed(variant) : undefined} />
}
