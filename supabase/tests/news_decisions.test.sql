begin;
-- On a hosted project the CLI signs in with a role of its own, which can't see pgTAP.
set local role postgres;
set local search_path = public, extensions;
create extension if not exists pgtap with schema extensions;
select no_plan();

-- a: admin; m, n: moderators; u: user.
create function pg_temp.id(name text) returns uuid language sql immutable as $$
  select ('00000000-0000-0000-0000-0000000000' || lpad(to_hex(ascii(name)), 2, '0'))::uuid
$$;
insert into auth.users (id, email)
select pg_temp.id(name), name || '@example.com' from unnest(array['a', 'm', 'n', 'u']) name;
update public.user_access set role = 'admin' where user_id = pg_temp.id('a');
update public.user_access set role = 'moderator' where user_id in (pg_temp.id('m'), pg_temp.id('n'));

create function pg_temp.sign_in(name text, aal text default 'aal2') returns void language sql as $$
  select set_config('request.jwt.claims',
    json_build_object('sub', pg_temp.id(name), 'role', 'authenticated', 'aal', aal)::text, true);
$$;
grant execute on function pg_temp.id(text), pg_temp.sign_in(text, text) to authenticated;

-- Who may decide

set local role authenticated;
select pg_temp.sign_in('u');
select throws_ok($$ select public.hide_news_event('us7000abcd', 'M7.1 Kuril Islands', 'duplicate') $$,
  'PT403', 'not_staff', 'a user cannot hide news');
select pg_temp.sign_in('m', 'aal1');
select throws_ok($$ select public.hide_news_event('us7000abcd', 'M7.1 Kuril Islands', 'duplicate') $$,
  'PT403', 'second_factor_required', 'nor staff without a second factor');

select pg_temp.sign_in('m');
select throws_ok($$ select public.hide_news_event('us7000abcd', 'M7.1', ' ') $$, 'PT400', 'reason_required',
  'a reason is required');
select throws_ok($$ select public.hide_news_event('bad id; drop', 'M7.1', 'duplicate') $$, 'PT400',
  'invalid_event', 'an event id is checked');
select throws_ok($$ select public.hide_news_event('us7000abcd', '  ', 'duplicate') $$, 'PT400',
  'invalid_event', 'and its title');
select lives_ok($$ select public.hide_news_event('us7000abcd', ' M7.1 Kuril Islands ', 'duplicate') $$,
  'a moderator hides an event');
select lives_ok($$ select public.pin_news_event('EONET_1', 'Hurricane Lily', 'landfall today') $$,
  'and pins another');
select results_eq(
  $$ select event_id, decision, title, decided_by from public.news_decisions order by event_id $$,
  $$ values ('EONET_1', 'pinned', 'Hurricane Lily', pg_temp.id('m')),
            ('us7000abcd', 'hidden', 'M7.1 Kuril Islands', pg_temp.id('m')) $$,
  'staff read the decisions with who made them');
select pg_temp.sign_in('n');
select lives_ok($$ select public.pin_news_event('us7000abcd', 'M7.1 Kuril Islands', 'it matters after all') $$,
  'a decision can be changed');
select results_eq($$ select decision, decided_by from public.news_decisions where event_id = 'us7000abcd' $$,
  $$ values ('pinned', pg_temp.id('n')) $$, 'by whoever changed it last');
select lives_ok($$ select public.pin_news_event('GDACS_FL_1', 'Flood', 'big') $$, 'a third pin');
select throws_ok($$ select public.pin_news_event('GDACS_WF_2', 'Fire', 'big') $$, 'PT409', 'too_many_pinned',
  'but not a fourth');
select lives_ok($$ select public.pin_news_event('GDACS_FL_1', 'Flood', 'still big') $$,
  'pinning a pinned one again is not a new pin');

select throws_ok($$ select public.clear_news_decision('nothing', 'oops') $$, 'PT404', 'no_decision',
  'clearing needs a decision');
select lives_ok($$ select public.clear_news_decision('EONET_1', 'over') $$, 'a decision is cleared');

select throws_ok($$ insert into public.news_decisions (event_id, decision, title, reason) values ('x', 'hidden', 'x', 'x') $$,
  '42501', null, 'nobody writes the table directly');
select throws_ok($$ delete from public.news_decisions $$, '42501', null, 'or deletes from it');

-- The log

select results_eq(
  $$ select action, actor_id, target_id, reason, details->>'event_id' from public.moderation_actions order by id $$,
  $$ values ('hide_news', pg_temp.id('m'), null::uuid, 'duplicate', 'us7000abcd'),
            ('pin_news', pg_temp.id('m'), null::uuid, 'landfall today', 'EONET_1'),
            ('pin_news', pg_temp.id('n'), null::uuid, 'it matters after all', 'us7000abcd'),
            ('pin_news', pg_temp.id('n'), null::uuid, 'big', 'GDACS_FL_1'),
            ('pin_news', pg_temp.id('n'), null::uuid, 'still big', 'GDACS_FL_1'),
            ('unpin_news', pg_temp.id('n'), null::uuid, 'over', 'EONET_1') $$,
  'every decision is logged, failed ones are not');

-- What the site reads

select pg_temp.sign_in('u');
select is_empty($$ select * from public.news_decisions $$, 'users cannot read the decisions');
set local role postgres;
set local role anon;
select results_eq($$ select event_id, decision from public.public_news_decisions() order by event_id $$,
  $$ values ('GDACS_FL_1', 'pinned'), ('us7000abcd', 'pinned') $$,
  'guests get the event ids and decisions');
select throws_ok($$ select * from public.news_decisions $$, '42501', null, 'but not the table with reasons');
select throws_ok($$ select private.is_staff() $$, '42501', null, 'and no other private function');
select throws_ok($$ select public.hide_news_event('us7000abcd', 'M7.1', 'x') $$, '42501', null,
  'nor the staff functions');

select * from finish();
rollback;
