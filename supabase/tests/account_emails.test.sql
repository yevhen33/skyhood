begin;
-- On a hosted project the CLI signs in with a role of its own, which can't see pgTAP.
set local role postgres;
set local search_path = public, extensions;
create extension if not exists pgtap with schema extensions;
select no_plan();

-- a and b: active. c: banned after agreeing. d: banned.
insert into auth.users (id, email)
select ('00000000-0000-0000-0000-00000000000' || letter)::uuid, letter || '@example.com'
from unnest(array['a', 'b', 'c', 'd']) letter;

create function pg_temp.id(letter text) returns uuid language sql immutable as
  $$ select ('00000000-0000-0000-0000-00000000000' || letter)::uuid $$;
create function pg_temp.sign_in(letter text) returns void language sql as $$
  select set_config('request.jwt.claims',
    json_build_object('sub', pg_temp.id(letter), 'role', 'authenticated')::text, true);
$$;
grant execute on function pg_temp.id(text), pg_temp.sign_in(text) to authenticated, service_role;

insert into public.newsletter_consents (user_id, language) values (pg_temp.id('c'), 'uk');
update public.user_access set status = 'banned' where user_id in (pg_temp.id('c'), pg_temp.id('d'));

set local role anon;
select throws_ok('select user_id from newsletter_consents', '42501', null, 'guests see no consents');

set local role authenticated;
select pg_temp.sign_in('a');
select is_empty('select user_id from newsletter_consents', 'nobody has agreed by default');
select lives_ok($$ insert into newsletter_consents (language) values ('ru') $$, 'a agrees');
select results_eq('select user_id, language, agreed_at from newsletter_consents',
  $$ values (pg_temp.id('a'), 'ru', now()) $$, 'and sees only their own consent, with its date');
select throws_ok($$ insert into newsletter_consents (language) values ('ru') $$, '23505', null,
  'one consent per person');
select throws_ok($$ update newsletter_consents set language = 'en' $$, '42501', null,
  'a consent is never rewritten');

select pg_temp.sign_in('b');
select throws_ok(
  $$ insert into newsletter_consents (user_id, language) values (pg_temp.id('a'), 'en') $$,
  '42501', null, 'nobody agrees for someone else');
select throws_ok(
  $$ insert into newsletter_consents (language, agreed_at) values ('en', '2020-01-01') $$,
  '42501', null, 'or chooses the date');
select throws_ok($$ insert into newsletter_consents (language) values ('xx') $$, '23514', null,
  'only languages of the app');
delete from newsletter_consents;
select throws_ok('select * from welcome_emails', '42501', null, 'welcome emails are for the server');

select pg_temp.sign_in('d');
select throws_ok($$ insert into newsletter_consents (language) values ('en') $$, '42501', null,
  'a banned person cannot agree');
select pg_temp.sign_in('c');
delete from newsletter_consents;
select is_empty('select user_id from newsletter_consents', 'but can withdraw');

select pg_temp.sign_in('a');
select isnt_empty('select user_id from newsletter_consents', 'others cannot withdraw it');

set local role service_role;
select lives_ok($$ insert into welcome_emails (user_id) values (pg_temp.id('a')) $$, 'the server claims');
select throws_ok($$ insert into welcome_emails (user_id) values (pg_temp.id('a')) $$, '23505', null,
  'only once');
select lives_ok($$ delete from welcome_emails where user_id = pg_temp.id('a') $$, 'and releases');

set local role postgres;
delete from auth.users where id = pg_temp.id('a');
select is_empty('select user_id from newsletter_consents', 'the consent goes with the account');

select * from finish();
rollback;
