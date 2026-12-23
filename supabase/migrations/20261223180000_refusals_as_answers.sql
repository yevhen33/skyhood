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

-- A search takes two calls. Its answer has rows, and a caller can always make a call that returns rows
-- fail at the end, which undoes everything it wrote. So the count is a call of its own, and the search
-- answers only what has been counted.
create table private.counted_searches (
  user_id uuid not null references public.profiles (id) on delete cascade,
  prefix text not null,
  counted_at timestamptz not null default now(),
  primary key (user_id, prefix)
);
alter table private.counted_searches enable row level security;

create function private.search_prefix(query text)
returns text
language sql
immutable
set search_path = ''
as $$
  select prefix from (select ltrim(lower(btrim(query)), '@') as prefix) as typed
  where prefix ~ '^[a-z0-9_]{3,20}$';
$$;

create function private.count_search(query text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := private.require_active_user();
  wanted text := private.search_prefix(query);
begin
  -- The daily limit is what makes copying the user list slow.
  perform private.check_rate_limit(me, 'search_minute', 30, interval '1 minute');
  perform private.check_rate_limit(me, 'search_day', 500, interval '1 day');

  delete from private.counted_searches c
  where c.user_id = me and c.counted_at <= now() - interval '1 minute';
  if wanted is not null then
    insert into private.counted_searches (user_id, prefix) values (me, wanted)
    on conflict on constraint counted_searches_pkey do update set counted_at = now();
  end if;
end;
$$;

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
  if wanted is null then
    return;
  end if;

  -- Used up, so what someone searched for isn't kept.
  delete from private.counted_searches c
  where c.user_id = me and c.prefix = wanted and c.counted_at > now() - interval '1 minute';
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

create function public.count_search(query text)
returns void
language sql
set search_path = ''
as $$ select private.count_search(query); $$;

grant execute on function private.count_search(text), public.count_search(text) to authenticated;
