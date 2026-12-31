begin;
-- On a hosted project the CLI signs in with a role of its own, which can't see pgTAP.
set local role postgres;
set local search_path = public, extensions;
create extension if not exists pgtap with schema extensions;
select no_plan();

-- a writes; b is a friend; c a stranger; d has no username; f is an admin; e a moderator
insert into auth.users (id, email)
select ('00000000-0000-0000-0000-00000000000' || letter)::uuid, letter || '@example.com'
from unnest(array['a', 'b', 'c', 'd', 'e', 'f']) letter;
update public.profiles set username = 'forum_' || right(id::text, 1), display_name = null
where right(id::text, 1) in ('a', 'b', 'c', 'e', 'f') and id::text like '00000000-0000-0000-0000-%';

create function pg_temp.id(letter text) returns uuid language sql immutable as
  $$ select ('00000000-0000-0000-0000-00000000000' || letter)::uuid $$;
create function pg_temp.sign_in(letter text, aal text default 'aal1') returns void language sql as $$
  select set_config('request.jwt.claims',
    json_build_object('sub', pg_temp.id(letter), 'role', 'authenticated', 'aal', aal)::text, true);
$$;
create function pg_temp.sign_out() returns void language sql as
  $$ select set_config('request.jwt.claims', '{"role": "anon"}', true); $$;
create function pg_temp.thread(wanted text) returns uuid language sql security definer as
  $$ select id from public.forum_threads where title = wanted $$;
create function pg_temp.suggestion(wanted text) returns bigint language sql security definer as
  $$ select id from public.forum_suggestions where name = wanted $$;
grant execute on all functions in schema pg_temp to anon, authenticated;
update public.user_access set role = 'admin' where user_id = pg_temp.id('f');
update public.user_access set role = 'moderator' where user_id = pg_temp.id('e');
insert into public.friendships (user_a, user_b) values (pg_temp.id('a'), pg_temp.id('b'));
-- The numbers below count only what is written here.
delete from public.forum_threads;

insert into public.forum_threads (author_id, topic, title, body, audience, hidden_at) values
  (pg_temp.id('a'), 'weather', 'Open', 'text', 'everyone', null),
  (pg_temp.id('a'), 'weather', 'Friends', 'text', 'friends', null),
  (pg_temp.id('a'), 'weather', 'Invited', 'text', 'invited', null),
  (pg_temp.id('a'), 'weather', 'Hidden', 'text', 'everyone', now()),
  (pg_temp.id('c'), 'travel', 'Of c', 'text', 'everyone', null);
insert into public.forum_posts (thread_id, author_id, body, hidden_at) values
  (pg_temp.thread('Open'), pg_temp.id('b'), 'shown', null),
  (pg_temp.thread('Open'), pg_temp.id('c'), 'hidden', now()),
  (pg_temp.thread('Friends'), pg_temp.id('b'), 'closed', null);
insert into public.forum_posts (thread_id, parent_id, author_id, body)
select thread_id, id, pg_temp.id('b'), 'below hidden' from public.forum_posts where body = 'hidden';
insert into public.forum_hearts (user_id, thread_id) values (pg_temp.id('b'), pg_temp.thread('Open'));

-- Guests read what is for everyone, and nothing else
set local role anon;
select pg_temp.sign_out();
select results_eq($$ select title from public.forum_feed() order by title $$, array['Of c', 'Open'], 'the open ones');
select results_eq($$ select author_id, username, mine, hearted, hidden, hearts, replies from public.forum_thread(pg_temp.thread('Open')) $$,
  $$ values (null::uuid, null::text, false, false, false, 1::bigint, 1::bigint) $$, 'without the username and the account');
select results_eq($$ select body, author_id, username, mine, hearted from public.forum_replies(pg_temp.thread('Open')) $$,
  $$ values ('shown', null::uuid, null::text, false, false) $$, 'the replies too, without the hidden one and what is below it');
select throws_ok($$ select * from public.forum_thread(pg_temp.thread('Friends')) $$, 'PT404', 'not_found', 'not the one for friends');
select throws_ok($$ select * from public.forum_thread(pg_temp.thread('Invited')) $$, 'PT404', 'not_found', 'nor by invitation');
select throws_ok($$ select * from public.forum_thread(pg_temp.thread('Hidden')) $$, 'PT404', 'not_found', 'nor a hidden one');
select throws_ok($$ select * from public.forum_replies(pg_temp.thread('Friends')) $$, 'PT404', 'not_found', 'nor its replies');
select throws_ok($$ select * from public.forum_replies(pg_temp.thread('Hidden')) $$, 'PT404', 'not_found', 'nor those of a hidden one');
select throws_ok($$ select * from public.forum_feed('mine') $$, 'PT403', 'account_not_active', 'a guest has none of their own');
select throws_ok($$ select * from public.forum_feed('friends') $$, 'PT403', 'account_not_active', 'and no friends');
select results_eq($$ select slug, threads from public.forum_section_list() $$,
  $$ values ('weather', 1::bigint), ('travel', 1), ('skyhood', 0) $$, 'the numbers count only the open ones');
select results_eq($$ select title, replies from public.forum_week() $$, $$ values ('Open', 1::bigint) $$, 'so does the week');
select results_eq($$ select title, replies from public.forum_feed('discussed') $$, $$ values ('Open', 1::bigint) $$,
  'and the discussed ones, without those that have no replies');
select is_empty($$ select title from public.forum_feed('discussed', 'travel') $$, 'also by section');
select results_eq($$ select id from public.forum_sitemap() order by id $$,
  $$ select id from public.forum_feed() order by id $$, 'and the sitemap');

-- Guests change nothing and see no table
select throws_ok($$ select public.add_forum_thread('travel', 'Title', 'text', 'everyone') $$, '42501', null, 'no writing');
select throws_ok($$ select public.add_forum_reply(pg_temp.thread('Open'), 'x') $$, '42501', null, 'no replies');
select throws_ok($$ select public.set_forum_heart('thread', pg_temp.thread('Open'), true) $$, '42501', null, 'no hearts');
select throws_ok($$ select public.report_forum_content('thread', pg_temp.thread('Open'), 'spam') $$, '42501', null, 'no reports');
select throws_ok($$ select * from public.forum_lost_replies() $$, '42501', null, 'no lost replies');
select throws_ok($$ select public.suggest_forum_section('Parties', 'text') $$, '42501', null, 'no suggestions');
select throws_ok($$ select public.open_forum_section('Aa', 'Aa', 'Aa') $$, '42501', null, 'no sections');
select throws_ok('select * from public.forum_threads', '42501', null, 'no table');
select throws_ok('select * from public.forum_posts', '42501', null, 'not of the replies');
select throws_ok('select * from public.forum_suggestions', '42501', null, 'nor of the suggestions');
select throws_ok('select * from public.forum_sections', '42501', null, 'nor of the sections');
select throws_ok($$ select private.can_read_author(null, pg_temp.id('a')) $$, '42501', null, 'nor the functions behind');

-- What a banned person wrote disappears for guests as well
set local role postgres;
update public.user_access set status = 'banned' where user_id = pg_temp.id('c');
set local role anon;
select results_eq($$ select title from public.forum_feed() $$, array['Open'], 'not in the list');
select throws_ok($$ select * from public.forum_thread(pg_temp.thread('Of c')) $$, 'PT404', 'not_found', 'nor by its address');
set local role authenticated;
select pg_temp.sign_in('c');
select throws_ok($$ select * from public.forum_feed() $$, 'PT403', 'account_not_active', 'who is told why nothing is there');
set local role postgres;
update public.user_access set status = 'active' where user_id = pg_temp.id('c');

-- Suggesting a section
set local role authenticated;
select pg_temp.sign_in('d');
select throws_ok($$ select public.suggest_forum_section('Parties', 'text') $$, 'PT409', 'username_required', 'needs a username');
select pg_temp.sign_in('a');
select lives_ok($$ select public.suggest_forum_section('  Parties ', E' Where to go \n') $$, 'a suggestion');
select results_eq($$ select name, description, status from public.forum_suggestions $$,
  $$ values ('Parties', 'Where to go', 'waiting') $$, 'trimmed, and its author sees it');
select throws_ok($$ select public.suggest_forum_section('Cities', 'text') $$, 'PT409', 'suggestion_waiting', 'one at a time');
select throws_ok($$ insert into public.forum_suggestions (author_id, name, description) values (pg_temp.id('a'), 'Aa', 'x') $$,
  '42501', null, 'only through the function');
select throws_ok($$ update public.forum_suggestions set status = 'opened' $$, '42501', null, 'nor decided by hand');
select pg_temp.sign_in('b');
select is_empty('select 1 from public.forum_suggestions', 'others do not see it');
select throws_ok($$ select public.delete_forum_suggestion(pg_temp.suggestion('Parties')) $$, 'PT404', 'not_found', 'or delete it');
select throws_ok($$ select public.suggest_forum_section('A', 'text') $$, '23514', null, 'a name');
select throws_ok($$ select public.suggest_forum_section('Aa', ' ') $$, '23514', null, 'and what it is about');
select lives_ok($$ select public.suggest_forum_section('Cities', 'text') $$, 'another person has their own');
select lives_ok($$ select public.delete_forum_suggestion(pg_temp.suggestion('Cities')) $$, 'and takes it back');

-- Only an admin decides
select throws_ok($$ select public.open_forum_section('Parties', 'Aa', 'Aa', pg_temp.suggestion('Parties')) $$, 'PT403', 'not_staff', 'not a member');
select pg_temp.sign_in('e', 'aal2');
select throws_ok($$ select public.open_forum_section('Parties', 'Aa', 'Aa', pg_temp.suggestion('Parties')) $$, 'PT403', 'not_allowed', 'not a moderator');
select throws_ok($$ select public.decline_forum_section(pg_temp.suggestion('Parties'), 'x') $$, 'PT403', 'not_allowed', 'to decline');
select throws_ok($$ select public.rename_forum_section('weather', 'Aa', 'Aa', 'Aa') $$, 'PT403', 'not_allowed', 'to rename');
select throws_ok($$ select public.close_forum_section('weather', true, 'x') $$, 'PT403', 'not_allowed', 'to close');
select is_empty('select 1 from public.forum_suggestions', 'who does not see them');
select pg_temp.sign_in('f');
select throws_ok($$ select public.open_forum_section('Aa', 'Aa', 'Aa') $$, 'PT403', 'second_factor_required', 'nor without the second factor');
select pg_temp.sign_in('f', 'aal2');
select is((select count(*) from public.forum_suggestions), 1::bigint, 'an admin sees them');
select throws_ok($$ select public.open_forum_section('Parties', '', 'Aa', pg_temp.suggestion('Parties')) $$, 'PT400', 'invalid_section_names', 'every name');
select throws_ok($$ select public.open_forum_section('weather', 'Aa', 'Aa') $$, 'PT409', 'section_exists', 'not a second one of the same name');
select is(public.open_forum_section('Parties & Fun!', 'Вечірки', 'Вечеринки', pg_temp.suggestion('Parties')), 'parties-fun', 'opened');
select throws_ok($$ select public.open_forum_section('Again', 'Знову', 'Снова', pg_temp.suggestion('Parties')) $$, 'PT404', 'suggestion_not_found', 'once');
select is(public.open_forum_section('Parties. Fun', 'Ще', 'Ещё'), 'parties-fun-2', 'an address of its own');
select is(public.open_forum_section('Вечір', 'Вечір', 'Вечер'), 'section', 'also without Latin letters');
select lives_ok($$ select public.rename_forum_section('section', 'Evening', 'Вечір', 'Вечер') $$, 'renamed, with its own names');
select throws_ok($$ select public.rename_forum_section('section', 'Weather', 'Вечір', 'Вечер') $$, 'PT409', 'section_exists', 'not like another');

select pg_temp.sign_in('a');
select results_eq($$ select status, section from public.forum_suggestions $$, $$ values ('opened', 'parties-fun') $$, 'the author sees it');
select lives_ok($$ select public.add_forum_thread('parties-fun', 'Tonight', 'text', 'everyone') $$, 'and writes there');
select lives_ok($$ select public.suggest_forum_section('Fishing', 'text') $$, 'and suggests another');

select pg_temp.sign_in('f', 'aal2');
select throws_ok($$ select public.decline_forum_section(pg_temp.suggestion('Fishing'), ' ') $$, 'PT400', 'reason_required', 'the author gets an answer');
select lives_ok($$ select public.decline_forum_section(pg_temp.suggestion('Fishing'), 'Write in Travel') $$, 'declined');
select lives_ok($$ select public.close_forum_section('parties-fun', true, 'empty') $$, 'closed');
select throws_ok($$ select public.close_forum_section('parties-fun', true, 'empty') $$, 'PT404', 'section_not_found', 'once');
select results_eq($$ select action from public.moderation_actions where actor_id = pg_temp.id('f') order by id $$,
  array['open_section', 'open_section', 'open_section', 'rename_section', 'decline_section', 'close_section'], 'all in the log');
select is_empty($$ select 1 from public.moderation_actions where concat(reason, details) like '%Fishing%' $$, 'without the names people suggested');

select pg_temp.sign_in('a');
select results_eq($$ select status, answer from public.forum_suggestions where name = 'Fishing' $$,
  $$ values ('declined', 'Write in Travel') $$, 'with the answer');
select throws_ok($$ select public.add_forum_thread('parties-fun', 'More', 'text', 'everyone') $$, 'PT409', 'section_closed', 'nothing new there');
select lives_ok($$ select public.edit_forum_thread(pg_temp.thread('Tonight'), 'parties-fun', 'Tonight', 'better') $$, 'what is there can be changed');
select throws_ok($$ select public.edit_forum_thread(pg_temp.thread('Open'), 'parties-fun', 'Open', 'x') $$, 'PT409', 'section_closed', 'nothing moves there');
select is((select closed from public.forum_section_list() where slug = 'parties-fun'), true, 'marked as closed');

set local role postgres;
delete from auth.users where id = pg_temp.id('a');
select is_empty($$ select 1 from public.forum_suggestions $$, 'the account takes its suggestions along');
select isnt_empty($$ select 1 from public.forum_sections where slug = 'parties-fun' $$, 'the section stays');

select * from finish();
rollback;
