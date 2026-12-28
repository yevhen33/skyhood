begin;
-- On a hosted project the CLI signs in with a role of its own, which can't see pgTAP.
set local role postgres;
set local search_path = public, extensions;
create extension if not exists pgtap with schema extensions;
select no_plan();

-- a: admin. m: moderator. u, v, w: users.
create function pg_temp.id(name text) returns uuid language sql immutable as $$
  select ('00000000-0000-0000-0000-0000000000' || lpad(to_hex(ascii(name)), 2, '0'))::uuid
$$;
insert into auth.users (id, email)
select pg_temp.id(name), name || '@example.com' from unnest(array['a', 'm', 'u', 'v', 'w']) name;
update public.user_access set role = 'admin' where user_id = pg_temp.id('a');
update public.user_access set role = 'moderator' where user_id = pg_temp.id('m');
create function pg_temp.sign_in(name text, aal text default 'aal2') returns void language sql as $$
  select set_config('request.jwt.claims',
    json_build_object('sub', pg_temp.id(name), 'role', 'authenticated', 'aal', aal)::text, true);
$$;
create function pg_temp.texts(word text) returns jsonb language sql immutable as $$
  select jsonb_object_agg(lang, jsonb_build_object('subject', word || ' ' || lang, 'body', 'Text ' || lang))
  from unnest(array['en', 'uk', 'ru']) lang;
$$;
-- Claims as the server does and keeps the answer.
create temp table claimed (item jsonb);
create function pg_temp.claim(batch integer) returns integer language plpgsql as $$
begin
  delete from claimed;
  insert into claimed select jsonb_array_elements(public.claim_emails(batch));
  return (select count(*) from claimed);
end;
$$;
create function pg_temp.finish() returns void language sql as
  $$ select public.finish_emails((select array_agg((item ->> 'id')::uuid) from claimed)) $$;
grant all on claimed to service_role;
grant execute on function pg_temp.id(text), pg_temp.sign_in(text, text), pg_temp.texts(text)
  to authenticated, service_role;
grant execute on function pg_temp.claim(integer), pg_temp.finish() to service_role;

insert into public.welcome_emails (user_id, language) values (pg_temp.id('u'), 'uk');

-- Who may do what
set local role authenticated;
select pg_temp.sign_in('u', 'aal1');
select throws_ok('select public.claim_emails(1)', '42501', null, 'only the server claims emails');
select throws_ok($$ select public.finish_emails('{}') $$, '42501', null, 'and finishes them');
select throws_ok($$ select public.unsubscribe_newsletter(gen_random_uuid()) $$, '42501', null,
  'and unsubscribes by token');
select throws_ok($$ select public.save_newsletter(pg_temp.texts('x')) $$, 'PT403', 'not_staff',
  'a user writes no news');
select throws_ok('select * from private.unsubscribe_keys', '42501', null, 'nobody reads the keys');
select throws_ok('select * from private.account_notices', '42501', null, 'or the queue');
select pg_temp.sign_in('m');
select throws_ok($$ select public.start_newsletter(pg_temp.texts('x')) $$, 'PT403', 'not_allowed',
  'nor does a moderator');
select throws_ok('select public.count_subscribers()', 'PT403', 'not_allowed', 'or count subscribers');
select pg_temp.sign_in('a', 'aal1');
select throws_ok($$ select public.test_newsletter(pg_temp.texts('x')) $$, 'PT403',
  'second_factor_required', 'an admin needs the second factor');

-- Decisions of staff
select pg_temp.sign_in('m');
select public.suspend_person(pg_temp.id('u'), 7, 'secret note');
select public.ban_person(pg_temp.id('v'), 'secret note');
select public.suspend_person(pg_temp.id('w'), 1, 'secret note');
select public.lift_restriction(pg_temp.id('w'), 'a mistake');
set local role service_role;
select is(pg_temp.claim(10), 2, 'a suspension and a ban wait; a lifted one does not');
select results_eq($$ select item ->> 'kind', item ->> 'email', item ->> 'language' from claimed order by 1 desc $$,
  $$ values ('suspended', 'u@example.com', 'uk'), ('banned', 'v@example.com', 'en') $$,
  'with the address and the language of the person');
select ok(not exists (select 1 from claimed where item::text like '%secret%'),
  'without what staff wrote for the log');
select is(pg_temp.claim(10), 0, 'claimed only once');
set local role postgres;
update private.account_notices set claimed_at = now() - interval '16 minutes';
set local role service_role;
select is(pg_temp.claim(10), 2, 'free again when the sender stopped');
select is(pg_temp.claim(10), 0, 'not at once');
set local role postgres;
update private.account_notices set claimed_at = now() - interval '16 minutes';
set local role service_role;
select is(pg_temp.claim(10), 0, 'and later after a second failure');
set local role postgres;
update private.account_notices set claimed_at = now() - interval '61 minutes';
set local role service_role;
select is(pg_temp.claim(10), 2, 'in an hour');
select pg_temp.finish();
set local role postgres;
select is_empty('select * from private.account_notices', 'sent ones are deleted');
update public.user_access set role = role;
select is_empty('select * from private.account_notices', 'other changes send nothing');

set local role authenticated;
select pg_temp.sign_in('m');
select public.lift_restriction(pg_temp.id('u'), 'over');
select public.suspend_person(pg_temp.id('u'), 1, 'again');
set local role postgres;
update public.user_access set suspended_until = now() - interval '1 minute' where user_id = pg_temp.id('u');
set local role service_role;
select is(pg_temp.claim(10), 0, 'a suspension that is over is not announced');

set local role authenticated;
select pg_temp.sign_in('a');
select public.delete_person(pg_temp.id('v'), 'secret note');
set local role service_role;
select is(pg_temp.claim(10), 1, 'a deleted account is announced');
select results_eq($$ select item ->> 'kind', item ->> 'email' from claimed $$,
  $$ values ('removed', 'v@example.com') $$, 'to its last address');
set local role postgres;
update private.account_notices set created_at = now() - interval '25 hours', attempts = 5;
select private.request_emails();
select is_empty('select * from private.account_notices', 'which is forgotten after a day, even when nothing can be sent');

-- News
set local role authenticated;
select throws_ok($$ select public.save_newsletter('{"en": {"subject": "a", "body": "b"}}') $$, 'PT400',
  'invalid_newsletter', 'every language is needed');
select lives_ok($$ select public.save_newsletter(pg_temp.texts('First')) $$, 'a draft');
select lives_ok($$ select public.save_newsletter(pg_temp.texts('News')) $$, 'is saved again');
select results_eq('select count(*)::int from public.newsletters', array[1], 'as the same one');
select throws_ok($$ select public.start_newsletter(pg_temp.texts('News')) $$, 'PT409', 'test_first',
  'nothing goes out without a test');
select public.test_newsletter(pg_temp.texts('News'));
select throws_ok($$ select public.start_newsletter(pg_temp.texts('News')) $$, 'PT409', 'test_first',
  'that has arrived');
set local role service_role;
select is(pg_temp.claim(10), 3, 'the test comes in every language');
select ok((select bool_and(item ->> 'email' = 'a@example.com' and item -> 'token' = 'null') from claimed),
  'only to the admin');
select pg_temp.finish();
set local role authenticated;
select throws_ok($$ select public.start_newsletter(pg_temp.texts('Other')) $$, 'PT409', 'test_first',
  'other texts need another test');
select public.save_newsletter(pg_temp.texts('Other'));
select public.save_newsletter(pg_temp.texts('News'));
select throws_ok($$ select public.start_newsletter(pg_temp.texts('News')) $$, 'PT409', 'test_first',
  'also after a change that was undone');
select public.test_newsletter(pg_temp.texts('News'));
set local role service_role;
select pg_temp.claim(10);
set local role authenticated;
select public.save_newsletter(pg_temp.texts('Other'));
set local role service_role;
select pg_temp.finish();
set local role authenticated;
select throws_ok($$ select public.start_newsletter(pg_temp.texts('Other')) $$, 'PT409', 'test_first',
  'a change while the test is on its way needs a new one');
select public.test_newsletter(pg_temp.texts('News'));
set local role service_role;
select pg_temp.claim(10);
select pg_temp.finish();
set local role authenticated;
select throws_ok($$ select public.start_newsletter(pg_temp.texts('News')) $$, 'PT409', 'no_subscribers',
  'without subscribers nothing starts');

set local role postgres;
insert into public.newsletter_consents (user_id, language) values
  (pg_temp.id('u'), 'uk'), (pg_temp.id('w'), 'ru'), (pg_temp.id('m'), 'en');
set local role authenticated;
select is(public.count_subscribers(), 3, 'an admin sees how many agreed');
select is(public.start_newsletter(pg_temp.texts('News')), 3, 'and starts');
select throws_ok($$ select public.start_newsletter(pg_temp.texts('News')) $$, 'PT409', 'test_first',
  'the same one does not start twice');

set local role postgres;
delete from public.newsletter_consents where user_id = pg_temp.id('m');
select is_empty(format('select * from private.newsletter_deliveries where user_id = %L', pg_temp.id('m')),
  'withdrawing forgets the person');
update public.user_access set status = 'banned' where user_id = pg_temp.id('w');
delete from private.account_notices;
set local role service_role;
select is(pg_temp.claim(10), 1, 'only people who agree and are not blocked get it');
select results_eq($$ select item ->> 'email', item ->> 'subject', item ->> 'body' from claimed $$,
  $$ values ('u@example.com', 'News uk', 'Text uk') $$, 'in their language');
select pg_temp.finish();
select pg_temp.finish();
set local role postgres;
select results_eq('select recipients, sent from public.newsletters where started_at is not null',
  $$ values (2, 1) $$, 'counted once, without the one who left');
delete from public.newsletter_consents where user_id = pg_temp.id('u');
insert into public.newsletter_consents (user_id, language) values (pg_temp.id('u'), 'uk');
select public.unsubscribe_newsletter((select (item ->> 'token')::uuid from claimed));
select is_empty(format('select * from public.newsletter_consents where user_id = %L', pg_temp.id('u')),
  'the key of an email unsubscribes, also from a consent given later');

-- The daily limit
insert into auth.users (id, email)
select ('00000000-0000-0000-0001-' || lpad(n::text, 12, '0'))::uuid, 'p' || n || '@example.com'
from generate_series(1, 60) n;
insert into public.newsletter_consents (user_id, language)
select id, 'en' from auth.users where id::text like '00000000-0000-0000-0001-%';
insert into private.newsletter_deliveries (newsletter_id, user_id, language)
select (select max(id) from public.newsletters where started_at is not null), id, 'en'
from auth.users where id::text like '00000000-0000-0000-0001-%';
set local role service_role;
-- One of the 50 went to u, whose row is gone with the consent.
select is(pg_temp.claim(100), 50, 'at most 50 a day');
select is(pg_temp.claim(100), 0, 'the rest wait for tomorrow');
set local role postgres;
update private.newsletter_deliveries set claimed_at = now() - interval '16 minutes' where sent_at is null
  and claimed_at is not null;
set local role service_role;
select is(pg_temp.claim(100), 50, 'but unconfirmed ones are tried again the same day');

select * from finish();
rollback;
