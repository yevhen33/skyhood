begin;
-- On a hosted project the CLI signs in with a role of its own, which can't see pgTAP.
set local role postgres;
set local search_path = public, extensions;
create extension if not exists pgtap with schema extensions;
select no_plan();

-- a writes; b is a friend; c a stranger; d another friend; e has no username; f is a moderator
insert into auth.users (id, email)
select ('00000000-0000-0000-0000-00000000000' || letter)::uuid, letter || '@example.com'
from unnest(array['a', 'b', 'c', 'd', 'e', 'f']) letter;
update public.profiles set username = 'forum_' || right(id::text, 1), display_name = null
where right(id::text, 1) in ('a', 'b', 'c', 'd', 'f') and id::text like '00000000-0000-0000-0000-%';

create function pg_temp.id(letter text) returns uuid language sql immutable as
  $$ select ('00000000-0000-0000-0000-00000000000' || letter)::uuid $$;
create function pg_temp.sign_in(letter text, aal text default 'aal1') returns void language sql as $$
  select set_config('request.jwt.claims',
    json_build_object('sub', pg_temp.id(letter), 'role', 'authenticated', 'aal', aal)::text, true);
$$;
create function pg_temp.thread(wanted text) returns uuid language sql security definer as
  $$ select id from public.forum_threads where title = wanted $$;
create function pg_temp.reply(wanted text) returns uuid language sql security definer as
  $$ select id from public.forum_posts where body = wanted $$;
create function pg_temp.open_reports() returns bigint[] language sql security definer as
  $$ select array_agg(id) from public.reports where reported_id = pg_temp.id('a') and status <> 'closed' $$;
grant execute on all functions in schema pg_temp to authenticated;
update public.user_access set role = 'moderator' where user_id = pg_temp.id('f');
insert into public.friendships (user_a, user_b)
values (pg_temp.id('a'), pg_temp.id('b')), (pg_temp.id('a'), pg_temp.id('d'));

set local role authenticated;
select pg_temp.sign_in('a');

-- Writing
select lives_ok($$ select public.add_forum_thread('weather', '  For everyone ', E'\n text \n', 'everyone', '{}',
  '{"id": 1, "name": "Bukovel", "latitude": 48.36, "longitude": 24.4}') $$, 'a conversation with a city');
select lives_ok($$ select public.add_forum_thread('travel', 'For friends', 'text', 'friends') $$, 'for friends');
select lives_ok($$ select public.add_forum_thread('travel', 'For b', 'text', 'invited', array[pg_temp.id('b')]) $$, 'for one friend');
select throws_ok($$ select public.add_forum_thread('travel', 'For c', 'text', 'invited', array[pg_temp.id('c')]) $$,
  'PT409', 'not_friends', 'only friends can be invited');
select throws_ok($$ select public.add_forum_thread('travel', 'Nobody', 'text', 'invited') $$,
  'PT400', 'invalid_guests', 'an invitation needs somebody');
select throws_ok($$ select public.add_forum_thread('travel', '    ', 'text', 'everyone') $$, '23514', null, 'a title');
select throws_ok($$ select public.add_forum_thread('travel', 'Title', E' \n ', 'everyone') $$, '23514', null, 'a text');
select throws_ok($$ select public.add_forum_thread('politics', 'Title', 'text', 'everyone') $$, 'PT409', 'section_closed', 'a known section');
select throws_ok($$ select public.add_forum_thread('travel', 'Title', 'text', 'everyone', '{}', '{"id": 1}') $$,
  '23514', null, 'a whole city or none');
select throws_ok($$ select public.add_forum_thread('travel', E'\u200B\u200B\u200B\u2800', 'text', 'everyone') $$, '23514', null, 'a title one can see');
select throws_ok($$ select public.add_forum_thread('travel', 'Title', E'\u200B\u2060', 'everyone') $$, '23514', null, 'and such a text');
select results_eq($$ select title, body, place_name, mine, username from public.forum_thread(pg_temp.thread('For everyone')) $$,
  $$ values ('For everyone', 'text', 'Bukovel', true, 'forum_a') $$, 'trimmed, with the city and the author');

select pg_temp.sign_in('e');
select throws_ok($$ select public.add_forum_thread('travel', 'Title', 'text', 'everyone') $$,
  'PT409', 'username_required', 'writing needs a username');
select lives_ok($$ select * from public.forum_feed() $$, 'reading does not');

-- Reading
select pg_temp.sign_in('b');
select results_eq($$ select title from public.forum_feed() order by title $$,
  array['For b', 'For everyone', 'For friends'], 'an invited friend reads everything');
select pg_temp.sign_in('d');
select results_eq($$ select title from public.forum_feed() order by title $$,
  array['For everyone', 'For friends'], 'another friend not the private one');
select throws_ok($$ select * from public.forum_thread(pg_temp.thread('For b')) $$, 'PT404', 'not_found', 'nor by its address');
select throws_ok($$ select * from public.forum_replies(pg_temp.thread('For b')) $$, 'PT404', 'not_found', 'nor its replies');
select throws_ok($$ select public.add_forum_reply(pg_temp.thread('For b'), 'hi') $$, 'PT404', 'not_found', 'nor reply');
select throws_ok($$ select public.set_forum_heart('thread', pg_temp.thread('For b'), true) $$, 'PT404', 'not_found', 'nor like it');
select is(public.report_forum_content('thread', pg_temp.thread('For b'), 'spam'), 'not_found', 'nor report it');
select throws_ok($$ select * from public.forum_thread(gen_random_uuid()) $$, 'PT404', 'not_found', 'the same answer as for none');
select pg_temp.sign_in('c');
select results_eq($$ select title from public.forum_feed() $$, array['For everyone'], 'a stranger only the open one');
select results_eq($$ select slug, threads from public.forum_section_list() $$, $$ values ('weather', 1::bigint), ('travel', 0), ('skyhood', 0) $$, 'also in the numbers');
select is_empty($$ select title from public.forum_feed('friends') $$, 'nothing from friends');
select throws_ok('select * from public.forum_threads', '42501', null, 'no way past the functions');
select throws_ok('select * from public.forum_posts', '42501', null, 'for replies too');
select throws_ok('select * from public.forum_invites', '42501', null, 'and for the guests');
select throws_ok('select * from public.forum_hearts', '42501', null, 'and for the hearts');

-- Replies, one level
select lives_ok($$ select public.add_forum_reply(pg_temp.thread('For everyone'), 'first') $$, 'a reply');
select pg_temp.sign_in('b');
select lives_ok($$ select public.add_forum_reply(pg_temp.thread('For everyone'), 'second', pg_temp.reply('first')) $$, 'a reply to it');
select pg_temp.sign_in('d');
select lives_ok($$ select public.add_forum_reply(pg_temp.thread('For everyone'), 'third', pg_temp.reply('second')) $$, 'and to that');
select is((select parent_id from public.forum_replies(pg_temp.thread('For everyone')) where body = 'third'),
  pg_temp.reply('first'), 'stays on one level');
select throws_ok($$ select public.add_forum_reply(pg_temp.thread('For friends'), 'x', pg_temp.reply('first')) $$,
  'PT404', 'not_found', 'not to a reply of another conversation');
select results_eq($$ select title, replies from public.forum_week() $$, $$ values ('For everyone', 3::bigint) $$, 'the week');
select throws_ok($$ select * from public.forum_feed('hot') $$, 'PT400', 'invalid_scope', 'an unknown list');
select lives_ok($$ select public.add_forum_reply(pg_temp.thread('For friends'), 'among friends') $$, 'one more reply');
select results_eq($$ select title, replies from public.forum_feed('discussed') $$,
  $$ values ('For everyone', 3::bigint), ('For friends', 1) $$, 'the most discussed first');
select pg_temp.sign_in('c');
select results_eq($$ select title from public.forum_feed('discussed') $$, array['For everyone'], 'a stranger only the open one');
select pg_temp.sign_in('d');

-- Hearts
select lives_ok($$ select public.set_forum_heart('thread', pg_temp.thread('For everyone'), true) $$, 'a heart');
select lives_ok($$ select public.set_forum_heart('thread', pg_temp.thread('For everyone'), true) $$, 'again');
select lives_ok($$ select public.set_forum_heart('reply', pg_temp.reply('first'), true) $$, 'for a reply');
select results_eq($$ select hearts, hearted from public.forum_thread(pg_temp.thread('For everyone')) $$,
  $$ values (1::bigint, true) $$, 'counts once');
select lives_ok($$ select public.set_forum_heart('thread', pg_temp.thread('For everyone'), false) $$, 'taken back');
select is((select hearts from public.forum_thread(pg_temp.thread('For everyone'))), 0::bigint, 'none left');

-- Only one's own
select throws_ok($$ select public.edit_forum_thread(pg_temp.thread('For everyone'), 'weather', 'Mine now', 'x') $$,
  'PT404', 'not_found', 'nobody edits the conversation of another');
select throws_ok($$ select public.delete_forum_thread(pg_temp.thread('For everyone')) $$, 'PT404', 'not_found', 'nor deletes it');
select throws_ok($$ select public.edit_forum_reply(pg_temp.reply('first'), 'x') $$, 'PT404', 'not_found', 'nor edits a reply');
select throws_ok($$ select public.delete_forum_reply(pg_temp.reply('first')) $$, 'PT404', 'not_found', 'nor deletes one');
select lives_ok($$ select public.edit_forum_reply(pg_temp.reply('third'), 'third, better') $$, 'one''s own');
select isnt((select edited_at from public.forum_replies(pg_temp.thread('For everyone')) where body = 'third, better'),
  null, 'and it says so');

-- Blocking works both ways
select pg_temp.sign_in('b');
select public.block_person(pg_temp.id('c'));
select results_eq($$ select body from public.forum_replies(pg_temp.thread('For everyone')) $$,
  $$ select 'x'::text where false $$, 'b sees nothing by c, nor the replies below it');
select is((select replies from public.forum_thread(pg_temp.thread('For everyone'))), 0::bigint, 'nor in the number');
select results_eq($$ select body from public.forum_lost_replies() $$, array['second'], 'b still finds the own reply');
select pg_temp.sign_in('c');
select is_empty($$ select 1 from public.forum_lost_replies() $$, 'c has none like that');
select results_eq($$ select body from public.forum_replies(pg_temp.thread('For everyone')) order by body $$,
  array['first', 'third, better'], 'and c nothing by b');

-- An end of the friendship closes private conversations
select pg_temp.sign_in('b');
select lives_ok($$ select public.add_forum_reply(pg_temp.thread('For friends'), E'among\u202E friends') $$, 'a reply among friends');
select pg_temp.sign_in('a');
set local role postgres;
delete from public.friendships where user_b = pg_temp.id('b') or user_a = pg_temp.id('b');
set local role authenticated;
select pg_temp.sign_in('b');
select results_eq($$ select title from public.forum_feed() $$, array['For everyone'], 'no longer a friend');
select results_eq($$ select body from public.forum_lost_replies() order by body $$, array['among friends', 'second'], 'the own words are still there');
select lives_ok($$ select public.delete_forum_reply(id) from public.forum_lost_replies() where body = 'among friends' $$, 'to be deleted');
select results_eq($$ select body from public.forum_lost_replies() $$, array['second'], 'and gone');

-- Reports and moderation
select is(public.report_person(pg_temp.id('a'), 'spam'), 'reported', 'about the person');
select is(public.report_forum_content('thread', pg_temp.thread('For everyone'), 'spam', 'ads'), 'reported', 'and about the conversation');
select is(public.report_forum_content('thread', pg_temp.thread('For everyone'), 'other'), 'reported', 'twice');
select is(public.report_forum_content('thread', gen_random_uuid(), 'spam'), 'not_found', 'not about nothing');
select is(public.report_forum_content('thread', pg_temp.thread('For everyone'), 'boring'), 'invalid_report', 'a known reason');
select is(public.report_forum_content('reply', pg_temp.reply('first'), 'spam'), 'not_found', 'nor about what a block hides');
select pg_temp.sign_in('a');
select is(public.report_forum_content('thread', pg_temp.thread('For everyone'), 'spam'), 'not_found', 'not about oneself');
select throws_ok($$ select public.hide_reported_content(pg_temp.id('a'), pg_temp.open_reports(), 'ads') $$, 'PT403', 'not_staff', 'only staff decide');
select throws_ok($$ select public.show_forum_content('thread', pg_temp.thread('For everyone'), 'x') $$, 'PT403', 'not_staff', 'or undo');

select pg_temp.sign_in('f', 'aal2');
select results_eq($$ select content_kind, content_text from public.reports where reported_id = pg_temp.id('a') order by id $$,
  $$ values (null::text, null::text), ('thread', E'For everyone\n\ntext') $$, 'one of each, with a copy of the text');
create temporary table shown as select pg_temp.open_reports() ids;
select throws_ok($$ select public.close_reports(pg_temp.id('a'), 'hide_content', 'x') $$, 'PT400', 'invalid_decision',
  'never without the reports it is about');
select throws_ok($$ select public.hide_reported_content(pg_temp.id('a'), array[-1], 'x') $$, 'PT404', 'no_open_reports', 'known ones');
-- Somebody reports another conversation while the moderator reads
set local role postgres;
insert into public.forum_threads (author_id, topic, title, body, audience)
values (pg_temp.id('a'), 'travel', 'Not seen yet', 'text', 'everyone');
set local role authenticated;
select pg_temp.sign_in('d');
select is(public.report_forum_content('thread', pg_temp.thread('Not seen yet'), 'other'), 'reported', 'one more');
select pg_temp.sign_in('f', 'aal2');
select is(public.hide_reported_content(pg_temp.id('a'), (select ids from shown), 'ads'), 2, 'hides it');
select is((select hidden from public.forum_thread(pg_temp.thread('Not seen yet'))), false, 'but not what the moderator has not seen');
select results_eq($$ select content_text from public.reports where reported_id = pg_temp.id('a') and status <> 'closed' $$,
  array[E'Not seen yet\n\ntext'], 'whose report stays open');
select throws_ok($$ select public.close_reports(pg_temp.id('a'), 'no_violation', 'fine', shown => (select ids from shown)) $$,
  'PT404', 'no_open_reports', 'no decision covers what was not on the screen');
select is(public.close_reports(pg_temp.id('a'), 'no_violation', 'fine'), 1, 'until it is decided');
set local role postgres;
delete from public.forum_threads where title = 'Not seen yet';
set local role authenticated;
select throws_ok($$ select * from public.forum_thread(pg_temp.thread('For everyone')) $$, 'PT404', 'not_found', 'nobody reads it');
select pg_temp.sign_in('a');
select is((select hidden from public.forum_thread(pg_temp.thread('For everyone'))), true, 'only its author, with a mark');
select throws_ok($$ select public.edit_forum_thread(pg_temp.thread('For everyone'), 'weather', 'Title', 'x') $$,
  'PT404', 'not_found', 'who cannot change it');
select throws_ok($$ select public.add_forum_reply(pg_temp.thread('For everyone'), 'x') $$, 'PT409', 'hidden_by_moderator', 'or go on');
select pg_temp.sign_in('f', 'aal2');
select lives_ok($$ select public.show_forum_content('thread', pg_temp.thread('For everyone'), 'a mistake') $$, 'taken back');
select lives_ok($$ select * from public.forum_thread(pg_temp.thread('For everyone')) $$, 'and there again');
select results_eq($$ select action from public.moderation_actions where target_id = pg_temp.id('a') order by id $$,
  array['close_reports', 'close_reports', 'show_content'], 'all in the log');
select pg_temp.sign_in('b');
select is(public.report_person(pg_temp.id('a'), 'spam'), 'reported', 'about the person again');
select pg_temp.sign_in('f', 'aal2');
select throws_ok($$ select public.hide_reported_content(pg_temp.id('a'), pg_temp.open_reports(), 'x') $$,
  'PT400', 'no_reported_content', 'nothing to hide in a report about the person');

-- A hidden reply can't be answered, not even by its author
set local role postgres;
update public.forum_posts set hidden_at = now() where body = 'first';
set local role authenticated;
select pg_temp.sign_in('c');
select throws_ok($$ select public.add_forum_reply(pg_temp.thread('For everyone'), 'x', pg_temp.reply('first')) $$,
  'PT409', 'hidden_by_moderator', 'nobody else would see it');
set local role postgres;
update public.forum_posts set hidden_at = null where body = 'first';
set local role authenticated;

-- Suspended and banned people
set local role postgres;
update public.user_access set status = 'banned' where user_id = pg_temp.id('c');
set local role authenticated;
select pg_temp.sign_in('c');
select throws_ok($$ select * from public.forum_feed() $$, 'PT403', 'account_not_active', 'a banned person reads nothing');
select throws_ok($$ select public.add_forum_reply(pg_temp.thread('For everyone'), 'x') $$, 'PT403', 'account_not_active', 'and writes nothing');
select pg_temp.sign_in('d');
select is_empty($$ select 1 from public.forum_replies(pg_temp.thread('For everyone')) where body = 'first' $$, 'and is not read');
select pg_temp.sign_in('c');
select lives_ok($$ select public.delete_forum_reply(pg_temp.reply('first')) $$, 'but can delete what they wrote');
select pg_temp.sign_in('d');
select results_eq($$ select body, parent_id from public.forum_replies(pg_temp.thread('For everyone')) order by body $$,
  $$ values ('second', null::uuid), ('third, better', null) $$, 'the replies of others stay');

-- Limits
select pg_temp.sign_in('d');
select lives_ok($$ select public.add_forum_thread('travel', 'Title ' || n, 'text', 'everyone') from generate_series(1, 5) n $$, 'five an hour');
select throws_ok($$ select public.add_forum_thread('travel', 'Title 6', 'text', 'everyone') $$, 'PT429', null, 'not more');

-- Pages
set local role postgres;
insert into public.forum_threads (author_id, topic, title, body, audience, last_activity_at)
select pg_temp.id('d'), 'skyhood', 'Page ' || n, 'text', 'everyone', now() - interval '1 day' from generate_series(1, 25) n;
set local role authenticated;
create temporary table page_one on commit drop as select * from public.forum_feed('all', 'skyhood') with ordinality;
select is((select count(*) from page_one), 20::bigint, 'twenty on a page');
select is((select count(*) from public.forum_feed('all', 'skyhood',
    (select last_activity_at from page_one where ordinality = 20), (select id from page_one where ordinality = 20)) n
  where n.id not in (select id from page_one)), 5::bigint, 'the rest on the next, also at the same moment');

-- Deleted accounts
set local role postgres;
delete from auth.users where id = pg_temp.id('a');
select is_empty($$ select 1 from public.forum_threads where author_id = pg_temp.id('a') $$, 'the account takes its conversations along');
select is_empty($$ select 1 from public.forum_posts where body = 'second' $$, 'with the replies in them');

select * from finish();
rollback;
