begin;
-- On a hosted project the CLI signs in with a role of its own, which can't see pgTAP.
set local role postgres;
set local search_path = public, extensions;
create extension if not exists pgtap with schema extensions;
select no_plan();

-- a: the main user. Friends of a: b (default), c (chose a), d (chose nobody in particular),
-- e (banned), f (hides the profile from a). 9: not a friend.
insert into auth.users (id, email)
select ('00000000-0000-0000-0000-00000000000' || letter)::uuid, letter || '@example.com'
from unnest(array['a', 'b', 'c', 'd', 'e', 'f', '9']) letter;
update public.profiles set username = 'sky_' || right(id::text, 1);

create function pg_temp.id(letter text) returns uuid language sql immutable as
  $$ select ('00000000-0000-0000-0000-00000000000' || letter)::uuid $$;
create function pg_temp.sign_in(letter text) returns void language sql as $$
  select set_config('request.jwt.claims',
    json_build_object('sub', pg_temp.id(letter), 'role', 'authenticated')::text, true);
$$;
-- The current channel of a person; rolled back with the rest.
grant execute on function private.presence_topic(uuid) to authenticated;
create function pg_temp.topic(letter text) returns text language sql stable as
  $$ select private.presence_topic(pg_temp.id(letter)) $$;
grant execute on function pg_temp.id(text), pg_temp.sign_in(text), pg_temp.topic(text) to authenticated;

insert into public.friendships (user_a, user_b)
select least(pg_temp.id('a'), pg_temp.id(letter)), greatest(pg_temp.id('a'), pg_temp.id(letter))
from unnest(array['b', 'c', 'd', 'e', 'f']) letter;
update public.profiles set presence = 'chosen' where id in (pg_temp.id('c'), pg_temp.id('d'));
insert into public.presence_chosen (owner_id, friend_id) values (pg_temp.id('c'), pg_temp.id('a'));
update public.user_access set status = 'banned' where user_id = pg_temp.id('e');
insert into public.profile_hidden_from (owner_id, hidden_from_id) values (pg_temp.id('f'), pg_temp.id('a'));

select policies_are('realtime', 'messages',
  array['listen to allowed presence', 'track own presence', 'receive own chat'],
  'Realtime has the presence policies, alongside the chat one');
select is(private.presence_topic_owner(pg_temp.topic('a')), pg_temp.id('a'), 'the current topic');
select is(private.presence_topic_owner(pg_temp.topic('a') || 'x'), null,
  'a topic with anything after it belongs to nobody');
select is(private.presence_topic_owner('presence:' || pg_temp.id('a')), null, 'nor one without an epoch');
select is(private.presence_topic_owner('presence:' || pg_temp.id('a') || ':99999999999'), null,
  'nor one with a huge epoch');

set local role authenticated;
select throws_ok($$ select private.can_see_presence(null, null) $$, '42501', null,
  'the rule itself cannot be called');
select throws_ok($$ update public.profiles set presence = 'nobody' $$, '42501', null,
  'the setting changes only through set_presence');
select throws_ok(
  $$ insert into public.presence_chosen (owner_id, friend_id) values (pg_temp.id('a'), pg_temp.id('9')) $$,
  '42501', null, 'and so do the chosen friends');

select pg_temp.sign_in('a');
select set_eq($$ select id from public.presence_friends() $$, array[pg_temp.id('b'), pg_temp.id('c')],
  'friends who show their status to everyone, or chose me; not the banned, the hidden or the rest');
select results_eq($$ select topic from public.presence_friends() where id = pg_temp.id('b') $$,
  array[pg_temp.topic('b')], 'with the channel to join');
select results_eq($$ select presence, topic from public.own_presence() $$,
  $$ values ('friends', pg_temp.topic('a')) $$, 'and my own setting and channel');
select ok(private.may_listen_to_presence(pg_temp.topic('a')), 'I join my own channel');
select ok(private.may_track_presence(pg_temp.topic('a')), 'and track there');
select ok(private.may_listen_to_presence(pg_temp.topic('b')), 'I listen to an allowed friend');
select ok(not private.may_track_presence(pg_temp.topic('b')), 'but never track on their channel');
select ok(not private.may_listen_to_presence(pg_temp.topic('d')), 'a friend who did not choose me');
select ok(not private.may_listen_to_presence(pg_temp.topic('e')), 'a banned friend');
select ok(not private.may_listen_to_presence(pg_temp.topic('f')), 'a friend hiding the profile');
select ok(not private.may_listen_to_presence(pg_temp.topic('9')), 'a stranger');
select ok(not private.may_listen_to_presence('presence:not-an-id'), 'a broken topic');
select ok(not private.may_listen_to_presence('room'), 'any other topic');

select pg_temp.sign_in('9');
select ok(not private.may_listen_to_presence(pg_temp.topic('a')), 'a stranger cannot listen to me');
select pg_temp.sign_in('f');
select ok(not private.may_listen_to_presence(pg_temp.topic('a')),
  'hiding the profile from me hides mine from them too');

-- Chosen: both ways. Changing the setting moves me to a new channel.
select pg_temp.sign_in('a');
create temp table old_topics as select pg_temp.topic('a') as topic;
grant select on old_topics to authenticated;
select lives_ok($$ select public.set_presence('chosen', array[pg_temp.id('b'), pg_temp.id('9')]) $$,
  'I choose who sees me');
select results_eq($$ select friend_id from public.presence_chosen $$, array[pg_temp.id('b')],
  'strangers are left out of the choice');
select set_eq($$ select id from public.presence_friends() $$, array[pg_temp.id('b')],
  'c chose me, but I did not choose c, so I do not see c');
select pg_temp.sign_in('c');
select ok(not private.may_listen_to_presence(pg_temp.topic('a')), 'nor does c see me');
select pg_temp.sign_in('b');
select ok(not private.may_listen_to_presence((select topic from old_topics)),
  'even an allowed friend cannot join my old channel');
select ok(private.may_listen_to_presence(pg_temp.topic('a')), 'only the new one');
select pg_temp.sign_in('a');
select ok(not private.may_track_presence((select topic from old_topics)), 'and I track only there');

-- Nobody
select pg_temp.sign_in('a');
create temp table before_nobody as select pg_temp.topic('b') as b;
grant select on before_nobody to authenticated;
select lives_ok($$ select public.set_presence('nobody', null) $$, 'I hide my status');
select ok((select b <> pg_temp.topic('b') from before_nobody),
  'and the friends I watched move, so I stop seeing them at once');
select is_empty($$ select * from public.presence_chosen $$, 'the choice is forgotten');
select is_empty($$ select * from public.presence_friends() $$, 'and I see nobody');
select ok(not private.may_track_presence(pg_temp.topic('a')), 'and do not track');
select pg_temp.sign_in('b');
select ok(not private.may_listen_to_presence(pg_temp.topic('a')), 'nobody sees me');
select pg_temp.sign_in('a');
select public.set_presence('nobody', array[pg_temp.id('b'), pg_temp.id('9')]);
select results_eq($$ select friend_id from public.presence_chosen $$, array[pg_temp.id('b')],
  'hiding can keep the choice, for friends only');
select pg_temp.sign_in('b');
select ok(not private.may_listen_to_presence(pg_temp.topic('a')), 'which shows me to nobody');
select is_empty($$ select id from public.presence_friends() where id = pg_temp.id('a') $$, 'at all');
select throws_ok($$ select public.set_presence('everyone', null) $$, 'PT400', 'invalid_presence',
  'only known settings');

-- Hiding remembers "only chosen friends", even with nobody chosen
select pg_temp.sign_in('a');
select public.set_presence('friends', null);
select public.set_presence('nobody', null);
select ok(not (select presence_only_chosen from public.profiles where id = pg_temp.id('a')),
  'hidden from all friends');
select public.set_presence('chosen', '{}');
select public.set_presence('nobody', null);
select ok((select presence_only_chosen from public.profiles where id = pg_temp.id('a')),
  'hidden while only chosen friends saw it');
select public.set_presence('nobody', '{}', false);
select ok(not (select presence_only_chosen from public.profiles where id = pg_temp.id('a')),
  'changed to all friends in the same save as hiding');
select public.set_presence('nobody', '{}', true);
select ok((select presence_only_chosen from public.profiles where id = pg_temp.id('a')),
  'or to only chosen ones, with nobody chosen yet');
select public.set_presence('friends', null, true);
select ok(not (select presence_only_chosen from public.profiles where id = pg_temp.id('a')),
  'the setting itself comes first');
select throws_ok(
  $$ update public.profiles set presence_only_chosen = false where id = pg_temp.id('a') $$,
  '42501', null, 'which only set_presence changes');

-- An ended friendship takes the choice with it
select pg_temp.sign_in('a');
select public.set_presence('chosen', array[pg_temp.id('b')]);
set local role postgres;
create temp table before_unfriending as select pg_temp.topic('a') as a, pg_temp.topic('b') as b;
delete from public.friendships where pg_temp.id('b') in (user_a, user_b);
select is_empty($$ select * from public.presence_chosen where friend_id = pg_temp.id('b') $$,
  'unfriending forgets the choice');
select ok((select a <> pg_temp.topic('a') and b <> pg_temp.topic('b') from before_unfriending),
  'and moves both to new channels');
create temp table before_hiding as select pg_temp.topic('c') as c;
insert into public.profile_hidden_from (owner_id, hidden_from_id) values (pg_temp.id('c'), pg_temp.id('a'));
select ok((select c <> pg_temp.topic('c') from before_hiding), 'hiding the profile moves its owner');

create temp table before_ban as select pg_temp.topic('c') as c, pg_temp.topic('d') as d, pg_temp.topic('a') as a;
update public.user_access set status = 'banned' where user_id = pg_temp.id('c');
select ok((select c <> pg_temp.topic('c') and a <> pg_temp.topic('a') from before_ban),
  'a ban moves the person and their friends');
select ok((select d = pg_temp.topic('d') from before_ban), 'but not people who aren''t their friends');

-- Nobody can keep moving someone else's channel
create temp table before_stranger as select pg_temp.topic('a') as a;
insert into public.profile_hidden_from (owner_id, hidden_from_id) values (pg_temp.id('9'), pg_temp.id('a'));
select ok((select a = pg_temp.topic('a') from before_stranger), 'a stranger hiding from me does not move me');
set local role authenticated;
select pg_temp.sign_in('d');
select public.set_presence('friends', null);
create temp table before_repeating as select pg_temp.topic('a') as a;
grant select, update on before_repeating to authenticated;
select public.set_presence('nobody', null);
select ok((select a <> pg_temp.topic('a') from before_repeating), 'a friend who hides moves me once');
update before_repeating set a = pg_temp.topic('a');
select public.set_presence('nobody', null);
select ok((select a = pg_temp.topic('a') from before_repeating), 'and saving the same again does not');
set local role postgres;
update private.rate_limits set hits = 30, window_start = now()
where user_id = pg_temp.id('d') and action = 'set_presence_hour';
insert into private.rate_limits (user_id, action, hits) values (pg_temp.id('d'), 'hide_from:' || pg_temp.id('a'), 5);
set local role authenticated;
select throws_ok($$ select public.set_presence('friends', null) $$, 'PT429', 'too_many_requests',
  'changing the setting is limited');
select throws_ok(
  $$ insert into public.profile_hidden_from (owner_id, hidden_from_id) values (pg_temp.id('d'), pg_temp.id('a')) $$,
  'PT429', 'too_many_requests', 'and so is hiding from the same friend');

select pg_temp.sign_in('e');
select throws_ok($$ select public.set_presence('friends', null) $$, 'PT403', 'account_not_active',
  'a banned person cannot change it');

-- Many friends: more than one Realtime connection takes, up to what the app opens connections for
set local role postgres;
insert into auth.users (id, email)
select ('00000000-0000-0000-0001-' || lpad(n::text, 12, '0'))::uuid, 'many' || n || '@example.com'
from generate_series(1, 300) n;
insert into public.friendships (user_a, user_b)
select least(pg_temp.id('9'), u.id), greatest(pg_temp.id('9'), u.id)
from auth.users u where u.email like 'many%';
set local role authenticated;
select pg_temp.sign_in('9');
select public.set_presence('friends', null);
select results_eq($$ select count(*)::int from public.presence_friends() $$, array[290],
  'many friends, for three connections');

set local role postgres;
set local role anon;
select throws_ok($$ select * from public.presence_friends() $$, '42501', null, 'guests get nothing');

select * from finish();
rollback;
