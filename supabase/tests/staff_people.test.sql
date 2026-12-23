begin;
-- On a hosted project the CLI signs in with a role of its own, which can't see pgTAP.
set local role postgres;
set local search_path = public, extensions;
create extension if not exists pgtap with schema extensions;
select no_plan();

-- a, b: admins; m: moderator; u, v, w: users. u is friends with v and reported by v and w.
create function pg_temp.id(name text) returns uuid language sql immutable as $$
  select ('00000000-0000-0000-0000-0000000000' || lpad(to_hex(ascii(name)), 2, '0'))::uuid
$$;
insert into auth.users (id, email)
select pg_temp.id(name), name || '@example.com'
from unnest(array['a', 'b', 'm', 'u', 'v', 'w']) name;
update public.user_access set role = 'admin' where user_id in (pg_temp.id('a'), pg_temp.id('b'));
update public.user_access set role = 'moderator' where user_id = pg_temp.id('m');
insert into public.friendships (user_a, user_b)
values (least(pg_temp.id('u'), pg_temp.id('v')), greatest(pg_temp.id('u'), pg_temp.id('v')));
insert into public.reports (reporter_id, reported_id, reason)
values (pg_temp.id('v'), pg_temp.id('u'), 'spam'), (pg_temp.id('w'), pg_temp.id('u'), 'other'),
  (pg_temp.id('u'), pg_temp.id('w'), 'spam');

create function pg_temp.sign_in(name text, aal text default 'aal2') returns void language sql as $$
  select set_config('request.jwt.claims',
    json_build_object('sub', pg_temp.id(name), 'role', 'authenticated', 'aal', aal)::text, true);
$$;
grant execute on function pg_temp.id(text), pg_temp.sign_in(text, text) to authenticated;
set local role authenticated;

-- The summary

select pg_temp.sign_in('u', 'aal1');
select throws_ok($$ select * from public.staff_person_summary(pg_temp.id('v')) $$, 'PT403', 'not_staff',
  'a user gets no summary');
select pg_temp.sign_in('m', 'aal1');
select throws_ok($$ select * from public.staff_person_summary(pg_temp.id('u')) $$, 'PT403',
  'second_factor_required', 'nor staff without a second factor');

select pg_temp.sign_in('m');
select results_eq(
  $$ select reports_about, reports_by, friends, email from public.staff_person_summary(pg_temp.id('u')) $$,
  $$ values (2::bigint, 1::bigint, 1::bigint, null::text) $$,
  'a moderator gets the counts but never the email');
select throws_ok($$ select * from public.staff_person_summary('00000000-0000-0000-0000-000000000000') $$,
  'PT404', 'person_not_found', 'an unknown person is not found');

select pg_temp.sign_in('a');
select results_eq($$ select email from public.staff_person_summary(pg_temp.id('u')) $$,
  array['u@example.com'], 'an admin gets the email');

-- Deleting an account

select pg_temp.sign_in('m');
select throws_ok($$ select public.delete_person(pg_temp.id('u'), 'spam account') $$, 'PT403', 'not_allowed',
  'a moderator cannot delete accounts');
select pg_temp.sign_in('a');
select throws_ok($$ select public.delete_person(pg_temp.id('a'), 'test') $$, 'PT403', 'not_yourself',
  'an admin cannot delete themselves here');
select throws_ok($$ select public.delete_person(pg_temp.id('b'), 'test') $$, 'PT403', 'not_allowed',
  'or another admin');
select throws_ok($$ select public.delete_person(pg_temp.id('u'), '  ') $$, 'PT400', 'reason_required',
  'a reason is required');
select lives_ok($$ select public.delete_person(pg_temp.id('u'), 'spam account') $$, 'an admin deletes a user');

set local role postgres;
select is_empty($$ select 1 from auth.users where id = pg_temp.id('u') $$, 'the account is gone');
select is_empty($$ select 1 from public.friendships $$, 'with its friendships');
select results_eq(
  $$ select action, reason, actor_id, target_id from public.moderation_actions $$,
  $$ values ('delete_account', 'spam account', pg_temp.id('a'), null::uuid) $$,
  'the log keeps the decision without the person');
select results_eq($$ select count(*)::int from public.reports where reporter_id is null $$, array[1],
  'reports the person made stay without them');

select * from finish();
rollback;
