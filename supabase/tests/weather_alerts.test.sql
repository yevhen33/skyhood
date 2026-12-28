begin;
-- On a hosted project the CLI signs in with a role of its own, which can't see pgTAP.
set local role postgres;
set local search_path = public, extensions;
create extension if not exists pgtap with schema extensions;
select no_plan();

-- a and b: people with warnings. c: banned later.
insert into auth.users (id, email)
select ('00000000-0000-0000-0000-00000000000' || letter)::uuid, letter || '@example.com'
from unnest(array['a', 'b', 'c']) letter;

create function pg_temp.id(letter text) returns uuid language sql immutable as
  $$ select ('00000000-0000-0000-0000-00000000000' || letter)::uuid $$;
create function pg_temp.sign_in(letter text) returns void language sql as $$
  select set_config('request.jwt.claims',
    json_build_object('sub', pg_temp.id(letter), 'role', 'authenticated')::text, true);
$$;
-- Quiet hours that never apply, unless the test says otherwise.
create function pg_temp.save(places jsonb, kinds text[] default '{storm,wind}', zone text default 'Europe/Kyiv')
returns void language sql as $$
  select public.save_weather_alerts(kinds, '00:00', '00:00', zone, 'uk', 'celsius', 'ms', places);
$$;
create function pg_temp.add(address text) returns void language sql as
  $$ select public.add_push_device('https://fcm.googleapis.com/fcm/send/' || address, repeat('p', 87), repeat('a', 22)) $$;
create function pg_temp.city(id int) returns jsonb language sql immutable as
  $$ select jsonb_build_object('id', id, 'name', 'City ' || id, 'latitude', 50.45466, 'longitude', 30.5238) $$;
grant execute on function pg_temp.id(text) to service_role;
grant execute on function pg_temp.id(text), pg_temp.sign_in(text), pg_temp.save(jsonb, text[], text),
  pg_temp.add(text), pg_temp.city(int) to authenticated;

-- Settings.
set local role authenticated;
select pg_temp.sign_in('a');
select throws_ok($$ select pg_temp.add('early') $$, 'PT409', 'alerts_off', 'no device without settings');
select lives_ok($$ select pg_temp.save(jsonb_build_array(pg_temp.city(1), pg_temp.city(2))) $$, 'saves settings');
select results_eq('select place_id, latitude, longitude from alert_places order by 1',
  $$ values (1::bigint, 50.45, 30.52), (2, 50.45, 30.52) $$, 'coordinates are rounded');
select throws_ok($$ select pg_temp.save((select jsonb_agg(pg_temp.city(n)) from generate_series(1, 6) n)) $$,
  'PT400', 'invalid_places', 'five cities at most');
select throws_ok($$ select pg_temp.save(null) $$, 'PT400', 'invalid_places', 'cities have to be a list');
select throws_ok($$ select pg_temp.save('[{"id": 9223372036854775807, "name": "x", "latitude": 1, "longitude": 1}]') $$,
  '23514', null, 'an id that JavaScript would read wrong');
select throws_ok($$ select pg_temp.save('[]', '{snow}') $$, '23514', null, 'known kinds only');
select throws_ok($$ select pg_temp.save('[]', '{storm}', 'Mars/Base') $$, 'PT400', 'invalid_time_zone', 'a real time zone');
select lives_ok($$ select pg_temp.save(jsonb_build_array(pg_temp.city(2), pg_temp.city(2), pg_temp.city(3))) $$,
  'the same city twice is one city');
select results_eq('select place_id from alert_places order by 1', $$ values (2::bigint), (3) $$, 'replaces the cities');

-- Devices.
select lives_ok($$ select pg_temp.add('one') $$, 'adds a device');
select throws_ok(format('select public.add_push_device(%L, repeat(''p'', 87), repeat(''a'', 22))', address),
  '23514', null, 'not to ' || address)
from unnest(array[
  'https://example.com/push', 'http://fcm.googleapis.com/x', 'https://fcm.googleapis.com.example.com/x',
  'https://fcm.googleapis.com@example.com/x', 'https://example.com/.notify.windows.com/x',
  'https://a.b.notify.windows.com/x', 'https://fcm.googleapis.com/x y'
]) address;
select throws_ok($$ select public.add_push_device('https://fcm.googleapis.com/x', 'short', repeat('a', 22)) $$, '23514', null, 'real keys only');
select throws_ok('select p256dh from push_devices', '42501', null, 'the keys can''t be read back');
select lives_ok($$ select pg_temp.add('more' || n) from generate_series(1, 11) n $$, 'adds many devices');
select is((select count(*) from push_devices), 10::bigint, 'and keeps ten');

-- Other people.
select pg_temp.sign_in('b');
select is_empty('select 1 from weather_alerts', 'nobody else sees the settings');
select is_empty('select 1 from alert_places', 'nor the cities');
select is_empty('select endpoint from push_devices', 'nor the devices');
select lives_ok('delete from weather_alerts', 'deleting touches only own rows');
select pg_temp.save(jsonb_build_array(pg_temp.city(7)));
select public.remove_push_device('https://fcm.googleapis.com/fcm/send/more11');
select pg_temp.add('shared');
select pg_temp.sign_in('a');
select isnt_empty($$ select 1 from push_devices where endpoint like '%more11' $$, 'nobody else removes a device');
select pg_temp.add('shared');
select pg_temp.sign_in('b');
select is_empty('select endpoint from push_devices', 'a browser belongs to the last person who signed in');
select pg_temp.add('b');
select throws_ok('insert into weather_alerts select * from weather_alerts', '42501', null, 'no direct writes');
select throws_ok('update alert_places set name = ''x''', '42501', null, 'nor changes');
select throws_ok('select public.list_alert_checks()', '42501', null, 'people can''t list everyone');
select throws_ok($$ select public.claim_alerts('[]') $$, '42501', null, 'nor claim warnings');
select throws_ok($$ select public.finish_alerts('[]', '{}') $$, '42501', null, 'nor delete devices');

set local role anon;
select throws_ok($$ select public.save_weather_alerts('{}', '00:00', '00:00', 'UTC', 'en', 'celsius', 'ms', '[]') $$,
  '42501', null, 'not without an account');

-- The check.
set local role service_role;
select is(jsonb_array_length(public.list_alert_checks()), 2, 'lists both people');
select is(jsonb_array_length(jsonb_path_query_first(public.list_alert_checks(),
  '$[*] ? (@.user_id == "00000000-0000-0000-0000-00000000000b").devices')), 1, 'with their devices');
create function pg_temp.claim(place int) returns int language sql as $$
  select jsonb_array_length(public.claim_alerts(jsonb_build_array(
    jsonb_build_object('user_id', pg_temp.id('b'), 'place_id', place, 'kind', 'storm'))))
$$;
select is(pg_temp.claim(7), 1, 'a new warning is claimed');
select is(pg_temp.claim(7), 0, 'once');
select is(pg_temp.claim(8), 0, 'not for a city that was removed');

set local role postgres;
update private.sent_alerts set claimed_at = now() - interval '1 hour';
select is(pg_temp.claim(7), 1, 'one that wasn''t confirmed is free in the next hour');
select public.finish_alerts(jsonb_build_array(
  jsonb_build_object('user_id', pg_temp.id('b'), 'place_id', 7, 'kind', 'storm')), '{}');
update private.sent_alerts set claimed_at = now() - interval '1 hour';
select is(pg_temp.claim(7), 0, 'a confirmed one is not');
update private.sent_alerts set claimed_at = now() - interval '21 hours';
select is(pg_temp.claim(7), 1, 'until the next day');

-- Another danger of the same day
create function pg_temp.claim_at(start interval) returns int language sql as $$
  select jsonb_array_length(public.claim_alerts(jsonb_build_array(jsonb_build_object(
    'user_id', pg_temp.id('b'), 'place_id', 7, 'kind', 'storm', 'starts_at', now() + start))))
$$;
create function pg_temp.sent(start interval) returns void language sql as $$
  update private.sent_alerts
  set claimed_at = now() - interval '2 hours', starts_at = now() + start, is_confirmed = true;
$$;
select pg_temp.sent('-1 hour');
select is(pg_temp.claim_at('11 hours'), 1, 'a second storm in the evening is announced');
select is(pg_temp.claim_at('11 hours'), 0, 'once');
select pg_temp.sent('5 hours');
select is(pg_temp.claim_at('7 hours'), 0, 'a storm that comes two hours later is the same one');
select is(pg_temp.claim_at('1 hour'), 0, 'and so is one that comes earlier');
select pg_temp.sent('-8 hours');
select is(pg_temp.claim_at('1 hour'), 0, 'a short break does not make another storm');
select is(pg_temp.claim(7), 0, 'nor does one that goes on');
select pg_temp.sent(null);
select is(pg_temp.claim_at('3 hours'), 0, 'one that was already there counts from its warning');
select is(pg_temp.claim_at('11 hours'), 1, 'and another one after it is announced');

set local role authenticated;
select pg_temp.sign_in('b');
select pg_temp.save(jsonb_build_array(pg_temp.city(7), pg_temp.city(9)));
set local role postgres;
select is(pg_temp.claim(7), 0, 'saving the settings doesn''t repeat a warning');
select public.finish_alerts('[]', array(select id from public.push_devices where user_id = pg_temp.id('b')));
select is(jsonb_array_length(public.list_alert_checks()), 1, 'nobody is listed without a device');

-- Quiet hours.
select is(private.is_quiet(f::time, t::time, l::time), quiet, format('%s in %s-%s', l, f, t))
from (values
  ('22:00', '07:00', '21:59', false), ('22:00', '07:00', '22:00', true), ('22:00', '07:00', '03:00', true),
  ('22:00', '07:00', '07:00', false), ('13:00', '15:00', '14:00', true), ('13:00', '15:00', '15:00', false),
  ('00:00', '00:00', '00:00', false)
) v (f, t, l, quiet);
update public.weather_alerts set
  quiet_from = ((now() at time zone 'Pacific/Auckland') - interval '1 hour')::time,
  quiet_to = ((now() at time zone 'Pacific/Auckland') + interval '1 hour')::time,
  time_zone = 'Pacific/Auckland'
where user_id = pg_temp.id('a');
select is(public.list_alert_checks(), '[]', 'quiet hours are by the person''s time zone');
update public.weather_alerts set time_zone = 'UTC' where user_id = pg_temp.id('a');
select is(jsonb_array_length(public.list_alert_checks()), 1, 'and over once it is another time there');
update public.weather_alerts set
  quiet_from = ((now() at time zone 'UTC') + interval '1 hour')::time,
  quiet_to = ((now() at time zone 'UTC') + interval '2 hours')::time
where user_id = pg_temp.id('a');
select ok((public.list_alert_checks() -> 0 ->> 'seconds_until_quiet')::int between 3599 and 3600,
  'says when they begin');
update public.weather_alerts set time_zone = 'Mars/Base' where user_id = pg_temp.id('a');
select is(public.list_alert_checks(), '[]', 'an unknown time zone stops nothing');
update public.weather_alerts set time_zone = 'UTC' where user_id = pg_temp.id('a');

-- The schedule.
select private.request_alert_check();
select is_empty('select 1 from net.http_request_queue', 'nothing is called without the secrets');
select vault.create_secret('https://example.com/api/push-check', 'push_check_url');
select vault.create_secret('test-secret', 'push_check_secret');
select private.request_alert_check();
select results_eq($$ select url, headers ->> 'Authorization' from net.http_request_queue $$,
  $$ values ('https://example.com/api/push-check'::text, 'Bearer test-secret'::text) $$, 'calls the check with its secret');

-- Restricted people.
update public.user_access set status = 'banned' where user_id = pg_temp.id('a');
select is(public.list_alert_checks(), '[]', 'a banned person gets nothing');
set local role authenticated;
select pg_temp.sign_in('a');
select throws_ok($$ select pg_temp.save('[]') $$, 'PT403', 'account_not_active', 'nor changes the settings');
select lives_ok('delete from weather_alerts', 'but can turn the warnings off');

set local role postgres;
select is_empty($$ select 1 from public.push_devices where user_id = pg_temp.id('a') $$, 'which deletes the devices');
select is_empty($$ select 1 from public.alert_places where user_id = pg_temp.id('a') $$, 'and the cities');
delete from auth.users where id = pg_temp.id('b');
select is_empty('select 1 from public.weather_alerts', 'deleting the account deletes the rest');
select is_empty('select 1 from private.sent_alerts', 'and what was sent');

select * from finish();
rollback;
