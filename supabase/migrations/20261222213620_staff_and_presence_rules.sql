-- Fixes before accounts open: bans, the last admin, who reported, reports left behind (#220) and
-- how often someone can move a friend's online status.

-- A suspension runs out by itself, so it must not take the place of a ban.
create or replace function private.apply_suspension(person uuid, days integer)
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
  where user_id = person and status <> 'banned';
  if not found then
    raise exception using errcode = 'PT409', message = 'already_banned';
  end if;
  return jsonb_build_object('days', days);
end;
$$;

-- The last admin: only one who can sign in to the panel counts, and a restriction takes an admin
-- away just as a lost role does.
create or replace function private.keep_an_admin()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if old.role = 'admin'
    and (
      tg_op = 'DELETE'
      or new.role <> 'admin'
      or not (new.status = 'active' or (new.status = 'suspended' and new.suspended_until <= now()))
    )
    and not exists (
      select 1 from public.user_access
      where role = 'admin' and user_id <> old.user_id
        and (status = 'active' or (status = 'suspended' and suspended_until <= now()))
      for update
    )
  then
    raise exception using errcode = 'PT409', message = 'last_admin';
  end if;
  return coalesce(new, old);
end;
$$;

drop trigger keep_an_admin on public.user_access;
create trigger keep_an_admin before update of role, status, suspended_until or delete on public.user_access
  for each row execute function private.keep_an_admin();

-- Staff decide by the profile and the notes: they don't learn who reported, and don't see reports
-- about themselves.
revoke select on public.reports from authenticated;
grant select (
  id, reported_id, reason, details, status, created_at,
  assigned_to, decision, decision_reason, closed_by, closed_at
) on public.reports to authenticated;

drop policy "staff read reports" on public.reports;
create policy "staff read reports about others" on public.reports
  for select to authenticated
  using ((select private.is_staff()) and reported_id <> (select auth.uid()));

drop policy "staff read the log" on public.moderation_actions;
create policy "staff read the log" on public.moderation_actions
  for select to authenticated
  using (
    (select private.is_staff())
    and not (
      target_id is not distinct from (select auth.uid()) and action in ('take_reports', 'close_reports')
    )
  );

create or replace function private.staff_overview()
returns table (
  accounts bigint,
  accounts_7_days bigint,
  accounts_30_days bigint,
  active_7_days bigint,
  active_30_days bigint,
  reported_new bigint,
  reported_in_progress bigint,
  restricted bigint,
  -- Messages hold email addresses: their count is for admins, null for moderators.
  new_messages bigint
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  actor public.user_access := private.require_staff();
begin
  return query
  select
    (select count(*) from public.profiles),
    (select count(*) from public.profiles p where p.created_at >= now() - interval '7 days'),
    (select count(*) from public.profiles p where p.created_at >= now() - interval '30 days'),
    (select count(*) from auth.users u where u.last_sign_in_at >= now() - interval '7 days'),
    (select count(*) from auth.users u where u.last_sign_in_at >= now() - interval '30 days'),
    -- People, not reports: the queue shows one row per reported person.
    (select count(distinct r.reported_id) from public.reports r
      where r.status = 'open' and r.reported_id <> actor.user_id),
    (select count(distinct r.reported_id) from public.reports r
      where r.status = 'in_progress' and r.reported_id <> actor.user_id),
    (select count(*) from public.user_access a
      where a.status = 'banned'
        or (a.status = 'suspended' and (a.suspended_until is null or a.suspended_until > now()))),
    case when actor.role = 'admin'
      then (select count(*) from public.contact_messages m where m.status = 'new')
    end;
end;
$$;

create or replace function private.staff_person_summary(person uuid)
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
    -- Null on your own card, and reports about you left out of the reporter's: staff don't learn
    -- that they were reported, or by whom.
    case when person <> actor.user_id
      then (select count(*) from public.reports r where r.reported_id = person)
    end,
    (select count(*) from public.reports r
      where r.reporter_id = person and r.reported_id <> actor.user_id),
    (select count(*) from public.friendships f where f.user_a = person or f.user_b = person),
    u.last_sign_in_at,
    case when actor.role = 'admin' then u.email::text end
  from auth.users u
  where u.id = person;
end;
$$;

-- Whether another staff member is working on the reports about a person. One who left, or is
-- restricted, isn't.
create function private.is_taken_by_other(actor uuid, person uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.reports r
    join public.user_access a on a.user_id = r.assigned_to
    where r.reported_id = person and r.status = 'in_progress' and r.assigned_to <> actor
      and a.role in ('moderator', 'admin')
      and (a.status = 'active' or (a.status = 'suspended' and a.suspended_until <= now()))
  );
$$;

-- An admin can take reports over from anyone, but only by asking for it: a new report about the same
-- person is in the queue without a sign of who has the others. Reports left behind are free to take.
drop function public.take_reports(uuid);
drop function private.take_reports(uuid);
create function private.take_reports(person uuid, take_over boolean)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor public.user_access := private.require_staff();
  taken integer;
begin
  -- Reports about yourself or about someone of your rank or above are for another staff member.
  perform private.lock_target(actor, person);
  perform 1 from public.reports where reported_id = person and status <> 'closed' for update;
  if not (actor.role = 'admin' and coalesce(take_over, false))
    and private.is_taken_by_other(actor.user_id, person)
  then
    raise exception using errcode = 'PT409', message = 'taken_by_someone_else';
  end if;

  update public.reports set status = 'in_progress', assigned_to = actor.user_id
  where reported_id = person and status <> 'closed'
    and (status = 'open' or assigned_to is distinct from actor.user_id);
  get diagnostics taken = row_count;
  if taken = 0 then
    raise exception using errcode = 'PT404', message = 'no_open_reports';
  end if;

  perform private.log_action(actor.user_id, person, 'take_reports', null, jsonb_build_object('count', taken));
  return taken;
end;
$$;

create function public.take_reports(person uuid, take_over boolean default false)
returns integer language sql set search_path = ''
as $$ select private.take_reports(person, take_over); $$;

grant execute on function
  private.take_reports(uuid, boolean),
  public.take_reports(uuid, boolean)
to authenticated;

-- Admins too take reports over before deciding: two people never decide at once by accident.
create or replace function private.close_reports(person uuid, decision text, reason text, days integer default null)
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
  -- Before anything changes, also for "no violation": closing is a decision about the person.
  perform private.lock_target(actor, person);

  perform 1 from public.reports where reported_id = person and status <> 'closed' for update;
  if private.is_taken_by_other(actor.user_id, person) then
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

-- Moving someone to a new channel interrupts their online status for a moment. Only friends listen
-- to each other, so hiding the profile from a stranger moves nobody. Hiding it from the same friend
-- again and again is limited; from any number of friends it is not.
create or replace function private.hide_presence()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if private.are_friends(new.owner_id, new.hidden_from_id) then
    perform private.check_rate_limit(
      new.owner_id, 'hide_from:' || new.hidden_from_id, 5, interval '1 hour'
    );
    perform private.move_presence(new.owner_id);
    perform private.move_presence(new.hidden_from_id);
  end if;
  return new;
end;
$$;

-- Moves only the friends who lose sight of the caller now, not those who had lost it before.
create or replace function private.set_presence(new_presence text, chosen uuid[])
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := private.require_active_user();
  seen_by uuid[];
begin
  if new_presence is null or new_presence not in ('friends', 'chosen', 'nobody') then
    raise exception using errcode = 'PT400', message = 'invalid_presence';
  end if;
  perform private.check_rate_limit(me, 'set_presence_hour', 30, interval '1 hour');
  select array_agg(f.person) into seen_by
  from (
    select case when user_a = me then user_b else user_a end as person
    from public.friendships where me in (user_a, user_b)
  ) f
  where private.shows_presence_to(me, f.person);

  update public.profiles set presence = new_presence where id = me;
  delete from public.presence_chosen where owner_id = me;
  if new_presence = 'chosen' then
    insert into public.presence_chosen (owner_id, friend_id)
    select distinct me, person
    from unnest(coalesce(chosen, '{}')) as person
    where private.are_friends(me, person);
  end if;
  perform private.move_presence(me);
  update public.profiles p set presence_epoch = p.presence_epoch + 1
  where p.id = any (seen_by) and not private.shows_presence_to(me, p.id);
end;
$$;
