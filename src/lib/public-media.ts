import { mediaType } from "./media-key"

export function canOptimizeCover(src: string) {
  return src.startsWith("/api/media/covers/") && !!mediaType(src.slice(11))
}

export const PUBLIC_MEDIA_CACHE_SECONDS = 60 * 60 * 24 * 30

// Keep uploads immutable and offer only bounded variants of validated public artwork.
export const coverWidths = [160, 768, 1200] as const
export function coverVariant(src: string, width: typeof coverWidths[number]) {
  return canOptimizeCover(src) ? src + "?w=" + width : src
}
