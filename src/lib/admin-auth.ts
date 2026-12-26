import { createHash, randomBytes, randomInt } from "node:crypto"
import { database } from "./postgres"
import { normalizeEmail, RequestError } from "./security"
import { rateLimit } from "./rate-limit"
import { Resend } from "resend"

const production = process.env.NODE_ENV === "production"
const sessionName = production ? "__Host-kp_admin" : "kp_admin"
const challengeName = production ? "__Host-kp_challenge" : "kp_challenge"
const digest = (value: string) => createHash("sha256").update(value).digest("hex")
const nonce = () => randomBytes(32).toString("hex")

function cookie(name: string, value: string, seconds: number) {
  return name + "=" + value + "; Path=/; HttpOnly; SameSite=Lax; Max-Age=" + seconds + (production ? "; Secure" : "")
}
function read(req: Request, name: string) {
  const raw = req.headers.get("cookie")?.split(";").map(p => p.trim()).find(p => p.startsWith(name + "="))?.slice(name.length+1)
  return raw && /^[a-f0-9]{64}$/.test(raw) ? raw : null
}
function success() {
  return Response.json({ success: true }, { headers: { "Cache-Control": "no-store" } })
}
export async function adminUser(req: Request) {
  const token = read(req, sessionName)
  if (!token) return null
  const sql = database()
  const [user] = await sql`select a.id,a.email from public.admin_sessions s join public.admin_users a
    on a.id=s.admin_id where s.digest=${digest(token)} and s.expires_at>now()`
  return user ? { id: String(user.id), email: String(user.email) } : null
}

// Schedule delivery separately so the HTTP response does not reveal administrator membership.
export async function startLogin(req: Request, input: unknown, schedule: (fn: () => Promise<void>) => void) {
  const email = normalizeEmail(input)
  await rateLimit(req, "admin-code", 6, 900)
  const challenge = nonce()
  const res = success()
  res.headers.append("Set-Cookie", cookie(challengeName, challenge, 600))
  schedule(async () => {
    try {
      const sql = database()
      const [admin] = await sql`select id,email from public.admin_users where lower(email)=${email}`
      if (!admin) return
      const [quota] = await sql`select public.consume_request_limit(${digest("mail:" + email)}, 4, 900) as ok`
      if (!quota?.ok) return
      const code = String(randomInt(10000000, 100000000))
      await sql.transaction([
        sql`delete from public.admin_challenges where expires_at<=now() or attempts>=5`,
        sql`delete from public.admin_sessions where expires_at<=now()`,
        sql`insert into public.admin_challenges(id,admin_id,digest)
            values (${digest(challenge)},${admin.id},${digest(challenge+":"+code)})`
      ])
      const mail = await new Resend(process.env.RESEND_API_KEY!).emails.send({
        from: "Senior Man KP - Studio <" + (process.env.RESEND_FROM_EMAIL || "noreply@seniormankp.com") + ">",
        to: admin.email, subject: "Your Studio sign-in code",
        text: "Enter " + code + " on the device where you requested it. Your code expires in 10 minutes. Do not share it. If you didn’t request this, ignore this email.",
      })
      if (mail.error) throw new Error("Mail delivery failed")
    } catch { console.error("Studio sign-in email unavailable") }
  })
  return res
}

export async function finishLogin(req: Request, value: unknown) {
  const challenge = read(req, challengeName)
  const invalid = new RequestError("Check the code or request a new one", 401)
  if (!challenge || typeof value !== "string" || !/^\d{8}$/.test(value)) throw invalid
  await rateLimit(req, "admin-verify", 20, 900)
  const sql = database()
  const token = nonce()
  // The update locks the row. Six marks a consumed code. A concurrent request cannot consume it twice.
  const [created] = await sql`with attempt as (
    update public.admin_challenges set attempts=case when digest=${digest(challenge+":"+value)} then 6 else attempts+1 end
    where id=${digest(challenge)} and attempts<5 and expires_at>now()
    returning admin_id,attempts
  ) insert into public.admin_sessions(digest,admin_id)
      select ${digest(token)},admin_id from attempt where attempts=6 returning admin_id`
  if (!created) throw invalid
  const res = success()
  res.headers.append("Set-Cookie", cookie(sessionName, token, 365*86400))
  res.headers.append("Set-Cookie", cookie(challengeName, "", 0))
  return res
}

export async function endLogin(req: Request, user: { id: string }, all: boolean) {
  const sql = database()
  if (all) await sql.transaction([
    sql`delete from public.studio_devices where user_id=${user.id}`,
    sql`delete from public.admin_sessions where admin_id=${user.id}`,
    sql`delete from public.admin_challenges where admin_id=${user.id}`,
  ])
  else await sql`delete from public.admin_sessions where digest=${digest(read(req, sessionName) || "")}`
  const res = success()
  res.headers.append("Set-Cookie", cookie(sessionName, "", 0))
  return res
}
