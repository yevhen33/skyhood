begin;
-- On a hosted project the CLI signs in with a role of its own, which can't see pgTAP.
set local role postgres;
set local search_path = public, extensions;
create extension if not exists pgtap with schema extensions;
select no_plan();

insert into auth.users (id, email)
select ('00000000-0000-0000-0000-00000000000' || letter)::uuid, letter || '@example.com'
from unnest(array['a', 'b', 'c']) letter;
update public.user_access set status = 'banned' where user_id = '00000000-0000-0000-0000-00000000000c';

create function pg_temp.id(letter text) returns uuid language sql immutable as
  $$ select ('00000000-0000-0000-0000-00000000000' || letter)::uuid $$;
create function pg_temp.sign_in(letter text) returns void language sql as $$
  select set_config('request.jwt.claims',
    json_build_object('sub', pg_temp.id(letter), 'role', 'authenticated')::text, true);
$$;
grant execute on function pg_temp.id(text) to service_role;
grant execute on function pg_temp.id(text), pg_temp.sign_in(text) to authenticated;

set local role authenticated;
select pg_temp.sign_in('a');

select lives_ok($$ select public.report_person(pg_temp.id('b'), 'spam', '  sends links  ') $$, 'a reports b');
select lives_ok($$ select public.report_person(pg_temp.id('b'), 'harassment') $$, 'again, while the first is open');
select is_empty('select id from public.reports', 'users read no reports, only staff do');
select throws_ok(
  $$ insert into public.reports (reporter_id, reported_id, reason) values (pg_temp.id('a'), pg_temp.id('b'), 'spam') $$,
  '42501', null, 'reports cannot be written past the function');
select is(public.report_person(pg_temp.id('a'), 'spam'), 'person_not_found', 'not yourself');
select is(public.report_person(gen_random_uuid(), 'spam'), 'person_not_found', 'not an unknown person');
select is(public.report_person(pg_temp.id('b'), 'boring'), 'invalid_report', 'only known reasons');
select is(public.report_person(pg_temp.id('b'), 'other', repeat('x', 501)), 'invalid_report', 'a short note');

select is(public.report_person(pg_temp.id('b'), null), 'invalid_report', 'a report needs a reason');
set local role postgres;
select results_eq($$ select hits from private.rate_limits where user_id = pg_temp.id('a') and action = 'report_day' $$,
  array[7], 'refused reports count towards the limit');
set local role authenticated;

select pg_temp.sign_in('c');
select lives_ok($$ select public.report_person(pg_temp.id('a'), 'other', '') $$, 'a banned user can still report');

set local role anon;
select throws_ok($$ select public.report_person(pg_temp.id('a'), 'spam') $$, '42501', null, 'guests cannot report');
set local role postgres;

select results_eq(
  'select reporter_id, reported_id, reason, details, status from public.reports order by id',
  $$ values (pg_temp.id('a'), pg_temp.id('b'), 'spam', 'sends links', 'open'),
            (pg_temp.id('c'), pg_temp.id('a'), 'other', null, 'open') $$,
  'one open report per pair, the note trimmed and an empty one left out'
);

update public.reports set status = 'closed', decision = 'no_violation', closed_at = now() where reporter_id = pg_temp.id('a');
set local role authenticated;
select pg_temp.sign_in('a');
select lives_ok($$ select public.report_person(pg_temp.id('b'), 'harassment') $$, 'a new report after the first was closed');
set local role postgres;
update private.rate_limits set hits = 10, window_start = now() where user_id = pg_temp.id('a') and action = 'report_day';
set local role authenticated;
select throws_ok($$ select public.report_person(pg_temp.id('c'), 'spam') $$, 'PT429', 'too_many_requests', 'reports are limited');
set local role postgres;

delete from auth.users where id = pg_temp.id('a');
select results_eq(
  'select reporter_id, reported_id from public.reports order by id',
  $$ values (null::uuid, pg_temp.id('b')), (null::uuid, pg_temp.id('b')) $$,
  'deleting the reporter keeps their reports about others, and removes the ones about them'
);

-- For api/account.ts, which keeps an account with an open report. b has one closed and one open.
select ok(not has_table_privilege('service_role', 'public.reports', 'select'), 'the secret key reads no reports');
set local role service_role;
select ok(public.deletion_waits(pg_temp.id('b')), 'an open report keeps the account');
select ok(not public.deletion_waits(pg_temp.id('c')), 'no report, no waiting');
set local role authenticated;
select throws_ok($$ select public.deletion_waits(pg_temp.id('b')) $$, '42501', null, 'people can''t ask about others');
set local role postgres;
create temp table reopened as select max(id) as id from public.reports where status <> 'closed';
update public.reports set status = 'closed', decision = 'no_violation', closed_at = now() where status <> 'closed';
select ok(not public.deletion_waits(pg_temp.id('b')), 'nobody waits once the reports are closed');
update public.reports set status = 'open', decision = null, closed_at = null where id = (select id from reopened);
select ok(public.deletion_waits(pg_temp.id('b')), 'open again');
update public.user_access set role = 'admin' where user_id = pg_temp.id('b');
select ok(not public.deletion_waits(pg_temp.id('b')), 'an admin doesn''t wait: nobody could close the report');

select * from finish();
rollback;
