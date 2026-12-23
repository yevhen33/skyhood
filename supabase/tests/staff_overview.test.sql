begin;
-- On a hosted project the CLI signs in with a role of its own, which can't see pgTAP.
set local role postgres;
set local search_path = public, extensions;
create extension if not exists pgtap with schema extensions;
select no_plan();

-- a: admin; m: moderator; u, v, w: users. v signed up 10 days ago, w 40 days ago.
create function pg_temp.id(name text) returns uuid language sql immutable as $$
  select ('00000000-0000-0000-0000-0000000000' || lpad(to_hex(ascii(name)), 2, '0'))::uuid
$$;
insert into auth.users (id, email, last_sign_in_at)
select pg_temp.id(name), name || '@example.com', signed_in
from (values ('a', now()), ('m', now() - interval '20 days'), ('u', null::timestamptz),
  ('v', now() - interval '3 days'), ('w', now() - interval '60 days')) as t(name, signed_in);
update public.profiles set created_at = now() - interval '10 days' where id = pg_temp.id('v');
update public.profiles set created_at = now() - interval '40 days' where id = pg_temp.id('w');
update public.user_access set role = 'admin' where user_id = pg_temp.id('a');
update public.user_access set role = 'moderator' where user_id = pg_temp.id('m');
update public.user_access set status = 'banned' where user_id = pg_temp.id('w');
update public.user_access set status = 'suspended', suspended_until = now() - interval '1 day'
where user_id = pg_temp.id('v');
insert into public.reports (reporter_id, reported_id, reason)
values (pg_temp.id('v'), pg_temp.id('u'), 'spam'), (pg_temp.id('w'), pg_temp.id('u'), 'other'),
  (pg_temp.id('u'), pg_temp.id('v'), 'spam');
update public.reports set status = 'in_progress', assigned_to = pg_temp.id('m')
where reported_id = pg_temp.id('v');
insert into public.contact_messages (kind, name, body) values ('idea', 'Oleg', 'A widget');

create function pg_temp.sign_in(name text, aal text default 'aal2') returns void language sql as $$
  select set_config('request.jwt.claims',
    json_build_object('sub', pg_temp.id(name), 'role', 'authenticated', 'aal', aal)::text, true);
$$;
grant execute on function pg_temp.id(text), pg_temp.sign_in(text, text) to authenticated;
set local role authenticated;

select pg_temp.sign_in('u');
select throws_ok($$ select * from public.staff_overview() $$, 'PT403', 'not_staff', 'users get no overview');
select throws_ok($$ select * from public.staff_signups_by_day() $$, 'PT403', 'not_staff', 'or signups');
select pg_temp.sign_in('m', 'aal1');
select throws_ok($$ select * from public.staff_overview() $$, 'PT403', 'second_factor_required',
  'nor staff without a second factor');

select pg_temp.sign_in('m');
select results_eq(
  $$ select accounts, accounts_7_days, accounts_30_days, active_7_days, active_30_days,
       reported_new, reported_in_progress, restricted, new_messages from public.staff_overview() $$,
  $$ values (5::bigint, 3::bigint, 4::bigint, 2::bigint, 3::bigint, 1::bigint, 1::bigint, 1::bigint, null::bigint) $$,
  'a moderator gets the totals, without the messages');
select results_eq($$ select new_messages from public.staff_overview() $$,
  $$ values (null::bigint) $$, 'messages stay hidden from moderators');

select pg_temp.sign_in('a');
select results_eq($$ select new_messages from public.staff_overview() $$, array[1::bigint],
  'an admin also gets the new messages');
select results_eq($$ select count(*)::int, sum(signups)::int from public.staff_signups_by_day() $$,
  $$ values (30, 4) $$, 'signups cover 30 days, the 40-day-old account outside');
select results_eq(
  $$ select signups from public.staff_signups_by_day() where day = (now() at time zone 'utc')::date - 10 $$,
  array[1::bigint], 'each on its day');

set local role postgres;
set local role anon;
select throws_ok($$ select * from public.staff_overview() $$, '42501', null, 'guests cannot call it');

select * from finish();
rollback;
