begin;
-- On a hosted project the CLI signs in with a role of its own, which can't see pgTAP.
set local role postgres;
set local search_path = public, extensions;
create extension if not exists pgtap with schema extensions;
select no_plan();

-- Whatever the database holds: rolled back at the end.
delete from public.news_posts;
delete from public.news_feeds;
delete from public.news_sections;

-- a: admin; m: moderator; u: user.
create function pg_temp.id(name text) returns uuid language sql immutable as $$
  select ('00000000-0000-0000-0000-0000000000' || lpad(to_hex(ascii(name)), 2, '0'))::uuid
$$;
insert into auth.users (id, email)
select pg_temp.id(name), name || '@example.com' from unnest(array['a', 'm', 'u']) name;
update public.user_access set role = 'admin' where user_id = pg_temp.id('a');
update public.user_access set role = 'moderator' where user_id = pg_temp.id('m');

create function pg_temp.sign_in(name text, aal text default 'aal2') returns void language sql as $$
  select set_config('request.jwt.claims',
    json_build_object('sub', pg_temp.id(name), 'role', 'authenticated', 'aal', aal)::text, true);
$$;
create function pg_temp.post(title text) returns bigint language sql as $$
  select id from public.news_posts where title_en = title
$$;
grant execute on function pg_temp.id(text), pg_temp.sign_in(text, text), pg_temp.post(text) to authenticated;

-- Only admins ---------------------------------------------------------------------------------------

set local role authenticated;
select pg_temp.sign_in('m');
select throws_ok($$ select public.save_news_section('App', 'Застосунок', 'Приложение') $$, 'PT403', 'not_allowed',
  'a moderator opens no sections');
select throws_ok($$ select public.save_news_post('app', '{a,b,c}', '{a,b,c}') $$, 'PT403', 'not_allowed', 'writes no news');
select throws_ok($$ select public.add_news_feed('app', 'Site', 'https://example.com/rss', 'https://example.com/terms') $$,
  'PT403', 'not_allowed', 'and adds no feeds');
select pg_temp.sign_in('a', 'aal1');
select throws_ok($$ select public.save_news_section('App', 'Застосунок', 'Приложение') $$, 'PT403', 'second_factor_required',
  'an admin needs the second factor');
select throws_ok($$ insert into public.news_sections (slug, name_en, name_uk, name_ru) values ('x', 'xx', 'xx', 'xx') $$,
  '42501', null, 'nobody writes into the table');

-- Sections ------------------------------------------------------------------------------------------

select pg_temp.sign_in('a');
select throws_ok($$ select public.save_news_section('App', ' ', 'Приложение') $$, 'PT400', 'invalid_section_names',
  'a name in every language');
select lives_ok($$ select public.save_news_section('About the app', 'Про застосунок', 'О приложении') $$, 'opened');
select throws_ok($$ select public.save_news_section('about the APP', 'Інше', 'Другое') $$, 'PT409', 'section_exists',
  'no two with one name');
select lives_ok($$ select public.save_news_section('Events', 'Події', 'События') $$, 'another');
select results_eq($$ select slug from public.news_sections order by slug $$, array['about-the-app', 'events'],
  'with an address from the English name');
select lives_ok($$ select public.save_news_section('Updates', 'Оновлення', 'Обновления', 'about-the-app') $$, 'renamed');
select results_eq($$ select name_ru from public.news_sections where slug = 'about-the-app' $$, array['Обновления'],
  'and keeps its address');
select throws_ok($$ select public.save_news_section('Xx', 'Xx', 'Xx', 'nope') $$, 'PT404', 'section_not_found', 'unknown');

-- News ----------------------------------------------------------------------------------------------

select lives_ok($$ select public.save_news_post('about-the-app', '{ Forum ,Форум,Форум}', '{Opened,Відкрито,Открыт}',
  ' https://skyhood.app/forum ') $$, 'published');
select throws_ok($$ select public.save_news_post('about-the-app', '{a,b}', '{a,b,c}') $$, 'PT400', 'invalid_post',
  'three titles');
select throws_ok($$ select public.save_news_post('about-the-app', '{a,b," "}', '{a,b,c}') $$, 'PT400', 'invalid_post',
  'none of them empty');
select throws_ok($$ select public.save_news_post('about-the-app', '{a,b,c}', array['a', 'b', repeat('x', 601)]) $$, 'PT400',
  'invalid_post', 'a text is short');
select throws_ok($$ select public.save_news_post('about-the-app', '{a,b,c}', '{a,b,c}', 'javascript:alert(1)') $$, 'PT400',
  'invalid_link', 'only https links');
select throws_ok($$ select public.save_news_post('nope', '{a,b,c}', '{a,b,c}') $$, 'PT404', 'section_not_found',
  'in a section that is there');
select lives_ok($$ select public.save_news_post('about-the-app', '{Forum is here,Форум,Форум}', '{Opened,Відкрито,Открыт}',
  null, pg_temp.post('Forum')) $$, 'changed');
select throws_ok($$ select public.save_news_post('events', '{a,b,c}', '{a,b,c}', null, 0) $$, 'PT404', 'post_not_found',
  'nothing to change');

-- Feeds ---------------------------------------------------------------------------------------------

select lives_ok($$ select public.add_news_feed('events', 'Example', 'https://example.com/rss.xml', 'https://example.com/terms') $$,
  'added');
select results_eq($$ select reason from public.moderation_actions where action = 'add_feed' and actor_id = pg_temp.id('a') $$,
  array['example.com'], 'the log has the site, not the address: it can hold a key');
select throws_ok($$ select public.add_news_feed('events', 'Twice', 'https://example.com/rss.xml', 'https://example.com/terms') $$,
  'PT409', 'feed_exists', 'once');
select throws_ok(format($$ select public.add_news_feed('events', 'Bad', %L, 'https://example.com/terms') $$, address),
  'PT400', 'invalid_link', address)
from unnest(array[
  'http://example.com/rss', 'https://localhost/rss', 'https://127.0.0.1/rss', 'https://169.254.169.254/latest',
  'https://example.com:8080/rss', 'https://me:secret@example.com/rss', 'https://[::1]/rss', 'https://example.com'
]) address;
select throws_ok($$ select public.add_news_feed('events', 'No terms', 'https://example.org/rss', '') $$, 'PT400', 'invalid_link',
  'with the terms of the site');
select lives_ok(format($$ select public.add_news_feed('events', 'Site %s', 'https://example%s.com/', 'https://example.com/terms') $$, n, n),
  'feed ' || n) from generate_series(2, 10) n;
select throws_ok($$ select public.add_news_feed('events', 'Too many', 'https://example11.com/', 'https://example.com/terms') $$,
  'PT409', 'too_many_feeds', 'no more than ten');

-- What everyone reads --------------------------------------------------------------------------------

set local role anon;
select set_config('request.jwt.claims', '', true);
select is(public.public_news() -> 'sections' -> 0 -> 'names' ->> 'uk', 'Оновлення', 'the names');
select is(public.public_news() -> 'posts' -> 0 -> 'titles' ->> 'en', 'Forum is here', 'the news');
select ok(not public.public_news() ? 'feeds', 'but not the addresses of feeds, which can hold a key');
select throws_ok($$ select public.news_feeds_to_read() $$, '42501', null, 'nor from their own function');
select throws_ok($$ select * from public.news_posts $$, '42501', null, 'not from the table');
select throws_ok($$ select public.remove_news_post(1, 'x') $$, '42501', null, 'and nothing to change');

set local role authenticated;
select pg_temp.sign_in('m');
select is_empty($$ select 1 from public.news_posts $$, 'the table is for admins');
select throws_ok($$ select public.news_feeds_to_read() $$, '42501', null, 'the addresses are for the server');
set local role service_role;
select is(jsonb_array_length(public.news_feeds_to_read()), 10, 'which reads them all');
set local role authenticated;
select pg_temp.sign_in('a');
select throws_ok($$ select public.close_news_section('about-the-app', true, ' ') $$, 'PT400', 'reason_required', 'with a reason');
select lives_ok($$ select public.close_news_section('about-the-app', true, 'old') $$, 'closed');
select is(jsonb_array_length(public.public_news() -> 'posts'), 0, 'its news are gone from the site');
select throws_ok($$ select public.close_news_section('about-the-app', true, 'old') $$, 'PT404', 'section_not_found', 'once');
select lives_ok($$ select public.close_news_section('about-the-app', false, 'back') $$, 'open again');
select lives_ok($$ select public.remove_news_post(pg_temp.post('Forum is here'), 'wrong') $$, 'removed');
select throws_ok($$ select public.remove_news_post(0, 'wrong') $$, 'PT404', 'post_not_found', 'unknown news');
select lives_ok($$ select public.remove_news_feed((select id from public.news_feeds where name = 'Example'), 'silent') $$, 'feed removed');
select throws_ok($$ select public.remove_news_feed(0, 'x') $$, 'PT404', 'feed_not_found', 'unknown feed');

-- A busy section leaves room for a quiet one.
select public.save_news_post('events', '{Quiet,b,c}', '{a,b,c}');
reset role;
update public.news_posts set created_at = now() - interval '1 year';
insert into public.news_posts (section, title_en, title_uk, title_ru, body_en, body_uk, body_ru)
select 'about-the-app', 'n' || n, 'b', 'c', 'a', 'b', 'c' from generate_series(1, 30) n;
select is(jsonb_array_length(public.public_news() -> 'posts'), 20, 'no more than twenty');
select ok(public.public_news() -> 'posts' @> '[{"section": "events"}]', 'the quiet section is among them');

-- Even beside many busy ones.
insert into public.news_sections (slug, name_en, name_uk, name_ru)
select 's' || n, 'S' || n, 'S' || n, 'S' || n from generate_series(1, 25) n;
insert into public.news_posts (section, title_en, title_uk, title_ru, body_en, body_uk, body_ru)
select 's' || n, 'a', 'b', 'c', 'a', 'b', 'c' from generate_series(1, 25) n, generate_series(1, 3);
select is((select count(distinct post ->> 'section')::integer from jsonb_array_elements(public.public_news() -> 'posts') post),
  27, 'every section with news is among them');

select results_eq($$ select distinct action from public.moderation_actions where actor_id = pg_temp.id('a') order by 1 $$,
  array['add_feed', 'close_news_section', 'edit_post', 'open_news_section', 'publish_post', 'remove_feed', 'remove_post',
    'rename_news_section', 'reopen_news_section'], 'every change is in the log');

select * from finish();
rollback;
