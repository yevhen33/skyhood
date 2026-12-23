begin;
-- On a hosted project the CLI signs in with a role of its own, which can't see pgTAP.
set local role postgres;
set local search_path = public, extensions;
create extension if not exists pgtap with schema extensions;
select no_plan();

-- a: the main user, b: a friend to be, c: an outsider, d: banned, e: no username yet
insert into auth.users (id, email)
select ('00000000-0000-0000-0000-00000000000' || letter)::uuid, letter || '@example.com'
from unnest(array['a', 'b', 'c', 'd', 'e']) letter;
update public.profiles set username = 'sky_' || right(id::text, 1), display_name = upper(right(id::text, 1))
where right(id::text, 1) <> 'e';
update public.user_access set status = 'banned' where user_id = '00000000-0000-0000-0000-00000000000d';

create function pg_temp.id(letter text) returns uuid language sql immutable as
  $$ select ('00000000-0000-0000-0000-00000000000' || letter)::uuid $$;
create function pg_temp.sign_in(letter text) returns void language sql as $$
  select set_config('request.jwt.claims',
    json_build_object('sub', pg_temp.id(letter), 'role', 'authenticated')::text, true);
$$;
grant execute on function pg_temp.id(text), pg_temp.sign_in(text) to authenticated;

-- What users can't read themselves.
create function pg_temp.hits() returns integer language sql security definer set search_path = '' as
  $$ select hits from private.rate_limits where user_id = '00000000-0000-0000-0000-00000000000a' and action = 'search_day' $$;
create function pg_temp.waiting() returns text[] language sql security definer set search_path = '' as
  $$ select array_agg(prefix order by id) from private.counted_searches $$;
grant execute on function pg_temp.hits(), pg_temp.waiting() to authenticated;

-- Asks a stranger; false once the limit is reached.
create function pg_temp.asks() returns boolean language plpgsql as $$
begin
  return public.send_friend_request(gen_random_uuid()) #>> '{}' = 'person_not_found';
exception when sqlstate 'PT429' then
  return false;
end;
$$;
grant execute on function pg_temp.asks() to authenticated;

-- Event triggers can't be called: a hosted project has one of Supabase's that turns on RLS.
select set_eq(
  $$ select p.oid::regprocedure::text from pg_proc p
     where p.pronamespace in ('public'::regnamespace, 'private'::regnamespace)
       and p.prorettype <> 'event_trigger'::regtype
       and has_function_privilege('anon', p.oid, 'execute') $$,
  array['public_news_decisions()', 'private.public_news_decisions()'],
  'guests can call only what the news page needs (#173)'
);
select is_empty(
  $$ select p.oid::regprocedure from pg_proc p
     where p.pronamespace = 'public'::regnamespace and p.prosecdef
       and p.prorettype <> 'event_trigger'::regtype $$,
  'functions of the API run with the rights of the caller'
);

-- A search as the app does it: counted first.
create function pg_temp.search(query text) returns table (username text) language plpgsql as $$
begin
  perform public.count_search(query);
  return query select p.username from public.search_people(query) as p;
end;
$$;
grant execute on function pg_temp.search(text) to authenticated;

set local role authenticated;

select is_empty(
  $$ select p.oid::regprocedure from pg_proc p
     where p.oid in ('public.send_friend_request'::regproc, 'public.report_person'::regproc)
       and (p.proretset or p.prorettype <> 'json'::regtype) $$,
  'requests and reports answer in json, or a failing cast would undo their count');

-- Search
select pg_temp.sign_in('a');
select results_eq('select username from pg_temp.search(''sky'')', $$ values ('sky_b'), ('sky_c') $$,
  'search leaves out yourself, banned people and people without a username');
select results_eq('select username from pg_temp.search('' @SKY_B '')', $$ values ('sky_b') $$,
  'search accepts capitals, spaces and @');
select is_empty('select * from pg_temp.search(''sk'')', 'search needs 3 characters');
select is_empty('select * from pg_temp.search(''%%%'')', 'search has no wildcards');
select is_empty('select * from pg_temp.search(null)', 'search without a query');
select throws_ok('select private.can_see_profile(null, null)', '42501', null, 'helpers cannot be called');
select throws_ok('select * from private.rate_limits', '42501', null, 'limits cannot be read');

-- A search is counted in a call of its own, before it runs: a failing search can't undo that.
select throws_ok('select * from public.search_people(''sky'')', 'PT409', 'search_not_counted', 'no search without a count');
select set_config('test.hits', pg_temp.hits()::text, true);
select public.count_search('sky');
select public.count_search('sky');
select throws_ok('select * from public.search_people(''sky_b'')', 'PT409', 'search_not_counted', 'or for something else');
select isnt_empty('select * from public.search_people('' @SKY '')', 'the counted search, typed another way');
select isnt_empty('select * from public.search_people(''sky'')', 'and the one at the same time');
select is(pg_temp.waiting(), null, 'what was searched for is not kept');
select throws_ok('select * from public.search_people(''sky'')', 'PT409', 'search_not_counted', 'each count is for one search');
select is(pg_temp.hits() - current_setting('test.hits')::int, 2, 'two counts, two searches');
select public.count_search('john smith');
select is_empty('select * from public.search_people(''john smith'')', 'a text that is no username');
select public.count_search('sky_c');
select throws_ok('select * from private.counted_searches', '42501', null, 'searches cannot be read');
select throws_ok('select private.delete_old_searches()', '42501', null, 'or deleted');
set local role postgres;
select private.delete_old_searches();
select is(pg_temp.waiting(), array['sky_c'], 'a search about to run stays');
update private.counted_searches set counted_at = now() - interval '1 minute';
set local role authenticated;
select throws_ok('select * from public.search_people(''sky_c'')', 'PT409', 'search_not_counted', 'a count lasts a minute');
set local role postgres;
select private.delete_old_searches();
select is(pg_temp.waiting(), null, 'one that never ran is deleted');
select isnt_empty($$ select 1 from cron.job where jobname = 'delete-old-searches' $$, 'by a scheduled job');
set local role authenticated;

-- Requests
select throws_ok(
  $$ insert into public.friend_requests (from_user, to_user) values (pg_temp.id('a'), pg_temp.id('b')) $$,
  '42501', null, 'a request cannot be written past the rules');
select throws_ok(
  $$ insert into public.friendships (user_a, user_b) values (pg_temp.id('a'), pg_temp.id('b')) $$,
  '42501', null, 'nobody can make themselves a friend');
select is(public.send_friend_request(pg_temp.id('b')) #>> '{}', 'requested', 'a asks b');
select is(public.send_friend_request(pg_temp.id('b')) #>> '{}', 'requested', 'asking again changes nothing');
select is(public.send_friend_request(pg_temp.id('a')) #>> '{}', 'person_not_found', 'not yourself');
select is(public.send_friend_request(pg_temp.id('d')) #>> '{}', 'person_not_found', 'not a banned person');
select is(public.send_friend_request(gen_random_uuid()) #>> '{}', 'person_not_found', 'not an unknown person');
select is(public.send_friend_request(null) #>> '{}', 'person_not_found', 'not nobody');
select throws_ok($$ select public.accept_friend_request(pg_temp.id('b')) $$, 'PT404', 'request_not_found',
  'a cannot accept their own request');

select pg_temp.sign_in('c');
select is_empty('select * from public.friend_requests', 'an outsider does not see the request');
delete from public.friend_requests;

select pg_temp.sign_in('b');
select results_eq('select relation, username from public.my_people()', $$ values ('request_received', 'sky_a') $$,
  'b sees who asks, and the outsider deleted nothing');
delete from public.friend_requests;
select is_empty('select * from public.my_people()', 'b declines');

select pg_temp.sign_in('a');
select public.send_friend_request(pg_temp.id('b'));
select pg_temp.sign_in('b');
select is(public.send_friend_request(pg_temp.id('a')) #>> '{}', 'friends', 'asking back accepts');
select results_eq('select relation, username from public.my_people()', $$ values ('friend', 'sky_a') $$, 'b has a friend');
select is(public.send_friend_request(pg_temp.id('a')) #>> '{}', 'friends', 'asking a friend changes nothing');
select pg_temp.sign_in('c');
select is_empty('select * from public.friendships', 'an outsider does not see the friendship');
delete from public.friendships;

-- Visibility
select pg_temp.sign_in('b');
select isnt_empty('select * from public.friendships', 'the outsider did not end the friendship');
update public.profiles set visibility = 'friends';
select pg_temp.sign_in('a');
select results_eq('select username from pg_temp.search(''sky_b'')', $$ values ('sky_b') $$, 'friends: found by a friend');
select pg_temp.sign_in('c');
select is_empty('select * from pg_temp.search(''sky_b'')', 'friends: not found by others');
select is(public.send_friend_request(pg_temp.id('b')) #>> '{}', 'person_not_found',
  'friends: others cannot send a request');

select pg_temp.sign_in('b');
insert into public.profile_hidden_from (owner_id, hidden_from_id) values (pg_temp.id('b'), pg_temp.id('a'));
select throws_ok(
  $$ insert into public.profile_hidden_from (owner_id, hidden_from_id) values (pg_temp.id('c'), pg_temp.id('a')) $$,
  '42501', null, 'nobody can hide the profile of someone else');
select pg_temp.sign_in('a');
select is_empty('select * from pg_temp.search(''sky_b'')', 'hidden from one friend');
select is_empty('select * from public.profile_hidden_from', 'the friend is not told');
select results_eq('select relation, username from public.my_people()', $$ values ('friend', 'sky_b') $$,
  'the friend keeps the name in the list');
select pg_temp.sign_in('b');
delete from public.profile_hidden_from;
update public.profiles set visibility = 'nobody';
select pg_temp.sign_in('a');
select is_empty('select * from pg_temp.search(''sky_b'')', 'nobody: not found even by a friend');
select isnt_empty('select * from public.my_people()', 'nobody: the friend keeps the name in the list');

-- Someone hidden can still ask, and gets an answer
select pg_temp.sign_in('b');
select is(public.send_friend_request(pg_temp.id('c')) #>> '{}', 'requested', 'a hidden person asks');
select pg_temp.sign_in('c');
select lives_ok($$ select public.accept_friend_request(pg_temp.id('b')) $$, 'and is accepted');

-- Blocking
select pg_temp.sign_in('b');
update public.profiles set visibility = 'everyone';
select pg_temp.sign_in('a');
select public.send_friend_request(pg_temp.id('c'));
select pg_temp.sign_in('c');
select public.block_person(pg_temp.id('a'));
select public.block_person(pg_temp.id('b'));
select results_eq('select relation, username from public.my_people()',
  $$ values ('blocked', 'sky_a'), ('blocked', 'sky_b') $$, 'blocking ends the friendship and the request');
select is_empty('select * from pg_temp.search(''sky'')', 'the blocker does not find them');
select pg_temp.sign_in('a');
select is_empty('select * from pg_temp.search(''sky_c'')', 'they do not find the blocker');
select is(public.send_friend_request(pg_temp.id('c')) #>> '{}', 'person_not_found',
  'they cannot ask, and get the same answer as for an unknown person');
select is_empty('select * from public.blocks', 'they are not told');
select pg_temp.sign_in('c');
delete from public.blocks where blocked_id = pg_temp.id('a');
select isnt_empty('select * from pg_temp.search(''sky_a'')', 'unblocking');

-- Accounts that cannot act
select pg_temp.sign_in('d');
select throws_ok('select * from pg_temp.search(''sky'')', 'PT403', 'account_not_active', 'a banned user cannot search');
select throws_ok($$ select public.send_friend_request(pg_temp.id('a')) $$, 'PT403', 'account_not_active', 'or ask');
select lives_ok($$ select public.block_person(pg_temp.id('a')) $$, 'but can block');
select pg_temp.sign_in('e');
select is(public.send_friend_request(pg_temp.id('a')) #>> '{}', 'username_required',
  'a request needs a username, so that the other side sees who asks');

-- Limits
-- Refused requests count too.
set local role postgres;
delete from private.rate_limits where user_id = pg_temp.id('b');
set local role authenticated;
select pg_temp.sign_in('b');
select is((select count(*) from generate_series(1, 40) where pg_temp.asks()), 30::bigint,
  'refused requests count towards the limit');
set local role postgres;
update private.rate_limits set hits = 30, window_start = now() where user_id = pg_temp.id('a');
set local role authenticated;
select pg_temp.sign_in('a');
select throws_ok('select * from pg_temp.search(''sky'')', 'PT429', 'too_many_requests', 'search is limited');
select throws_ok('select public.count_search(''sky'')', 'PT429', 'too_many_requests', 'also when counted first');
select throws_ok($$ select public.send_friend_request(pg_temp.id('b')) $$, 'PT429', 'too_many_requests', 'requests are limited');
set local role postgres;
update private.rate_limits set window_start = now() - interval '2 days' where user_id = pg_temp.id('a');
set local role authenticated;
select lives_ok('select * from pg_temp.search(''sky'')', 'the limit ends with its period');
set local role postgres;

-- Deleting
delete from auth.users where id in (pg_temp.id('a'), pg_temp.id('b'), pg_temp.id('c'), pg_temp.id('d'));
select is_empty(
  $$ select 1 from public.friend_requests union all select 1 from public.friendships
     union all select 1 from public.blocks union all select 1 from public.profile_hidden_from
     union all select 1 from private.rate_limits where user_id <> pg_temp.id('e') $$,
  'deleting accounts removes everything about them'
);

select * from finish();
rollback;
