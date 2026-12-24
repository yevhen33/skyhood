begin;
-- On a hosted project the CLI signs in with a role of its own, which can't see pgTAP.
set local role postgres;
set local search_path = public, extensions;
create extension if not exists pgtap with schema extensions;
select no_plan();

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
grant execute on function pg_temp.id(text), pg_temp.sign_in(text, text) to authenticated;

-- Storing: only the server's secret key

set local role service_role;
select lives_ok($$
  insert into public.contact_messages (kind, name, email, rating, body)
  values ('feedback', 'Marina', 'marina@example.com', 'good', 'Fast forecasts'),
         ('feedback', 'Petro', 'petro@example.com', 'bad', null),
         ('idea', 'Oleg', null, null, 'A widget for the home screen')
$$, 'the contact function stores messages');
select throws_ok($$ insert into public.contact_messages (kind, name, body) values ('feedback', 'No Email', 'hi') $$,
  '23514', null, 'feedback needs an email and a rating');
select throws_ok($$ insert into public.contact_messages (kind, name, email, body) values ('idea', 'Oleg', 'o@example.com', 'x') $$,
  '23514', null, 'an idea has no email');
select throws_ok($$ insert into public.contact_messages (kind, name, body, status, kept) values ('idea', 'Oleg', 'x', 'read', true) $$,
  '42501', null, 'but sets no status or keep');
select throws_ok($$ select * from public.contact_messages $$, '42501', null, 'and reads nothing back');
set local role postgres;

set local role anon;
select throws_ok($$ insert into public.contact_messages (kind, name, body) values ('idea', 'Bot', 'spam') $$,
  '42501', null, 'guests cannot store messages past the function');
select throws_ok($$ select * from public.contact_messages $$, '42501', null, 'or read them');
set local role postgres;

-- Reading: admins with a second factor

set local role authenticated;
select pg_temp.sign_in('u');
select is_empty($$ select * from public.contact_messages $$, 'users read nothing');
select throws_ok($$ insert into public.contact_messages (kind, name, body) values ('idea', 'Me', 'hi') $$,
  '42501', null, 'and write nothing');
select pg_temp.sign_in('m');
select is_empty($$ select * from public.contact_messages $$, 'moderators read nothing');
select throws_ok($$ select public.set_contact_message_status(1, 'read') $$, 'PT403', 'not_allowed',
  'or change anything');
select pg_temp.sign_in('a', 'aal1');
select is_empty($$ select * from public.contact_messages $$, 'admins without a second factor read nothing');
select pg_temp.sign_in('a');
select results_eq($$ select count(*)::int from public.contact_messages where status = 'new' $$, array[3],
  'admins read every message');

-- Handling

select id as feedback from public.contact_messages where name = 'Marina' \gset
select lives_ok(format($$ select public.set_contact_message_status(%s, 'read') $$, :'feedback'), 'marked read');
select throws_ok(format($$ select public.set_contact_message_status(%s, 'spam') $$, :'feedback'), 'PT400',
  'invalid_status', 'unknown status refused');
select throws_ok($$ select public.set_contact_message_status(-1, 'read') $$, 'PT404', 'message_not_found',
  'unknown message refused');
select lives_ok(format($$ select public.keep_contact_message(%s, true) $$, :'feedback'), 'kept');
select results_eq(format($$ select status, kept from public.contact_messages where id = %s $$, :'feedback'),
  $$ values ('read', true) $$, 'status and keep are separate');
select throws_ok($$ update public.contact_messages set status = 'archived' $$, '42501', null,
  'no direct updates');
select throws_ok($$ select private.delete_old_contact_messages() $$, '42501', null,
  'nobody runs the cleanup through the API');

-- The cleanup after 90 days

set local role postgres;
update public.contact_messages set created_at = now() - interval '91 days';
select results_eq($$ select private.delete_old_contact_messages() $$, array[2],
  'old messages are deleted');
select results_eq($$ select name from public.contact_messages $$, array['Marina'], 'except a kept one');
select isnt_empty($$ select 1 from cron.job where jobname = 'delete-old-contact-messages' $$,
  'the cleanup runs every day');

set local role authenticated;
select pg_temp.sign_in('a');
select lives_ok(format($$ select public.delete_contact_message(%s) $$, :'feedback'), 'an admin deletes a kept one');
select is_empty($$ select * from public.contact_messages $$, 'and it is gone');

-- The limit for everyone together

set local role postgres;
delete from public.contact_messages;
set local role service_role;
select lives_ok($$
  insert into public.contact_messages (kind, name, body)
  select 'idea', 'Oleg', 'x' from generate_series(1, 20)
$$, '20 messages an hour are stored');
select throws_ok($$ insert into public.contact_messages (kind, name, body) values ('idea', 'Oleg', 'x') $$,
  'PT429', 'too_many_requests', 'the next one is refused');
set local role postgres;
update public.contact_messages set created_at = now() - interval '2 hours';
insert into public.contact_messages (kind, name, body)
select 'idea', 'Oleg', 'x' from generate_series(1, 20);
update public.contact_messages set created_at = now() - interval '2 hours';
insert into public.contact_messages (kind, name, body)
select 'idea', 'Oleg', 'x' from generate_series(1, 20);
update public.contact_messages set created_at = now() - interval '2 hours';
insert into public.contact_messages (kind, name, body)
select 'idea', 'Oleg', 'x' from generate_series(1, 20);
update public.contact_messages set created_at = now() - interval '2 hours';
set local role service_role;
select throws_ok($$ insert into public.contact_messages (kind, name, body) values ('idea', 'Oleg', 'x') $$,
  'PT429', 'too_many_requests', 'and so is the 81st of a day');
set local role postgres;
update public.contact_messages set created_at = now() - interval '25 hours';
set local role service_role;
select lives_ok($$ insert into public.contact_messages (kind, name, body) values ('idea', 'Oleg', 'x') $$,
  'a day later there is room again');
set local role postgres;

select * from finish();
rollback;
