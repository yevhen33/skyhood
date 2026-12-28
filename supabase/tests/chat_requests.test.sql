begin;
-- On a hosted project the CLI signs in with a role of its own, which can't see pgTAP.
set local role postgres;
set local search_path = public, extensions;
create extension if not exists pgtap with schema extensions;
select no_plan();

-- a: the main user. Friends of a: b, c, e (banned). 9: not a friend.
insert into auth.users (id, email)
select ('00000000-0000-0000-0000-00000000000' || letter)::uuid, letter || '@example.com'
from unnest(array['a', 'b', 'c', 'e', '9']) letter;
update public.profiles set username = 'sky_' || right(id::text, 1);

create function pg_temp.id(letter text) returns uuid language sql immutable as
  $$ select ('00000000-0000-0000-0000-00000000000' || letter)::uuid $$;
create function pg_temp.sign_in(letter text) returns void language sql as $$
  select set_config('request.jwt.claims',
    json_build_object('sub', pg_temp.id(letter), 'role', 'authenticated')::text, true);
$$;
grant execute on function private.owns_chat_topic(text) to authenticated;
create function pg_temp.topic(letter text) returns text language sql stable as
  $$ select 'chat:' || pg_temp.id(letter) $$;
grant execute on function pg_temp.id(text), pg_temp.sign_in(text), pg_temp.topic(text) to authenticated;

insert into public.friendships (user_a, user_b)
select least(pg_temp.id('a'), pg_temp.id(letter)), greatest(pg_temp.id('a'), pg_temp.id(letter))
from unnest(array['b', 'c', 'e']) letter;
update public.user_access set status = 'banned' where user_id = pg_temp.id('e');

select policies_are('realtime', 'messages',
  array['listen to allowed presence', 'track own presence', 'receive own chat'],
  'Realtime has the presence policies and the chat one, and nothing more');

set local role authenticated;

select pg_temp.sign_in('a');
select ok(private.owns_chat_topic(pg_temp.topic('a')), 'I join my own chat channel');
select ok(not private.owns_chat_topic(pg_temp.topic('b')), 'never a friend''s channel');
select ok(not private.owns_chat_topic(pg_temp.topic('9')), 'never a stranger''s channel');
select ok(not private.owns_chat_topic('chat:not-an-id'), 'nor a broken topic');
select ok(not private.owns_chat_topic('room'), 'nor any other topic');

-- The ask, the answer and the cancel, friends only.
select is(public.request_chat(pg_temp.id('b')), 'sent', 'I can ask a friend');
select is(public.request_chat(pg_temp.id('9')), 'unavailable', 'not a stranger');
select is(public.request_chat(pg_temp.id('e')), 'unavailable', 'not a banned friend');
select is(public.request_chat(pg_temp.id('a')), 'unavailable', 'not myself');
select is(public.respond_chat(pg_temp.id('b'), true), 'sent', 'I can answer a friend');
select is(public.respond_chat(pg_temp.id('9'), true), 'unavailable', 'but not a stranger');
select is(public.cancel_chat(pg_temp.id('b')), 'sent', 'I can withdraw an ask to a friend');
select is(public.cancel_chat(pg_temp.id('9')), 'unavailable', 'but not to a stranger');

-- A suspended or banned user cannot ask at all.
select pg_temp.sign_in('e');
select throws_ok($$ select public.request_chat(pg_temp.id('a')) $$, 'PT403', null,
  'a banned user cannot ask');

-- The rate limit refuses after too many asks in the window.
select pg_temp.sign_in('c');
select public.request_chat(pg_temp.id('a')) from generate_series(1, 30);
select throws_ok($$ select public.request_chat(pg_temp.id('a')) $$, 'PT429', null,
  'too many asks are refused');

select finish();
rollback;
