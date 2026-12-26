-- Run on an isolated restore only, with no external senders connected.
begin;
set local role kp_store_app;
do $$
declare
  b uuid := gen_random_uuid();
  g text := gen_random_uuid()::text;
  ref text := 'TEST_' || gen_random_uuid()::text;
  quote jsonb;
  token text;
  msg uuid := gen_random_uuid();
  admin_id uuid;
begin
  if has_table_privilege(current_user,'public.admin_users','INSERT')
     or has_table_privilege(current_user,'public.purchases','INSERT')
     or has_column_privilege(current_user,'public.orders','download_tokens','UPDATE') then
    raise exception 'Application role has excess privileges';
  end if;
  if not public.consume_request_limit(ref,1,60) or public.consume_request_limit(ref,1,60) then
    raise exception 'Rate limiting failed';
  end if;
  insert into public.beats(id,title,slug,bpm,key,genre,is_published)
    values(b,'Test',b::text,96,'C','Test',true);
  perform public.increment_play_count(b);
  insert into public.cart_items(guest_id,beat_id,license_type) values(g,b,'basic')
    on conflict(guest_id,beat_id) do update set license_type=excluded.license_type;
  insert into public.favorites(guest_id,beat_id) values(g,b) on conflict(guest_id,beat_id) do nothing;
  quote := jsonb_build_object('reference',ref,'guest_id',g,'email','buyer@example.invalid',
      'subtotal',30000,'discount',0,'total',30000,'freeItems','[]'::jsonb,
      'items',jsonb_build_array(jsonb_build_object('beat_id',b,'license_type','exclusive','price',30000)));
  if (public.fulfill_verified_order(quote)->>'created')::boolean is not true then raise exception 'Fulfillment failed'; end if;
  select download_token into strict token from public.purchases where paystack_reference=ref;
  if token is null or (public.fulfill_verified_order(quote)->>'created')::boolean is not false
     or not exists(select from public.purchases where paystack_reference=ref and download_token=token) then
    raise exception 'Download or replay failed';
  end if;
  if (select count(*) from public.claim_receipt(ref))<>1 then raise exception 'Receipt failed'; end if;
  if not public.record_completed_refund(ref,b) then raise exception 'Refund failed'; end if;
  if exists(select from public.purchases where download_token=token) then raise exception 'Refund retained access'; end if;
  select id into strict admin_id from public.admin_users limit 1;
  insert into public.studio_devices(user_id,endpoint,p256dh,auth_key) values(admin_id,'https://example.invalid/'||msg,'test','test');
  insert into public.studio_messages(id,name,email,message) values(msg,'Test','test@example.invalid','Hello');
  if not exists(select from public.claim_studio_notifications() where alert_id=msg and kind='message') then
    raise exception 'Studio alert failed';
  end if;
  perform public.studio_overview();
end $$;
rollback;
