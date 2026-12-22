-- The users section of the admin panel (#171): a person's summary and deleting an account.

-- What staff see about a person beyond the profile. Friends are private (RLS), so they are only
-- counted here. The email goes to admins only: a moderator gets null, not a hidden value.
create function private.staff_person_summary(person uuid)
returns table (
  reports_about bigint,
  reports_by bigint,
  friends bigint,
  last_sign_in_at timestamptz,
  email text
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  actor public.user_access := private.require_staff();
begin
  if not exists (select 1 from public.profiles where id = person) then
    raise exception using errcode = 'PT404', message = 'person_not_found';
  end if;
  return query
  select
    (select count(*) from public.reports r where r.reported_id = person),
    (select count(*) from public.reports r where r.reporter_id = person),
    (select count(*) from public.friendships f where f.user_a = person or f.user_b = person),
    u.last_sign_in_at,
    case when actor.role = 'admin' then u.email::text end
  from auth.users u
  where u.id = person;
end;
$$;

alter table public.moderation_actions
  drop constraint moderation_actions_action_known,
  add constraint moderation_actions_action_known check (
    action in (
      'take_reports', 'close_reports', 'suspend', 'ban', 'lift', 'hide_name', 'set_role',
      'delete_account'
    )
  );

-- An admin deletes someone else's account, as the person could themselves: everything that
-- belongs to it goes (on delete cascade). The log keeps the decision without the person.
create function private.delete_person(person uuid, reason text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor public.user_access := private.require_staff();
  why text := private.clean_reason(reason);
begin
  if actor.role <> 'admin' then
    raise exception using errcode = 'PT403', message = 'not_allowed';
  end if;
  perform private.lock_target(actor, person);
  perform private.log_action(actor.user_id, person, 'delete_account', why);
  delete from auth.users where id = person;
end;
$$;

create function public.staff_person_summary(person uuid)
returns table (
  reports_about bigint,
  reports_by bigint,
  friends bigint,
  last_sign_in_at timestamptz,
  email text
)
language sql stable set search_path = ''
as $$ select * from private.staff_person_summary(person); $$;

create function public.delete_person(person uuid, reason text)
returns void language sql set search_path = ''
as $$ select private.delete_person(person, reason); $$;

grant execute on function
  public.staff_person_summary(uuid),
  public.delete_person(uuid, text)
to authenticated;
grant execute on function
  private.staff_person_summary(uuid),
  private.delete_person(uuid, text)
to authenticated;
