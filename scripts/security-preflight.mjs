// Use the same restricted connection as the Worker. Do not print connection
// strings, user records or provider messages (which may contain credentials).
import nextEnv from "@next/env"
import { neon } from "@neondatabase/serverless"
import { tables } from "./postgres/bootstrap.mjs"

nextEnv.loadEnvConfig(process.cwd(), true)
const url = process.env.KP_DATABASE_URL
if (!url) throw Error("Set KP_DATABASE_URL to the restricted store connection")

const expected = [...tables, "admin_sessions", "admin_challenges", "studio_alerts",
  "studio_devices", "studio_deliveries", "studio_messages", "studio_replies"]
const functions = ["consume_request_limit", "increment_play_count", "fulfill_verified_order",
  "claim_receipt", "record_completed_refund", "studio_overview", "studio_customers", "claim_studio_notifications"]

try {
  const sql = neon(url)
  const [checks] = await sql`
    select
      (select not (rolsuper or rolcreaterole or rolcreatedb or rolbypassrls)
        from pg_roles where rolname = current_user)
        and pg_has_role(current_user, 'kp_store_app', 'usage')
        and not has_schema_privilege(current_user, 'public', 'CREATE') as restricted_login,
      (select count(*) from pg_class where relnamespace='public'::regnamespace
        and relname=any(${expected}::text[]) and relkind='r' and relrowsecurity
        and relowner <> current_user::regrole) = ${expected.length} as protected_tables,
      (select count(distinct proname) from pg_proc where pronamespace='public'::regnamespace
        and proname=any(${functions}::text[]) and has_function_privilege(current_user,oid,'execute'))
        = ${functions.length} as store_functions,
      not has_any_column_privilege(current_user,'public.admin_users','INSERT,UPDATE')
        and not has_table_privilege(current_user,'public.admin_users','DELETE')
        and has_table_privilege(current_user,'public.admin_users','SELECT') as admin_read_only,
      not has_any_column_privilege(current_user,'public.purchases','INSERT,UPDATE')
        and not has_table_privilege(current_user,'public.purchases','DELETE')
        and not has_column_privilege(current_user,'public.orders','download_tokens','UPDATE')
        and not has_column_privilege(current_user,'public.orders','status','UPDATE') as guarded_fulfillment
  `
  for (const [key, value] of Object.entries(checks)) {
    console.log(key, value === true ? "PASS" : "FAIL")
    if (value !== true) process.exitCode = 1
  }
} catch (error) {
  const code = /^[A-Z0-9]{5}$/.test(error?.code) ? error.code : "connection or query error"
  console.error("Could not complete read-only database checks", code)
  process.exitCode = 1
}
