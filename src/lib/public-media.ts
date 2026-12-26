import { mediaType } from "./media-key"

export function canOptimizeCover(src: string) {
  return src.startsWith("/api/media/covers/") && !!mediaType(src.slice(11))
}

export const PUBLIC_MEDIA_CACHE_SECONDS = 60 * 60 * 24 * 30
