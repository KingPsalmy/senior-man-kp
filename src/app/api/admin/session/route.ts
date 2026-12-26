import { after } from "next/server"
import { startLogin, finishLogin, adminUser, endLogin } from "@/lib/admin-auth"
import { requireSameOrigin } from "@/lib/guest-session"
import { errorResponse, readJson, RequestError } from "@/lib/security"

export async function POST(req: Request) {
  try {
    requireSameOrigin(req)
    const input = await readJson(req)
    if (input.action === "code") return await startLogin(req, input.email, after)
    if (input.action === "verify") return await finishLogin(req, input.code)
    const user = await adminUser(req)
    if (!user) throw new RequestError("Sign in to Studio Manager", 401)
    if (input.action === "logout") return await endLogin(req, user, input.all === true)
    if (input.action === "session") return Response.json({ user }, { headers: { "Cache-Control": "no-store" } })
    throw new RequestError("Unknown action")
  } catch (error) { return errorResponse(error) }
}
