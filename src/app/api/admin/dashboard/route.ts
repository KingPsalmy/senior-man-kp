import { requireAdmin, serviceClient } from "@/lib/admin"
import { readJson, errorResponse, RequestError } from "@/lib/security"

export async function POST(req: Request) {
  try {
    await requireAdmin(req)
    const { view } = await readJson(req)
    const db = serviceClient()
    const query = () => {
      switch (view) {
        case "overview": return db.from("orders").select("id,email,total,status,items,created_at,paystack_reference").eq("status","paid").order("created_at",{ascending:false})
        case "published": return db.from("beats").select("id",{count:"exact",head:true}).eq("is_published",true)
        case "beats": return db.from("beats").select("*").order("created_at",{ascending:false})
        case "purchases": return db.from("orders").select("*").order("created_at",{ascending:false})
        case "sold": return db.from("purchases").select("*,beats(title)").eq("payment_status","success").order("created_at",{ascending:false})
        case "customers": return db.from("orders").select("email,total,items,created_at").eq("status","paid").order("created_at",{ascending:false})
        default: throw new RequestError("Unknown view")
      }
    }
    const { data, count, error } = await query()
    if (error) throw new RequestError("Dashboard data unavailable", 503)
    return Response.json({ data, count }, { headers: { "Cache-Control": "no-store" } })
  } catch (error) { return errorResponse(error) }
}
