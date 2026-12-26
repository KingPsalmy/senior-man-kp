import { adminUser } from "./admin-auth"
import { requireSameOrigin } from "./guest-session"
import { postgresStore } from "./postgres"
import { RequestError } from "./security"

export const serviceClient = postgresStore

export async function requireAdmin(req: Request) {
  if (!req.headers.get("cookie")) throw new RequestError("Unauthorized", 401)
  requireSameOrigin(req)
  const user = await adminUser(req)
  if (!user) throw new RequestError("Unauthorized", 401)
  return user
}
