-- The contact forms take a limited number of messages, whatever the hosting in front of the function
-- does. For everyone together: the database never learns who sent one. The same numbers as
-- TOTAL_LIMITS in apps/web/src/lib/contactLimit.ts.

create function private.limit_contact_messages()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  -- One at a time, or messages sent together would all see room for one more.
  perform pg_advisory_xact_lock(hashtext('contact_messages_limit'));
  if (select count(*) from public.contact_messages where created_at > now() - interval '1 hour') >= 20
    or (select count(*) from public.contact_messages where created_at > now() - interval '1 day') >= 80
  then
    raise exception using errcode = 'PT429', message = 'too_many_requests';
  end if;
  return new;
end;
$$;

create trigger limit_contact_messages
  before insert on public.contact_messages
  for each row execute function private.limit_contact_messages();
