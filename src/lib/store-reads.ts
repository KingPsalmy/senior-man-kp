import { postgresStore } from "./postgres"
import { PUBLIC_BEAT_FIELDS } from "./catalog"
import { guestSession } from "./guest-session"
import { errorResponse, isUuid, RequestError } from "./security"

// Shared by the Next routes and the Worker. Writes still use the authenticated
// or same-origin Next handlers with their existing rate limits.
export async function readBeats(req: Request) {
  try {
    const params = new URL(req.url).searchParams
    let query = postgresStore()
      .from("beats")
      .select(PUBLIC_BEAT_FIELDS)
      .eq("is_published", true)
      .eq("is_exclusive_sold", false)
      .order("created_at", { ascending: false })
    for (const key of ["slug", "genre"] as const) {
      const value = params.get(key)
      if (value && value.length > 200) throw new RequestError("Invalid filter")
      if (value) query = query.eq(key, value)
    }
    if (params.has("ids")) {
      const ids = params.get("ids")!.split(",")
      if (ids.length > 50 || !ids.every(isUuid))
        throw new RequestError("Invalid beat IDs")
      query = query.in("id", ids)
    }
    const exclude = params.get("exclude")
    if (exclude) {
      if (!isUuid(exclude)) throw new RequestError("Invalid beat ID")
      query = query.neq("id", exclude)
    }
    const limit = Number(params.get("limit") || 1000)
    if (!Number.isInteger(limit) || limit < 1 || limit > 1000)
      throw new RequestError("Invalid limit")
    const { data, error } = await query.limit(limit)
    if (error) throw error
    return Response.json({ beats: data })
  } catch (error) {
    return errorResponse(error)
  }
}

export async function readGuest(req: Request) {
  try {
    const session = guestSession(req)
    // A newly allocated ID cannot have saved items. Legacy IDs still load from Neon.
    if (session.isNew && session.cookie) return Response.json(
      { cart: [], favorites: [] },
      { headers: { "Set-Cookie": session.cookie, "Cache-Control": "private, no-store" } },
    )
    const db = postgresStore()
    const [cart, favorites] = await Promise.all([
      db
        .from("cart_items")
        .select(`beat_id,license_type,beats(${PUBLIC_BEAT_FIELDS})`)
        .eq("guest_id", session.id)
        .order("created_at", { ascending: false })
        .limit(100),
      db
        .from("favorites")
        .select(`beat_id,beats(${PUBLIC_BEAT_FIELDS})`)
        .eq("guest_id", session.id)
        .order("created_at", { ascending: false })
        .limit(500),
    ])
    if (cart.error || favorites.error) throw new Error("Guest data unavailable")
    return Response.json(
      { cart: cart.data, favorites: favorites.data },
      { headers: session.cookie ? { "Set-Cookie": session.cookie } : {} },
    )
  } catch (error) {
    return errorResponse(error)
  }
}
