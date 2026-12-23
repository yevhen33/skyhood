begin;
-- On a hosted project the CLI signs in with a role of its own, which can't see pgTAP.
set local role postgres;
set local search_path = public, extensions;
create extension if not exists pgtap with schema extensions;
select no_plan();

-- a, b: admins; m, n: moderators; u, v, w: users.
create function pg_temp.id(name text) returns uuid language sql immutable as $$
  select ('00000000-0000-0000-0000-0000000000' || lpad(to_hex(ascii(name)), 2, '0'))::uuid
$$;
insert into auth.users (id, email)
select pg_temp.id(name), name || '@example.com'
from unnest(array['a', 'b', 'm', 'n', 'u', 'v', 'w']) name;

update public.user_access set role = 'admin' where user_id in (pg_temp.id('a'), pg_temp.id('b'));
update public.user_access set role = 'moderator' where user_id in (pg_temp.id('m'), pg_temp.id('n'));
update public.profiles set display_name = 'Rude Name', username = 'rude' where id = pg_temp.id('u');

-- Staff sign in with a second factor unless a test says otherwise.
create function pg_temp.sign_in(name text, aal text default 'aal2') returns void language sql as $$
  select set_config('request.jwt.claims',
    json_build_object('sub', pg_temp.id(name), 'role', 'authenticated', 'aal', aal)::text, true);
$$;
grant execute on function pg_temp.id(text), pg_temp.sign_in(text, text) to authenticated;

-- Reports about u from v and w.
-- A search as the app does it: counted first.
create function pg_temp.search(query text) returns table (username text) language plpgsql as $$
begin
  perform public.count_search(query);
  return query select p.username from public.search_people(query) as p;
end;
$$;
grant execute on function pg_temp.search(text) to authenticated;

set local role authenticated;
select pg_temp.sign_in('v', 'aal1');
select public.report_person(pg_temp.id('u'), 'harassment', 'rude messages');
select pg_temp.sign_in('w', 'aal1');
select public.report_person(pg_temp.id('u'), 'impersonation');

-- Who can read

select pg_temp.sign_in('u', 'aal1');
select is_empty('select id from public.reports', 'a user reads no reports, not even about themselves');
select is_empty('select * from public.moderation_actions', 'a user reads no log');
select results_eq('select count(*)::int from public.user_access', array[1], 'a user reads only their own access');
select throws_ok($$ select public.ban_person(pg_temp.id('v'), 'spam') $$, 'PT403', 'not_staff', 'a user cannot moderate');
select throws_ok($$ select public.take_reports(pg_temp.id('u')) $$, 'PT403', 'not_staff', 'a user cannot take reports');

select pg_temp.sign_in('m', 'aal1');
select is_empty('select id from public.reports', 'without a second factor a moderator reads nothing');
select throws_ok($$ select public.take_reports(pg_temp.id('u')) $$, 'PT403', 'second_factor_required',
  'and can do nothing');

select pg_temp.sign_in('m');
select results_eq('select count(*)::int from public.reports', array[2], 'a moderator reads reports');
select results_eq('select count(*)::int from public.user_access', array[7], 'and everyone''s access');
select results_eq('select count(*)::int from public.profiles', array[7], 'and every profile');

-- Nothing is written past the functions

select throws_ok($$ update public.user_access set status = 'banned' where user_id = pg_temp.id('u') $$,
  '42501', null, 'staff cannot change access directly');
select throws_ok($$ update public.reports set status = 'closed' $$, '42501', null, 'or reports');
select throws_ok($$ insert into public.moderation_actions (action) values ('ban') $$, '42501', null,
  'or write the log');

-- The report workflow

select results_eq($$ select public.take_reports(pg_temp.id('u')) $$, array[2], 'm takes both reports about u');
select pg_temp.sign_in('n');
select throws_ok($$ select public.take_reports(pg_temp.id('u')) $$, 'PT409', 'taken_by_someone_else',
  'n cannot take them');
select throws_ok($$ select public.close_reports(pg_temp.id('u'), 'no_violation', 'fine') $$, 'PT409',
  'taken_by_someone_else', 'or close them');

select pg_temp.sign_in('m');
select throws_ok($$ select public.close_reports(pg_temp.id('u'), 'suspend', '  ', 7) $$, 'PT400',
  'reason_required', 'a decision needs a reason');
select throws_ok($$ select public.close_reports(pg_temp.id('u'), 'suspend', 'insults', 3) $$, 'PT400',
  'invalid_days', 'suspensions are for 1, 7 or 30 days');
select throws_ok($$ select public.close_reports(pg_temp.id('u'), 'warn', 'insults') $$, 'PT400',
  'invalid_decision', 'only known decisions');
select results_eq($$ select public.close_reports(pg_temp.id('u'), 'suspend', ' insults ', 7) $$, array[2],
  'm suspends u for a week');
select results_eq(
  $$ select status, suspended_until between now() + interval '6 days 23 hours' and now() + interval '7 days 1 hour'
     from public.user_access where user_id = pg_temp.id('u') $$,
  $$ values ('suspended', true) $$, 'u is suspended for 7 days');
select results_eq(
  $$ select distinct status, decision, decision_reason, closed_by from public.reports where reported_id = pg_temp.id('u') $$,
  $$ values ('closed', 'suspend', 'insults', pg_temp.id('m')) $$, 'both reports are closed with the decision');
select throws_ok($$ select public.close_reports(pg_temp.id('u'), 'ban', 'again') $$, 'PT404', 'no_open_reports',
  'closed reports are not decided again');

-- A new report after the first was closed.
select pg_temp.sign_in('v', 'aal1');
select lives_ok($$ select public.report_person(pg_temp.id('u'), 'spam') $$, 'v can report u again');

-- Ranks

select pg_temp.sign_in('m');
select throws_ok($$ select public.ban_person(pg_temp.id('a'), 'x') $$, 'PT403', 'not_allowed',
  'a moderator cannot act against an admin');
select throws_ok($$ select public.suspend_person(pg_temp.id('n'), 1, 'x') $$, 'PT403', 'not_allowed',
  'or another moderator');
select throws_ok($$ select public.hide_name(pg_temp.id('m'), 'x') $$, 'PT403', 'not_yourself', 'or themselves');
select throws_ok($$ select public.set_role(pg_temp.id('u'), 'moderator', 'x') $$, 'PT403', 'not_allowed',
  'roles are for admins');
select throws_ok($$ select public.ban_person(gen_random_uuid(), 'x') $$, 'PT404', 'person_not_found',
  'not an unknown person');

select lives_ok($$ select public.hide_name(pg_temp.id('u'), 'offensive name') $$, 'm hides u''s name');
select results_eq($$ select display_name, username from public.profiles where id = pg_temp.id('u') $$,
  $$ values (null::text, 'rude') $$, 'the name is gone, the username stays');
select lives_ok($$ select public.lift_restriction(pg_temp.id('u'), 'appeal accepted') $$, 'm lifts the suspension');
select throws_ok($$ select public.lift_restriction(pg_temp.id('u'), 'again') $$, 'PT409', 'nothing_to_lift',
  'there is nothing left to lift');
select lives_ok($$ select public.ban_person(pg_temp.id('u'), 'spam bot') $$, 'm bans u');

select pg_temp.sign_in('u', 'aal1');
select throws_ok($$ select pg_temp.search('rud') $$, 'PT403', 'account_not_active',
  'a ban works at once, also for an open session');

select pg_temp.sign_in('a');
select lives_ok($$ select public.suspend_person(pg_temp.id('m'), 1, 'test') $$, 'an admin acts against a moderator');
select lives_ok($$ select public.lift_restriction(pg_temp.id('m'), 'test over') $$, 'and lifts it');
select lives_ok($$ select public.set_role(pg_temp.id('v'), 'moderator', 'helps a lot') $$, 'an admin appoints a moderator');
select throws_ok($$ select public.set_role(pg_temp.id('v'), 'moderator', 'again') $$, 'PT409', 'role_unchanged',
  'a role that is already there');
select throws_ok($$ select public.set_role(pg_temp.id('v'), 'owner', 'x') $$, 'PT400', 'invalid_role', 'only known roles');
select throws_ok($$ select public.set_role(pg_temp.id('a'), 'user', 'x') $$, 'PT403', 'not_yourself',
  'an admin cannot change their own role');
select throws_ok($$ select public.ban_person(pg_temp.id('b'), 'x') $$, 'PT403', 'not_allowed',
  'or ban another admin without taking the role first');
select lives_ok($$ select public.set_role(pg_temp.id('b'), 'user', 'left the team') $$, 'a takes b''s admin role');

-- The last admin

set local role postgres;
select throws_ok($$ update public.user_access set role = 'user' where user_id = pg_temp.id('a') $$, 'PT409',
  'last_admin', 'the last admin keeps the role, even in the database');
select throws_ok($$ delete from auth.users where id = pg_temp.id('a') $$, 'PT409', 'last_admin',
  'and their account cannot be deleted');

-- The log

select results_eq(
  $$ select action, actor_id, target_id, reason, details from public.moderation_actions order by id $$,
  $$ values
    ('take_reports', pg_temp.id('m'), pg_temp.id('u'), null::text, '{"count": 2}'::jsonb),
    ('close_reports', pg_temp.id('m'), pg_temp.id('u'), 'insults', '{"decision": "suspend", "days": 7, "count": 2}'),
    ('hide_name', pg_temp.id('m'), pg_temp.id('u'), 'offensive name', '{}'),
    ('lift', pg_temp.id('m'), pg_temp.id('u'), 'appeal accepted',
      jsonb_build_object('was', 'suspended', 'until', (select details -> 'until' from public.moderation_actions where action = 'lift' and target_id = pg_temp.id('u')))),
    ('ban', pg_temp.id('m'), pg_temp.id('u'), 'spam bot', '{}'),
    ('suspend', pg_temp.id('a'), pg_temp.id('m'), 'test', '{"days": 1}'),
    ('lift', pg_temp.id('a'), pg_temp.id('m'), 'test over',
      jsonb_build_object('was', 'suspended', 'until', (select details -> 'until' from public.moderation_actions where action = 'lift' and target_id = pg_temp.id('m')))),
    ('set_role', pg_temp.id('a'), pg_temp.id('v'), 'helps a lot', '{"from": "user", "to": "moderator"}'),
    ('set_role', pg_temp.id('a'), pg_temp.id('b'), 'left the team', '{"from": "admin", "to": "user"}')
  $$,
  'every action has one entry, and failed ones none'
);

set local role authenticated;
select pg_temp.sign_in('a');
select results_eq('select count(*)::int from public.moderation_actions', array[9], 'staff read the log');
select throws_ok($$ delete from public.moderation_actions $$, '42501', null, 'but cannot delete it');
select throws_ok($$ update public.moderation_actions set reason = 'nothing happened' $$, '42501', null,
  'or change it');
set local role postgres;
select throws_ok($$ update public.moderation_actions set reason = 'nothing happened' $$, 'PT403', 'log_is_read_only',
  'not even the database owner rewrites it');
select throws_ok($$ delete from public.moderation_actions $$, 'PT403', 'log_is_read_only', 'or deletes it');

delete from auth.users where id = pg_temp.id('u');
select results_eq(
  $$ select count(*)::int from public.moderation_actions where target_id is null $$, array[5],
  'deleting an account keeps the decisions about it, without the person'
);

-- From the code review (#178)

set local role postgres;
update public.profiles set username = 'bee' where id = pg_temp.id('b');
set local role authenticated;
select pg_temp.sign_in('w', 'aal1');
select public.report_person(pg_temp.id('m'), 'spam');
select public.report_person(pg_temp.id('a'), 'spam');

select pg_temp.sign_in('m');
select throws_ok($$ select public.take_reports(pg_temp.id('m')) $$, 'PT403', 'not_yourself',
  'a moderator cannot take reports about themselves');
select throws_ok($$ select public.close_reports(pg_temp.id('m'), 'no_violation', 'all fine') $$, 'PT403',
  'not_yourself', 'or close them as no violation');
select throws_ok($$ select public.close_reports(pg_temp.id('a'), 'no_violation', 'all fine') $$, 'PT403',
  'not_allowed', 'or close reports about an admin');
select pg_temp.sign_in('v');
select throws_ok($$ select public.take_reports(pg_temp.id('m')) $$, 'PT403', 'not_allowed',
  'or about another moderator');
select pg_temp.sign_in('a');
select results_eq($$ select public.take_reports(pg_temp.id('m')) $$, array[1], 'an admin takes them');

set local role postgres;
update public.user_access set status = 'suspended', suspended_until = now() - interval '1 day'
where user_id = pg_temp.id('v');
set local role authenticated;
select pg_temp.sign_in('v');
select ok((select count(*) from public.user_access) > 1, 'a moderator whose suspension ran out reads again');

set local role postgres;
insert into public.friend_requests (from_user, to_user) values (pg_temp.id('w'), pg_temp.id('b'));
update public.user_access set status = 'banned' where user_id = pg_temp.id('w');
set local role authenticated;
select pg_temp.sign_in('b', 'aal1');
select throws_ok($$ select public.accept_friend_request(pg_temp.id('w')) $$, 'PT404', 'request_not_found',
  'a request from a banned person cannot be accepted');
select is(public.send_friend_request(pg_temp.id('w')) #>> '{}', 'person_not_found',
  'and asking them back does not make friends');
set local role postgres;
select results_eq($$ select count(*)::int from public.friendships $$, array[0], 'no friendship was made');

-- Fixes before accounts open (#220). Now a: admin; m, v: moderators; b: user; w: banned.

insert into auth.users (id, email)
select pg_temp.id(name), name || '@example.com' from unnest(array['c', 'x', 'y']) name;
update public.user_access set role = 'admin' where user_id = pg_temp.id('c');

set local role authenticated;
select pg_temp.sign_in('m');
select throws_ok($$ select public.suspend_person(pg_temp.id('w'), 1, 'spam') $$, 'PT409', 'already_banned',
  'a suspension does not take the place of a ban');
select results_eq($$ select status from public.user_access where user_id = pg_temp.id('w') $$, array['banned'],
  'the ban stays');

-- A second suspension never lets anyone back earlier.
select public.suspend_person(pg_temp.id('x'), 7, 'spam');
select public.suspend_person(pg_temp.id('x'), 1, 'spam again');
select results_eq($$ select suspended_until = now() + interval '7 days' from public.user_access where user_id = pg_temp.id('x') $$,
  array[true], 'a shorter suspension leaves the longer one in place');
select public.suspend_person(pg_temp.id('x'), 30, 'more spam');
select results_eq($$ select suspended_until = now() + interval '30 days' from public.user_access where user_id = pg_temp.id('x') $$,
  array[true], 'a longer one extends it');
select public.lift_restriction(pg_temp.id('x'), 'appeal accepted');
select public.suspend_person(pg_temp.id('x'), 1, 'spam');
select results_eq($$ select suspended_until = now() + interval '1 day' from public.user_access where user_id = pg_temp.id('x') $$,
  array[true], 'after a lift it counts from now');
select results_eq(
  $$ select details from public.moderation_actions where action = 'suspend' and target_id = pg_temp.id('x') order by id $$,
  $$ values ('{"days": 7}'::jsonb), ('{"days": 1, "longer_stays": true}'), ('{"days": 30}'), ('{"days": 1}') $$,
  'the log says when the longer suspension stayed');
select public.lift_restriction(pg_temp.id('x'), 'test over');

select throws_ok('select reporter_id from public.reports', '42501', null, 'staff do not learn who reported');
select is_empty($$ select id from public.reports where reported_id = pg_temp.id('m') $$,
  'or that they were reported themselves');
select is_empty(
  $$ select id from public.moderation_actions where target_id = pg_temp.id('m') and action = 'take_reports' $$,
  'not from the log either');
select results_eq($$ select reported_new + reported_in_progress from public.staff_overview() $$, array[1::bigint],
  'or from the overview: only the report about a is counted');
select results_eq($$ select reports_about from public.staff_person_summary(pg_temp.id('m')) $$, array[null::bigint],
  'or from their own card');
select results_eq($$ select reports_by from public.staff_person_summary(pg_temp.id('w')) $$, array[1::bigint],
  'and the card of the reporter leaves that report out');
select pg_temp.sign_in('a');
select isnt_empty($$ select id from public.reports where reported_id = pg_temp.id('m') $$, 'others see those reports');

select pg_temp.sign_in('y', 'aal1');
select public.report_person(pg_temp.id('x'), 'spam');
select pg_temp.sign_in('m');
select public.take_reports(pg_temp.id('x'));
select pg_temp.sign_in('v');
select throws_ok($$ select public.take_reports(pg_temp.id('x'), true) $$, 'PT409', 'taken_by_someone_else',
  'a moderator does not take reports over from an active one');
select pg_temp.sign_in('a');
select throws_ok($$ select public.close_reports(pg_temp.id('x'), 'no_violation', 'fine') $$, 'PT409',
  'taken_by_someone_else', 'an admin takes them over before deciding');
select throws_ok($$ select public.take_reports(pg_temp.id('x')) $$, 'PT409', 'taken_by_someone_else',
  'but not without asking for it');
select results_eq($$ select public.take_reports(pg_temp.id('x'), true) $$, array[1], 'an admin takes them over');
select throws_ok($$ select public.take_reports(pg_temp.id('x'), true) $$, 'PT404', 'no_open_reports', 'once');
select pg_temp.sign_in('m');
select throws_ok($$ select public.close_reports(pg_temp.id('x'), 'no_violation', 'fine') $$, 'PT409',
  'taken_by_someone_else', 'm has lost them');

set local role postgres;
update public.reports set assigned_to = pg_temp.id('m') where reported_id = pg_temp.id('x');
update public.user_access set role = 'user' where user_id = pg_temp.id('m');
set local role authenticated;
select pg_temp.sign_in('v');
select results_eq($$ select public.take_reports(pg_temp.id('x')) $$, array[1],
  'anyone takes reports left by someone who is no longer staff');
set local role postgres;
update public.reports set assigned_to = null where reported_id = pg_temp.id('x');
set local role authenticated;
select results_eq($$ select public.take_reports(pg_temp.id('x')) $$, array[1], 'or by a deleted account');
set local role postgres;
update public.user_access set status = 'banned', suspended_until = null where user_id = pg_temp.id('v');
set local role authenticated;
select pg_temp.sign_in('a');
select results_eq($$ select public.close_reports(pg_temp.id('x'), 'no_violation', 'fine') $$, array[1],
  'and reports of a restricted moderator are decided at once');

set local role postgres;
update public.user_access set status = 'banned' where user_id = pg_temp.id('c');
select throws_ok($$ update public.user_access set role = 'user' where user_id = pg_temp.id('a') $$, 'PT409',
  'last_admin', 'a banned admin does not count as the other admin');
select throws_ok($$ update public.user_access set status = 'banned' where user_id = pg_temp.id('a') $$, 'PT409',
  'last_admin', 'and the last one cannot be banned');
select lives_ok($$ update public.user_access set status = 'active' where user_id = pg_temp.id('c') $$,
  'lifting a ban is no problem');
select lives_ok($$ update public.user_access set status = 'banned' where user_id = pg_temp.id('a') $$,
  'with another active admin it works');

select * from finish();
rollback;
