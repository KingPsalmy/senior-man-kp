import { readFileSync } from 'node:fs'

export const tables = ['admin_users','beats','guests','favorites','cart_items','orders',
  'purchases','upgrade_requests','receipt_outbox','request_limits']

// Keep checkout, outbox and notification logic identical to the existing store.
// Translate the Supabase roles and identity link only in the standalone copy.
function migration(name) {
  const source = readFileSync(new URL('../../supabase/migrations/' + name + '.sql', import.meta.url), 'utf8')
  const sql = source.replace(/^begin;\s*$/im, '').replace(/^commit;\s*$/im, '')
    .replaceAll('public, anon, authenticated', 'public')
    .replaceAll('from anon, authenticated', 'from public')
    .replaceAll('to service_role;', 'to kp_store_app;')
    // orders.guest_id is text in the source. The legacy function assumed UUID.
    .replaceAll("(p_quote->>'guest_id')::uuid", "(p_quote->>'guest_id')::uuid::text")
    .replaceAll('auth.users', 'public.admin_users')
    .replace('grant all on public.receipt_outbox to kp_store_app;',
      'grant select, update(sent_at) on public.receipt_outbox to kp_store_app;')
    .replace('grant all on public.studio_devices, public.studio_alerts, public.studio_deliveries to kp_store_app;',
      'grant select, insert, update, delete on public.studio_devices, public.studio_alerts, public.studio_deliveries to kp_store_app;')
  if (/\b(anon|authenticated|service_role)\b|\b(auth|storage)\.|^(begin|commit);/im.test(sql))
    throw Error('Review standalone migration ' + name)
  return sql
}

export function setup() {
  const base = readFileSync(new URL('store.sql', import.meta.url), 'utf8')
  return [base, readFileSync(new URL('sessions.sql', import.meta.url), 'utf8'), migration('202611050001_security'), migration('202611060003_receipt_outbox'),
    migration('202611160004_studio_push'), migration('202611160005_studio_inbox'),
    ...[...tables,'studio_devices','studio_alerts','studio_deliveries','studio_messages','studio_replies']
      .map(table => 'alter table public.' + table + ' enable row level security;\n' +
        'create policy kp_server on public.' + table + ' for all to kp_store_app using (true) with check (true);')
  ].join('\n')
}
