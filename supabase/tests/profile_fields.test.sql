begin;
-- On a hosted project the CLI signs in with a role of its own, which can't see pgTAP.
set local role postgres;
set local search_path = public, extensions;
create extension if not exists pgtap with schema extensions;
select no_plan();

insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-00000000000a', 'a@example.com', '{"name": "Short"}'),
  ('00000000-0000-0000-0000-00000000000b', 'b@example.com', '{"full_name": "  "}'),
  ('00000000-0000-0000-0000-00000000000c', 'c@example.com', null),
  ('00000000-0000-0000-0000-00000000000d', 'd@example.com',
    json_build_object('full_name', E'\n Олена\t ' || repeat('я', 80))::jsonb),
  ('00000000-0000-0000-0000-00000000000e', 'e@example.com', '{"full_name": {"odd": true}}');

select results_eq(
  'select display_name from public.profiles order by id',
  $$ values ('Short'), (null), (null), ('Олена ' || repeat('я', 44)), ('{"odd": true}') $$,
  'a missing, blank, long or odd name from the provider never blocks the sign-up'
);
select is_empty(
  $$ select p.id from public.profiles p join auth.users u on u.id = p.id
     where to_jsonb(p)::text like '%' || u.email || '%' $$,
  'the email is not copied to the profile'
);

select set_config(
  'request.jwt.claims', '{"sub": "00000000-0000-0000-0000-00000000000a", "role": "authenticated"}', true);
set local role authenticated;

select results_eq(
  $$ update public.profiles set avatar = 'wink-amber', visibility = 'friends' returning id, avatar, visibility $$,
  $$ values ('00000000-0000-0000-0000-00000000000a'::uuid, 'wink-amber', 'friends') $$,
  'a user changes the avatar and visibility of their own profile only'
);
select lives_ok($$ update public.profiles set avatar = null $$, 'a user goes back to initials');
select throws_ok(
  $$ update public.profiles set avatar = 'https://example.com/a.png' $$, '23514', null, 'an avatar is never a link');
select throws_ok(
  $$ update public.profiles set avatar = 'sun' $$, '23514', null, 'only known avatars are saved');
select throws_ok(
  $$ update public.profiles set avatar = 'smile-pink' $$, '23514', null, 'a known character needs a known colour');
select throws_ok(
  $$ update public.profiles set avatar = 'grin-blue' $$, '23514', null, 'a known colour needs a known character');
select throws_ok(
  $$ update public.profiles set avatar = 'sun' $$, '23514', null, 'only known avatars are saved');
select throws_ok(
  $$ update public.profiles set avatar = 'smile-pink' $$, '23514', null, 'a known character needs a known colour');
select throws_ok(
  $$ update public.profiles set avatar = 'grin-blue' $$, '23514', null, 'a known colour needs a known character');
select throws_ok(
  $$ update public.profiles set visibility = 'hidden' $$, '23514', null, 'unknown visibility');
select throws_ok(
  $$ update public.profiles set visibility = null $$, '23502', null, 'visibility is always set');

select * from finish();
rollback;
