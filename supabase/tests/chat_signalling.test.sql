begin;
-- On a hosted project the CLI signs in with a role of its own, which can't see pgTAP.
set local role postgres;
set local search_path = public, extensions;
create extension if not exists pgtap with schema extensions;
select no_plan();

-- a: the main user. Friends of a: b, e (banned). 9: not a friend.
insert into auth.users (id, email)
select ('00000000-0000-0000-0000-00000000000' || letter)::uuid, letter || '@example.com'
from unnest(array['a', 'b', 'e', '9']) letter;
update public.profiles set username = 'sky_' || right(id::text, 1);

create function pg_temp.id(letter text) returns uuid language sql immutable as
  $$ select ('00000000-0000-0000-0000-00000000000' || letter)::uuid $$;
create function pg_temp.sign_in(letter text) returns void language sql as $$
  select set_config('request.jwt.claims',
    json_build_object('sub', pg_temp.id(letter), 'role', 'authenticated')::text, true);
$$;
grant execute on function pg_temp.id(text), pg_temp.sign_in(text) to authenticated;

insert into public.friendships (user_a, user_b)
select least(pg_temp.id('a'), pg_temp.id(letter)), greatest(pg_temp.id('a'), pg_temp.id(letter))
from unnest(array['b', 'e']) letter;
update public.user_access set status = 'banned' where user_id = pg_temp.id('e');

set local role authenticated;

select pg_temp.sign_in('a');
select is(public.signal_peer(pg_temp.id('b'), '{"kind":"offer","sdp":"x"}'::jsonb), 'sent',
  'I can send connection setup to a friend');

-- The server owns "from": a client cannot forge it by putting its own in the body.
select public.signal_peer(pg_temp.id('b'), ('{"kind":"offer","sdp":"x","from":"' || pg_temp.id('9') || '"}')::jsonb);
-- Read the stored broadcast as the owner of our tables: RLS hides realtime.messages from a signed-in user.
set local role postgres;
select results_eq(
  $$ select payload->>'from' from realtime.messages order by inserted_at desc limit 1 $$,
  $$ values ('00000000-0000-0000-0000-00000000000a') $$,
  'the signal is stamped from me, not the forged sender in the body');
set local role authenticated;
select is(public.signal_peer(pg_temp.id('9'), '{"kind":"offer","sdp":"x"}'::jsonb), 'unavailable',
  'but not to a stranger');
select is(public.signal_peer(pg_temp.id('e'), '{"kind":"offer","sdp":"x"}'::jsonb), 'unavailable',
  'nor to a banned friend');

-- A banned user cannot signal at all.
select pg_temp.sign_in('e');
select throws_ok($$ select public.signal_peer(pg_temp.id('a'), '{}'::jsonb) $$, 'PT403', null,
  'a banned user cannot signal');

-- The rate limit refuses after too many pieces in the window.
select pg_temp.sign_in('b');
select public.signal_peer(pg_temp.id('a'), '{"kind":"offer","sdp":"x"}'::jsonb)
from generate_series(1, 20);
select throws_ok(
  $$ select public.signal_peer(pg_temp.id('a'), '{"kind":"offer","sdp":"x"}'::jsonb) $$,
  'PT429', null, 'too much signalling is refused');

-- Only an offer or an answer, of a real size, with nothing else in it.
select pg_temp.sign_in('a');
select is(public.signal_peer(pg_temp.id('b'), body), 'unavailable', 'refused: ' || name)
from (values
  ('another kind', '{"kind":"spam","sdp":"x"}'::jsonb),
  ('no text', '{"kind":"offer","sdp":{"a":1}}'),
  ('empty', '{}'),
  ('too long', jsonb_build_object('kind', 'offer', 'sdp', repeat('x', 20001)))
) bodies (name, body);
select public.signal_peer(pg_temp.id('b'), '{"kind":"answer","sdp":"y","more":"z"}');
set local role postgres;
select ok(not exists (select 1 from realtime.messages where payload ? 'more'),
  'other fields are left out');

set local role authenticated;
select public.cancel_chat(pg_temp.id('b')) from generate_series(1, 30);
select throws_ok($$ select public.cancel_chat(pg_temp.id('b')) $$, 'PT429', null,
  'too many cancellations are refused');
select throws_ok('select private.delete_chat_signals()', '42501', null, 'users delete no signals');

-- What was delivered is deleted; it holds IP addresses.
set local role postgres;
select private.delete_chat_signals();
select isnt_empty($$ select 1 from realtime.messages where topic like 'chat:%' $$,
  'a fresh signal stays until it is delivered');
update realtime.messages set inserted_at = inserted_at - interval '3 minutes' where topic like 'chat:%';
select private.delete_chat_signals();
select is_empty($$ select 1 from realtime.messages where topic like 'chat:%' $$, 'then it is gone');

select finish();
rollback;
