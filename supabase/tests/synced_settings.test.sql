begin;
-- On a hosted project the CLI signs in with a role of its own, which can't see pgTAP.
set local role postgres;
set local search_path = public, extensions;
create extension if not exists pgtap with schema extensions;
select no_plan();

-- a and b: people. c: banned later.
insert into auth.users (id, email)
select ('00000000-0000-0000-0000-00000000000' || letter)::uuid, letter || '@example.com'
from unnest(array['a', 'b', 'c']) letter;

create function pg_temp.id(letter text) returns uuid language sql immutable as
  $$ select ('00000000-0000-0000-0000-00000000000' || letter)::uuid $$;
create function pg_temp.sign_in(letter text) returns void language sql as $$
  select set_config('request.jwt.claims',
    json_build_object('sub', pg_temp.id(letter), 'role', 'authenticated')::text, true);
$$;
create function pg_temp.city(id bigint) returns jsonb language sql immutable as $$
  select jsonb_build_object('id', id, 'name', 'City ' || id, 'country', 'Ukraine',
    'latitude', 50.45466, 'longitude', 30.5238)
$$;
create function pg_temp.save(known uuid, places jsonb, temperature text default 'celsius')
returns uuid language sql as $$
  select public.save_synced_settings(known, temperature, 'ms', 'mm', 'mmhg', places);
$$;
create function pg_temp.revision() returns uuid language sql as
  $$ select revision from public.synced_settings $$;
grant execute on function pg_temp.id(text), pg_temp.sign_in(text), pg_temp.city(bigint),
  pg_temp.save(uuid, jsonb, text), pg_temp.revision() to authenticated;

set local role authenticated;
select pg_temp.sign_in('a');
select throws_ok($$ select pg_temp.save(gen_random_uuid(), '[]') $$, 'PT409', 'changed_elsewhere',
  'a device can''t bring a deleted copy back');
select lives_ok($$ select pg_temp.save(null, jsonb_build_array(pg_temp.city(2), pg_temp.city(1))) $$, 'the first copy');
select results_eq('select place_id, latitude from synced_places order by position',
  $$ values (2::bigint, 50.45466), (1, 50.45466) $$, 'keeps the order');
select throws_ok($$ select pg_temp.save(null, '[]') $$, 'PT409', 'changed_elsewhere', 'a second first copy');
select throws_ok($$ select pg_temp.save(gen_random_uuid(), '[]') $$, 'PT409', 'changed_elsewhere', 'an old revision');
select is((select count(*) from synced_places), 2::bigint, 'a refused change changes nothing');
create temp table before as select copy_id, revision from synced_settings;
select is(pg_temp.save(pg_temp.revision(), jsonb_build_array(pg_temp.city(3)), 'fahrenheit'), (select copy_id from before),
  'returns the id of the copy, which stays');
select isnt(pg_temp.revision(), (select revision from before), 'the revision is new');
select results_eq('select place_id from synced_places', $$ values (3::bigint) $$, 'replaces the cities');
select is((select temperature_unit from synced_settings), 'fahrenheit', 'and the units');

select throws_ok($$ select pg_temp.save(pg_temp.revision(), (select jsonb_agg(pg_temp.city(n)) from generate_series(1, 13) n)) $$,
  'PT400', 'invalid_places', 'twelve cities at most');
select throws_ok($$ select pg_temp.save(pg_temp.revision(), null) $$, 'PT400', 'invalid_places', 'cities have to be a list');
select throws_ok($$ select pg_temp.save(pg_temp.revision(), jsonb_build_array(pg_temp.city(1), pg_temp.city(1))) $$,
  '23505', null, 'a city once');
select throws_ok($$ select pg_temp.save(pg_temp.revision(), jsonb_build_array(pg_temp.city(9223372036854775807))) $$,
  '23514', null, 'an id that JavaScript would read wrong');
select throws_ok($$ select pg_temp.save(pg_temp.revision(), jsonb_build_array(pg_temp.city(1) || '{"name": " "}')) $$,
  '23514', null, 'a city has a name');
select throws_ok($$ select pg_temp.save(pg_temp.revision(), jsonb_build_array(pg_temp.city(1) || jsonb_build_object('region', repeat('x', 101)))) $$,
  '23514', null, 'no long texts');
select throws_ok($$ select pg_temp.save(pg_temp.revision(), '[]', 'kelvin') $$, '23514', null, 'known units only');

-- Other people.
select pg_temp.sign_in('b');
select is_empty('select 1 from synced_settings', 'nobody else sees the units');
select is_empty('select 1 from synced_places', 'nor the cities');
select lives_ok('delete from synced_settings', 'deleting touches only own rows');
select lives_ok($$ select pg_temp.save(null, jsonb_build_array(pg_temp.city(3))) $$, 'two people can have one city');
select throws_ok('insert into synced_settings select * from synced_settings', '42501', null, 'no direct writes');
select throws_ok('update synced_settings set wind_unit = ''mph''', '42501', null, 'nor changes');
select throws_ok('delete from synced_places', '42501', null, 'nor of the cities');
select throws_ok('insert into synced_places select * from synced_places', '42501', null, 'nor new ones');

set local role anon;
select throws_ok('select 1 from synced_places', '42501', null, 'guests see nothing');
select throws_ok($$ select public.save_synced_settings(null, 'celsius', 'ms', 'mm', 'hpa', '[]') $$,
  '42501', null, 'nor save');

-- A banned person can delete the copy, not change it.
set local role authenticated;
select pg_temp.sign_in('c');
select pg_temp.save(null, jsonb_build_array(pg_temp.city(5)));
set local role postgres;
update public.user_access set status = 'banned' where user_id = pg_temp.id('c');
set local role authenticated;
select throws_ok($$ select pg_temp.save(pg_temp.revision(), '[]') $$, 'PT403', 'account_not_active', 'no changes while banned');
select lives_ok('delete from synced_settings', 'deletes the copy');
select is_empty('select 1 from synced_places', 'and the cities with it');

-- Deleting the account.
set local role postgres;
select isnt_empty($$ select 1 from synced_places where user_id = pg_temp.id('a') $$, 'the others are untouched');
delete from auth.users where id = pg_temp.id('a');
select is_empty($$ select 1 from synced_places where user_id = pg_temp.id('a') $$, 'an account takes its copy along');

select * from finish();
rollback;
