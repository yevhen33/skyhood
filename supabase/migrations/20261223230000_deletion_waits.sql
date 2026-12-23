-- For the account function (api/account.ts): an account isn't deleted while moderators still have an
-- open report about it, as the reports would go with the account. The function asks with the secret
-- key and learns only yes or no. Admins don't have to wait: nobody can close a report about them.
create function private.deletion_waits(person uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.reports r
    join public.user_access a on a.user_id = r.reported_id
    where r.reported_id = person and r.status <> 'closed' and a.role <> 'admin'
  );
$$;

create function public.deletion_waits(person uuid)
returns boolean
language sql
stable
set search_path = ''
as $$ select private.deletion_waits(person); $$;

grant execute on function private.deletion_waits(uuid), public.deletion_waits(uuid) to service_role;
