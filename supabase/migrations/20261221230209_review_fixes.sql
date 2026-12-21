-- Fixes from the code review (#178).

-- Staff whose suspension has run out are active again, as everywhere else (private.is_active_user).
create or replace function private.is_staff()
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
        and (status = 'active' or (status = 'suspended' and suspended_until <= now()))
    );
$$;

create or replace function private.require_staff()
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
  where user_id = auth.uid() and role in ('moderator', 'admin')
    and (status = 'active' or (status = 'suspended' and suspended_until <= now()));
  if not found then
    raise exception using errcode = 'PT403', message = 'not_staff';
  end if;
  if coalesce(auth.jwt() ->> 'aal', '') <> 'aal2' then
    raise exception using errcode = 'PT403', message = 'second_factor_required';
  end if;
  return me;
end;
$$;

create or replace function private.take_reports(person uuid)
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

create or replace function private.send_friend_request(person uuid)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := private.require_active_user();
begin
  perform private.check_rate_limit(me, 'friend_request_day', 30, interval '1 day');

  if not exists (select 1 from public.profiles p where p.id = me and p.username is not null) then
    raise exception using errcode = 'PT409', message = 'username_required';
  end if;

  perform private.lock_pair(me, person);

  if private.are_friends(me, person) then
    return 'friends';
  end if;

  -- They asked first: that answers both requests, even if their profile is hidden.
  -- A request from someone who has since been suspended or banned waits.
  delete from public.friend_requests
  where from_user = person and to_user = me and private.is_active_user(person);
  if found then
    insert into public.friendships (user_a, user_b) values (least(me, person), greatest(me, person));
    return 'friends';
  end if;

  if not coalesce(private.can_see_profile(me, person), false) then
    raise exception using errcode = 'PT404', message = 'person_not_found';
  end if;

  insert into public.friend_requests (from_user, to_user) values (me, person) on conflict do nothing;
  return 'requested';
end;
$$;

create or replace function private.accept_friend_request(person uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := private.require_active_user();
begin
  perform private.lock_pair(me, person);

  -- my_people hides requests from suspended or banned people; accepting one by id fails the same way.
  delete from public.friend_requests
  where from_user = person and to_user = me and private.is_active_user(person);
  if not found then
    raise exception using errcode = 'PT404', message = 'request_not_found';
  end if;

  insert into public.friendships (user_a, user_b) values (least(me, person), greatest(me, person));
end;
$$;

-- Deleting an account sets these to null; without an index each delete reads the whole table.
create index reports_reporter_idx on public.reports (reporter_id);
create index reports_assigned_idx on public.reports (assigned_to);
create index reports_closed_by_idx on public.reports (closed_by);
