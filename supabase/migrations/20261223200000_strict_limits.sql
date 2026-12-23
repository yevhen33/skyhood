-- The second step after count_searches: limits that a failing call can't get around.

-- Requests and reports answer a refusal with its code instead of raising it. An error undoes the whole
-- call, so nothing the call wrote down would stay.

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
    return 'username_required';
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
    return 'person_not_found';
  end if;

  insert into public.friend_requests (from_user, to_user) values (me, person) on conflict do nothing;
  return 'requested';
end;
$$;

-- The type of the answer changes, which `create or replace` can't do.
drop function public.report_person(uuid, text, text);
drop function private.report_person(uuid, text, text);

create function private.report_person(person uuid, reason text, details text)
returns text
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
    return 'person_not_found';
  end if;

  -- A block of its own: only the insert is undone, not the attempt counted above.
  begin
    insert into public.reports (reporter_id, reported_id, reason, details)
    values (me, person, reason, nullif(btrim(details), ''))
    on conflict (reporter_id, reported_id) where status <> 'closed' do nothing;
  exception when check_violation or not_null_violation then
    return 'invalid_report';
  end;
  return 'reported';
end;
$$;

grant execute on function private.report_person(uuid, text, text) to authenticated;

-- json, not text: the API can be asked to cast a text, which fails after the function has run and
-- undoes the count. The app gets the same JSON as before.
create function public.report_person(person uuid, reason text, details text default null)
returns json
language sql
set search_path = ''
as $$ select to_json(private.report_person(person, reason, details)); $$;

drop function public.send_friend_request(uuid);

create function public.send_friend_request(person uuid)
returns json
language sql
set search_path = ''
as $$ select to_json(private.send_friend_request(person)); $$;

grant execute on function public.report_person(uuid, text, text), public.send_friend_request(uuid)
to authenticated;

-- Same as before, but only for a search that count_search has counted.
create or replace function private.search_people(query text)
returns table (id uuid, username text, display_name text, avatar text)
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := private.require_active_user();
  wanted text := private.search_prefix(query);
begin
  -- Nobody can have such a username, so there is nothing to limit.
  if wanted is null then
    return;
  end if;

  -- Uses up one count. Two searches for the same text at once have a row each.
  delete from private.counted_searches c
  where c.id = (
    select waiting.id from private.counted_searches waiting
    where waiting.user_id = me and waiting.prefix = wanted
      and waiting.counted_at > now() - interval '1 minute'
    order by waiting.id limit 1
    for update skip locked
  );
  if not found then
    raise exception using errcode = 'PT409', message = 'search_not_counted';
  end if;

  return query
    select p.id, p.username, p.display_name, p.avatar
    from public.profiles p
    -- "~" sorts after every character a username can have.
    where p.username collate "C" >= wanted
      and p.username collate "C" < wanted || '~'
      and private.can_see_profile(me, p.id)
    order by p.username collate "C"
    limit 10;
end;
$$;
