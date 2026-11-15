// Public storefront pages live here; / remains the wider site's entrance.
export const storePages = [
  "cart", "checkout", "contact", "download", "faq", "favorites",
  "licensing", "my-downloads", "privacy", "success", "terms",
] as const

export const reservedBeatSlugs = new Set<string>(["beats", ...storePages])

export function isStorePath(path: string) {
  return path === "/beatstore" || path.startsWith("/beatstore/")
}
