begin;
-- On a hosted project the CLI signs in with a role of its own, which can't see pgTAP.
set local role postgres;
set local search_path = public, extensions;
create extension if not exists pgtap with schema extensions;
select no_plan();

insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-00000000000a', 'user@example.com', '{"full_name": "Real Name", "role": "admin"}'),
  ('00000000-0000-0000-0000-00000000000b', 'other@example.com', '{}'),
  ('00000000-0000-0000-0000-00000000000c', 'moderator@example.com', '{}'),
  ('00000000-0000-0000-0000-00000000000d', 'admin@example.com', '{}');

-- New account
select results_eq(
  $$ select username, display_name, avatar, visibility from public.profiles
     where id = '00000000-0000-0000-0000-00000000000a' $$,
  $$ values (null::text, 'Real Name', null::text, 'everyone') $$,
  'a new profile starts with the name from the provider and nothing else'
);
select results_eq(
  $$ select role, status from public.user_access where user_id = '00000000-0000-0000-0000-00000000000a' $$,
  $$ values ('user', 'active') $$,
  'a new account is an active user, whatever its metadata says'
);

update public.user_access set role = 'moderator' where user_id = '00000000-0000-0000-0000-00000000000c';
update public.user_access set role = 'admin' where user_id = '00000000-0000-0000-0000-00000000000d';

-- Whole schema: catches tables and functions added later
select is_empty(
  $$ select c.relname from pg_class c
     where c.relnamespace = 'public'::regnamespace and c.relkind in ('r', 'p') and not c.relrowsecurity $$,
  'every public table has RLS'
);
select is_empty(
  $$ select c.relname from pg_class c
     where c.relnamespace = 'public'::regnamespace and c.relkind in ('r', 'p', 'v', 'm')
       and has_any_column_privilege('anon', c.oid, 'select, insert, update') $$,
  'guests have no rights on any table'
);

create table public.later_table (id int);
create function public.later_function() returns int language sql as 'select 1';
select ok(
  not has_table_privilege('authenticated', 'public.later_table', 'select'),
  'a new table is private by default'
);
select ok(
  not has_function_privilege('anon', 'public.later_function()', 'execute')
    and not has_function_privilege('authenticated', 'public.later_function()', 'execute'),
  'a new function is private by default'
);

-- Signs in as a user the way the Data API does.
create function pg_temp.sign_in(user_id uuid) returns void language sql as $$
  select set_config(
    'request.jwt.claims',
    json_build_object('sub', user_id, 'role', 'authenticated')::text,
    true
  );
$$;

-- The same limits for every role: staff work through the server, not through extra rights here.
create function pg_temp.check_limits(who text, me uuid, other uuid) returns setof text
language plpgsql as $$
begin
  perform pg_temp.sign_in(me);
  return next results_eq(
    'select id from public.profiles', format('values (%L::uuid)', me), who || ' reads only their own profile');
  return next results_eq(
    'select user_id from public.user_access', format('values (%L::uuid)', me), who || ' reads only their own role');
  return next is_empty(
    format('update public.profiles set display_name = ''x'' where id = %L returning id', other),
    who || ' cannot change another profile');
  return next throws_ok(
    'update public.user_access set role = ''admin''', '42501', null, who || ' cannot change roles');
  return next throws_ok(
    'update public.user_access set status = ''active''', '42501', null, who || ' cannot change statuses');
  return next throws_ok(
    format('update public.profiles set id = %L', other), '42501', null, who || ' cannot take over another id');
  return next throws_ok(
    'insert into public.profiles (id) values (gen_random_uuid())', '42501', null, who || ' cannot add profiles');
  return next throws_ok(
    'delete from public.profiles', '42501', null, who || ' cannot delete profiles');
  return next throws_ok(
    'select email from auth.users', '42501', null, who || ' cannot read emails');
end;
$$;
grant execute on function pg_temp.sign_in(uuid) to authenticated;
grant execute on function pg_temp.check_limits(text, uuid, uuid) to authenticated;

-- Guest
set local role anon;
select throws_ok('select * from public.profiles', '42501', null, 'a guest cannot read profiles');
select throws_ok('select * from public.user_access', '42501', null, 'a guest cannot read roles');
select throws_ok('select private.is_active()', '42501', null, 'a guest cannot call private functions');

set local role authenticated;
select pg_temp.check_limits('user', '00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000b');
select pg_temp.check_limits('other user', '00000000-0000-0000-0000-00000000000b', '00000000-0000-0000-0000-00000000000a');
select pg_temp.check_limits('moderator', '00000000-0000-0000-0000-00000000000c', '00000000-0000-0000-0000-00000000000a');
select pg_temp.check_limits('admin', '00000000-0000-0000-0000-00000000000d', '00000000-0000-0000-0000-00000000000a');

-- Own profile
select pg_temp.sign_in('00000000-0000-0000-0000-00000000000a');
select results_eq(
  $$ update public.profiles set username = 'sky_fan', display_name = 'Олена' returning username, display_name $$,
  $$ values ('sky_fan', 'Олена') $$,
  'a user changes their own profile'
);
select throws_ok($$ update public.profiles set username = 'Sky Fan' $$, '23514', null, 'invalid username');
select throws_ok($$ update public.profiles set username = 'ab' $$, '23514', null, 'username too short');
select throws_ok($$ update public.profiles set display_name = '  ' $$, '23514', null, 'blank display name');
select pg_temp.sign_in('00000000-0000-0000-0000-00000000000b');
select throws_ok($$ update public.profiles set username = 'sky_fan' $$, '23505', null, 'usernames are unique');

-- Status
set local role postgres;
select throws_ok(
  $$ update public.user_access set status = 'suspended' where user_id = '00000000-0000-0000-0000-00000000000a' $$,
  '23514', null, 'a suspension needs an end date'
);
update public.user_access set status = 'suspended', suspended_until = now() + interval '1 day'
  where user_id = '00000000-0000-0000-0000-00000000000a';
update public.user_access set status = 'banned' where user_id = '00000000-0000-0000-0000-00000000000b';
update public.user_access set status = 'suspended', suspended_until = now() - interval '1 minute'
  where user_id = '00000000-0000-0000-0000-00000000000c';

set local role authenticated;
select pg_temp.sign_in('00000000-0000-0000-0000-00000000000a');
select is_empty(
  $$ update public.profiles set display_name = 'x' returning id $$, 'a suspended user cannot change their profile');
select isnt_empty(
  $$ select status, suspended_until from public.user_access $$, 'a suspended user can see why');
select pg_temp.sign_in('00000000-0000-0000-0000-00000000000b');
select is_empty(
  $$ update public.profiles set display_name = 'x' returning id $$, 'a banned user cannot change their profile');
select pg_temp.sign_in('00000000-0000-0000-0000-00000000000c');
select isnt_empty(
  $$ update public.profiles set display_name = 'x' returning id $$, 'a suspension ends by itself');
set local role postgres;

-- Deleting
delete from auth.users where id = '00000000-0000-0000-0000-00000000000a';
select is_empty(
  $$ select id from public.profiles where id = '00000000-0000-0000-0000-00000000000a'
     union all
     select user_id from public.user_access where user_id = '00000000-0000-0000-0000-00000000000a' $$,
  'deleting an account removes its rows'
);

-- The account function reads only whether an account is restricted, and changes nothing.
select ok(has_column_privilege('service_role', 'public.user_access', 'status', 'select'),
  'the secret key reads the account status');
select ok(not has_column_privilege('service_role', 'public.user_access', 'role', 'select'),
  'but not the role');
select ok(not has_table_privilege('service_role', 'public.user_access', 'insert, update, delete'),
  'and changes nothing');

-- What the sign-in service would write for a new address or a password.
update auth.users set email_change = 'new@example.com', email_change_token_new = 'token', email_change_sent_at = now()
where id = '00000000-0000-0000-0000-00000000000c';
select results_eq(
  $$ select email_change::text, email_change_token_new::text, email_change_sent_at is not null from auth.users
     where id = '00000000-0000-0000-0000-00000000000c' $$, $$ values ('', '', true) $$,
  'a new address is forgotten, and the wait before the next email stays');
insert into auth.identities (user_id, provider, provider_id, identity_data)
values ('00000000-0000-0000-0000-00000000000c', 'email', 'c', '{"sub": "c", "email": "new@example.com"}');
select throws_ok(
  $$ update auth.users set email = 'new@example.com' where id = '00000000-0000-0000-0000-00000000000c' $$,
  'PT403', 'google_sign_in_only', 'nobody can move an account to another address');
select throws_ok(
  $$ update auth.users set email = null where id = '00000000-0000-0000-0000-00000000000c' $$,
  'PT403', 'google_sign_in_only', 'or leave it without one');
select throws_ok(
  $$ update auth.users set encrypted_password = 'hash' where id = '00000000-0000-0000-0000-00000000000c' $$,
  'PT403', 'google_sign_in_only', 'or add a password');
insert into auth.identities (user_id, provider, provider_id, identity_data)
values ('00000000-0000-0000-0000-00000000000c', 'google', 'c', '{"sub": "c", "email": "moved@example.com"}');
select lives_ok(
  $$ update auth.users set email = 'moved@example.com', last_sign_in_at = now()
     where id = '00000000-0000-0000-0000-00000000000c' $$, 'the address of the Google account itself is fine');

select * from finish();
rollback;
