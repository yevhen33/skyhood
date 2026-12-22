-- Messages from the contact forms (#174), readable by admins in the panel. api/contact.ts stores
-- them with the secret key. They hold an email address, so moderators don't see them, and they are
-- deleted 90 days after arrival unless an admin keeps one; a kept message stays until deleted.

create table public.contact_messages (
  id bigint generated always as identity primary key,
  kind text not null
    constraint contact_messages_kind_known check (kind in ('feedback', 'idea')),
  name text not null
    constraint contact_messages_name_length check (char_length(name) between 2 and 100),
  -- The feedback form asks for an email and a rating; the idea form for neither.
  email text
    constraint contact_messages_email_length check (char_length(email) between 3 and 254),
  rating text
    constraint contact_messages_rating_known check (rating in ('very-good', 'good', 'bad', 'very-bad')),
  body text
    constraint contact_messages_body_length check (char_length(body) between 1 and 2000),
  status text not null default 'new'
    constraint contact_messages_status_known check (status in ('new', 'read', 'archived')),
  kept boolean not null default false,
  created_at timestamptz not null default now(),
  constraint contact_messages_fields_of_kind check (
    case kind
      when 'feedback' then email is not null and rating is not null
      else email is null and rating is null and body is not null
    end
  )
);

-- The panel lists one status at a time, newest first; the cleanup looks for old ones.
create index contact_messages_status_idx on public.contact_messages (status, created_at desc);
create index contact_messages_created_at_idx on public.contact_messages (created_at) where not kept;

alter table public.contact_messages enable row level security;

create function private.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select private.is_staff() and exists (
    select 1 from public.user_access where user_id = (select auth.uid()) and role = 'admin'
  );
$$;

grant execute on function private.is_admin() to authenticated;
grant select on public.contact_messages to authenticated;
grant insert (kind, name, email, rating, body) on public.contact_messages to service_role;

create policy "admins read contact messages" on public.contact_messages
  for select to authenticated
  using ((select private.is_admin()));

create function private.require_admin()
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  actor public.user_access := private.require_staff();
begin
  if actor.role <> 'admin' then
    raise exception using errcode = 'PT403', message = 'not_allowed';
  end if;
end;
$$;

create function private.update_contact_message(message bigint, new_status text, keep boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.require_admin();
  if new_status is not null and new_status not in ('new', 'read', 'archived') then
    raise exception using errcode = 'PT400', message = 'invalid_status';
  end if;
  update public.contact_messages
  set status = coalesce(new_status, status), kept = coalesce(keep, kept)
  where id = message;
  if not found then
    raise exception using errcode = 'PT404', message = 'message_not_found';
  end if;
end;
$$;

create function private.delete_contact_message(message bigint)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.require_admin();
  delete from public.contact_messages where id = message;
  if not found then
    raise exception using errcode = 'PT404', message = 'message_not_found';
  end if;
end;
$$;

-- Run by pg_cron, never through the API.
create function private.delete_old_contact_messages()
returns integer
language sql
security definer
set search_path = ''
as $$
  with deleted as (
    delete from public.contact_messages
    where not kept and created_at < now() - interval '90 days'
    returning 1
  )
  select count(*)::integer from deleted;
$$;

create function public.set_contact_message_status(message bigint, status text)
returns void language sql set search_path = ''
as $$ select private.update_contact_message(message, status, null); $$;

create function public.keep_contact_message(message bigint, keep boolean)
returns void language sql set search_path = ''
as $$ select private.update_contact_message(message, null, keep); $$;

create function public.delete_contact_message(message bigint)
returns void language sql set search_path = ''
as $$ select private.delete_contact_message(message); $$;

grant execute on function
  public.set_contact_message_status(bigint, text),
  public.keep_contact_message(bigint, boolean),
  public.delete_contact_message(bigint),
  private.update_contact_message(bigint, text, boolean),
  private.delete_contact_message(bigint),
  private.require_admin()
to authenticated;

create extension if not exists pg_cron;

select cron.schedule(
  'delete-old-contact-messages',
  '17 3 * * *',
  'select private.delete_old_contact_messages()'
);
