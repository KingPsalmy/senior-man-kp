// Never include paid file locations in public storefront queries.
export const PUBLIC_BEAT_FIELDS = "id,title,slug,bpm,key,genre,mood,tags,description,cover_url,preview_url,basic_price,premium_price,unlimited_price,exclusive_price,is_published,is_exclusive_sold,is_featured,duration,created_at,status,play_count"

// Neon returns Date objects in server components and JSON returns strings.
// Compare the same instant in both cases, even with timezone offsets.
export function beatTime(value: Date | string | null | undefined) {
  const timestamp = value instanceof Date ? value.getTime() : Date.parse(value ?? "")
  return Number.isFinite(timestamp) ? timestamp : 0
}
