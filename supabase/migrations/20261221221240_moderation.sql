-- Moderation (#168): staff functions, the report workflow and a log of every decision.
-- The admin app (#169) calls these functions with the staff member's own session, never with the secret key.

-- Staff rank: a moderator acts on users, an admin on users and moderators.
create function private.access_rank(role text)
returns integer
language sql
immutable
set search_path = ''
as $$
  select case role when 'admin' then 2 when 'moderator' then 1 else 0 end;
$$;

-- Staff must have signed in with a second factor: a stolen password alone opens nothing.
create function private.is_staff()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((select auth.jwt()) ->> 'aal', '') = 'aal2'
    and exists (
      select 1
      from public.user_access
      where user_id = (select auth.uid())
        and role in ('moderator', 'admin')
        and status = 'active'
    );
$$;

grant execute on function private.is_staff() to authenticated;

create function private.require_staff()
returns public.user_access
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  me public.user_access;
begin
  select * into me from public.user_access
  where user_id = auth.uid() and role in ('moderator', 'admin') and status = 'active';
  if not found then
    raise exception using errcode = 'PT403', message = 'not_staff';
  end if;
  if coalesce(auth.jwt() ->> 'aal', '') <> 'aal2' then
    raise exception using errcode = 'PT403', message = 'second_factor_required';
  end if;
  return me;
end;
$$;

-- Locks the person's row, so that two staff members can't decide about them at the same time.
create function private.lock_target(actor public.user_access, person uuid)
returns public.user_access
language plpgsql
security definer
set search_path = ''
as $$
declare
  target public.user_access;
begin
  select * into target from public.user_access where user_id = person for update;
  if not found then
    raise exception using errcode = 'PT404', message = 'person_not_found';
  end if;
  if person = actor.user_id then
    raise exception using errcode = 'PT403', message = 'not_yourself';
  end if;
  if private.access_rank(actor.role) <= private.access_rank(target.role) then
    raise exception using errcode = 'PT403', message = 'not_allowed';
  end if;
  return target;
end;
$$;

create function private.clean_reason(reason text)
returns text
language plpgsql
immutable
set search_path = ''
as $$
begin
  reason := nullif(btrim(reason), '');
  if reason is null then
    raise exception using errcode = 'PT400', message = 'reason_required';
  end if;
  return reason;
end;
$$;

-- The log

create table public.moderation_actions (
  id bigint generated always as identity primary key,
  -- Ids only, kept without the person if an account is deleted: the decision still happened.
  actor_id uuid references public.profiles (id) on delete set null,
  target_id uuid references public.profiles (id) on delete set null,
  action text not null
    constraint moderation_actions_action_known check (
      action in ('take_reports', 'close_reports', 'suspend', 'ban', 'lift', 'hide_name', 'set_role')
    ),
  details jsonb not null default '{}',
  reason text
    constraint moderation_actions_reason_length
      check (reason = btrim(reason) and char_length(reason) between 1 and 500),
  created_at timestamptz not null default now(),
  constraint moderation_actions_decision_has_reason check (action = 'take_reports' or reason is not null)
);

create index moderation_actions_target_idx on public.moderation_actions (target_id, created_at desc);
create index moderation_actions_actor_idx on public.moderation_actions (actor_id, created_at desc);
create index moderation_actions_created_idx on public.moderation_actions (created_at desc);

-- Not even the database owner rewrites history; the only change allowed is forgetting a deleted account.
create function private.keep_log_unchanged()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'UPDATE'
    and (new.actor_id is not distinct from old.actor_id or new.actor_id is null)
    and (new.target_id is not distinct from old.target_id or new.target_id is null)
    and (new.id, new.action, new.details, new.reason, new.created_at)
      is not distinct from (old.id, old.action, old.details, old.reason, old.created_at)
  then
    return new;
  end if;
  raise exception using errcode = 'PT403', message = 'log_is_read_only';
end;
$$;

create trigger keep_log_unchanged before update or delete on public.moderation_actions
  for each row execute function private.keep_log_unchanged();

alter table public.moderation_actions enable row level security;
grant select on public.moderation_actions to authenticated;

create policy "staff read the log" on public.moderation_actions
  for select to authenticated
  using ((select private.is_staff()));

create function private.log_action(actor uuid, target uuid, action text, reason text, details jsonb default '{}')
returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.moderation_actions (actor_id, target_id, action, reason, details)
  values (actor, target, action, reason, details);
$$;

-- The report workflow

alter table public.reports
  add column assigned_to uuid references public.profiles (id) on delete set null,
  add column decision text
    constraint reports_decision_known check (decision in ('no_violation', 'hide_name', 'suspend', 'ban')),
  add column decision_reason text
    constraint reports_decision_reason_length
      check (decision_reason = btrim(decision_reason) and char_length(decision_reason) between 1 and 500),
  add column closed_by uuid references public.profiles (id) on delete set null,
  add column closed_at timestamptz,
  add constraint reports_closed_has_decision
    check ((status = 'closed') = (decision is not null and closed_at is not null));

-- One report per pair until a moderator closes it, also while it is in progress.
drop index public.reports_one_open_idx;
create unique index reports_one_unresolved_idx on public.reports (reporter_id, reported_id)
  where status <> 'closed';
create index reports_queue_idx on public.reports (status, created_at);

create or replace function private.report_person(person uuid, reason text, details text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
begin
  if me is null then
    raise exception using errcode = 'PT403', message = 'account_not_active';
  end if;
  perform private.check_rate_limit(me, 'report_day', 10, interval '1 day');

  if person is null or person = me or not exists (select 1 from public.profiles p where p.id = person) then
    raise exception using errcode = 'PT404', message = 'person_not_found';
  end if;

  insert into public.reports (reporter_id, reported_id, reason, details)
  values (me, person, reason, nullif(btrim(details), ''))
  on conflict (reporter_id, reported_id) where status <> 'closed' do nothing;
end;
$$;

-- Staff read what they decide about. The email stays in Auth: admins get it from the server (#171).
grant select on public.reports to authenticated;

create policy "staff read reports" on public.reports
  for select to authenticated
  using ((select private.is_staff()));

-- One policy per table and action: Postgres would run each of several for every row.
drop policy "read own access" on public.user_access;
create policy "read own access, staff read all" on public.user_access
  for select to authenticated
  using ((select auth.uid()) = user_id or (select private.is_staff()));

drop policy "read own profile" on public.profiles;
create policy "read own profile, staff read all" on public.profiles
  for select to authenticated
  using ((select auth.uid()) = id or (select private.is_staff()));

-- The last admin

-- Covers role changes and deleted accounts alike. Locking the other admins' rows makes two admins
-- who remove each other at the same time wait for one another, so one of them fails.
create function private.keep_an_admin()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if old.role = 'admin' and (tg_op = 'DELETE' or new.role <> 'admin') and not exists (
    select 1 from public.user_access
    where role = 'admin' and user_id <> old.user_id
    for update
  ) then
    raise exception using errcode = 'PT409', message = 'last_admin';
  end if;
  return coalesce(new, old);
end;
$$;

create trigger keep_an_admin before update of role or delete on public.user_access
  for each row execute function private.keep_an_admin();

-- Effects, without checks or the log: the functions below do those

create function private.apply_suspension(person uuid, days integer)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
begin
  if days is null or days not in (1, 7, 30) then
    raise exception using errcode = 'PT400', message = 'invalid_days';
  end if;
  update public.user_access
  set status = 'suspended', suspended_until = now() + make_interval(days => days)
  where user_id = person;
  return jsonb_build_object('days', days);
end;
$$;

create function private.apply_ban(person uuid)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.user_access set status = 'banned', suspended_until = null where user_id = person;
$$;

-- The person sees initials and their username until they choose a new name.
create function private.apply_hidden_name(person uuid)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.profiles set display_name = null where id = person;
$$;

-- Staff functions

create function private.suspend_person(person uuid, days integer, reason text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor public.user_access := private.require_staff();
  why text := private.clean_reason(reason);
begin
  perform private.lock_target(actor, person);
  perform private.log_action(actor.user_id, person, 'suspend', why, private.apply_suspension(person, days));
end;
$$;

create function private.ban_person(person uuid, reason text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor public.user_access := private.require_staff();
  why text := private.clean_reason(reason);
begin
  perform private.lock_target(actor, person);
  perform private.apply_ban(person);
  perform private.log_action(actor.user_id, person, 'ban', why);
end;
$$;

create function private.lift_restriction(person uuid, reason text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor public.user_access := private.require_staff();
  why text := private.clean_reason(reason);
  target public.user_access := private.lock_target(actor, person);
begin
  if target.status = 'active' then
    raise exception using errcode = 'PT409', message = 'nothing_to_lift';
  end if;
  update public.user_access set status = 'active', suspended_until = null where user_id = person;
  perform private.log_action(actor.user_id, person, 'lift', why,
    jsonb_build_object('was', target.status, 'until', target.suspended_until));
end;
$$;

create function private.hide_name(person uuid, reason text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor public.user_access := private.require_staff();
  why text := private.clean_reason(reason);
begin
  perform private.lock_target(actor, person);
  perform private.apply_hidden_name(person);
  perform private.log_action(actor.user_id, person, 'hide_name', why);
end;
$$;

-- Admins only. Any admin may change another admin's role; nobody changes their own.
create function private.set_role(person uuid, new_role text, reason text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor public.user_access := private.require_staff();
  why text := private.clean_reason(reason);
  target public.user_access;
begin
  if actor.role <> 'admin' then
    raise exception using errcode = 'PT403', message = 'not_allowed';
  end if;
  if new_role is null or new_role not in ('user', 'moderator', 'admin') then
    raise exception using errcode = 'PT400', message = 'invalid_role';
  end if;
  if person = actor.user_id then
    raise exception using errcode = 'PT403', message = 'not_yourself';
  end if;
  select * into target from public.user_access where user_id = person for update;
  if not found then
    raise exception using errcode = 'PT404', message = 'person_not_found';
  end if;
  if target.role = new_role then
    raise exception using errcode = 'PT409', message = 'role_unchanged';
  end if;
  update public.user_access set role = new_role where user_id = person;
  perform private.log_action(actor.user_id, person, 'set_role', why,
    jsonb_build_object('from', target.role, 'to', new_role));
end;
$$;

-- Takes every open report about a person: the queue shows them as one row.
create function private.take_reports(person uuid)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor public.user_access := private.require_staff();
  taken integer;
begin
  perform 1 from public.reports where reported_id = person and status <> 'closed' for update;
  if exists (
    select 1 from public.reports
    where reported_id = person and status = 'in_progress' and assigned_to <> actor.user_id
  ) then
    raise exception using errcode = 'PT409', message = 'taken_by_someone_else';
  end if;

  update public.reports set status = 'in_progress', assigned_to = actor.user_id
  where reported_id = person and status = 'open';
  get diagnostics taken = row_count;
  if taken = 0 then
    raise exception using errcode = 'PT404', message = 'no_open_reports';
  end if;

  perform private.log_action(actor.user_id, person, 'take_reports', null, jsonb_build_object('count', taken));
  return taken;
end;
$$;

-- Closes every unresolved report about a person with one decision, and applies it.
create function private.close_reports(person uuid, decision text, reason text, days integer default null)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor public.user_access := private.require_staff();
  why text := private.clean_reason(reason);
  details jsonb := jsonb_build_object('decision', decision);
  closed integer;
begin
  if decision is null or decision not in ('no_violation', 'hide_name', 'suspend', 'ban') then
    raise exception using errcode = 'PT400', message = 'invalid_decision';
  end if;

  perform 1 from public.reports where reported_id = person and status <> 'closed' for update;
  if exists (
    select 1 from public.reports
    where reported_id = person and status = 'in_progress' and assigned_to <> actor.user_id
  ) then
    raise exception using errcode = 'PT409', message = 'taken_by_someone_else';
  end if;

  update public.reports
  set status = 'closed', decision = close_reports.decision, decision_reason = why,
    closed_by = actor.user_id, closed_at = now()
  where reported_id = person and status <> 'closed';
  get diagnostics closed = row_count;
  if closed = 0 then
    raise exception using errcode = 'PT404', message = 'no_open_reports';
  end if;

  if decision <> 'no_violation' then
    perform private.lock_target(actor, person);
  end if;
  case decision
    when 'suspend' then details := details || private.apply_suspension(person, days);
    when 'ban' then perform private.apply_ban(person);
    when 'hide_name' then perform private.apply_hidden_name(person);
    else null;
  end case;

  perform private.log_action(actor.user_id, person, 'close_reports', why, details || jsonb_build_object('count', closed));
  return closed;
end;
$$;

grant execute on function
  private.suspend_person(uuid, integer, text),
  private.ban_person(uuid, text),
  private.lift_restriction(uuid, text),
  private.hide_name(uuid, text),
  private.set_role(uuid, text, text),
  private.take_reports(uuid),
  private.close_reports(uuid, text, text, integer)
to authenticated;

-- The API: thin wrappers in the exposed schema, like the app's own functions.

create function public.suspend_person(person uuid, days integer, reason text)
returns void language sql set search_path = ''
as $$ select private.suspend_person(person, days, reason); $$;

create function public.ban_person(person uuid, reason text)
returns void language sql set search_path = ''
as $$ select private.ban_person(person, reason); $$;

create function public.lift_restriction(person uuid, reason text)
returns void language sql set search_path = ''
as $$ select private.lift_restriction(person, reason); $$;

create function public.hide_name(person uuid, reason text)
returns void language sql set search_path = ''
as $$ select private.hide_name(person, reason); $$;

create function public.set_role(person uuid, new_role text, reason text)
returns void language sql set search_path = ''
as $$ select private.set_role(person, new_role, reason); $$;

create function public.take_reports(person uuid)
returns integer language sql set search_path = ''
as $$ select private.take_reports(person); $$;

create function public.close_reports(person uuid, decision text, reason text, days integer default null)
returns integer language sql set search_path = ''
as $$ select private.close_reports(person, decision, reason, days); $$;

grant execute on function
  public.suspend_person(uuid, integer, text),
  public.ban_person(uuid, text),
  public.lift_restriction(uuid, text),
  public.hide_name(uuid, text),
  public.set_role(uuid, text, text),
  public.take_reports(uuid),
  public.close_reports(uuid, text, text, integer)
to authenticated;
