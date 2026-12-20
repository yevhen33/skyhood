-- Finding people, friends, hidden profiles and blocking (#112).
--
-- Tables are read and cleaned up directly, limited by RLS: deleting a row is how a request is
-- declined or cancelled and how a friend, a block or a hidden person is removed. Everything that
-- depends on the other person goes through functions: the ones in public are the API, and call the
-- ones in private, which see all rows and check the caller themselves.

create table public.friend_requests (
  from_user uuid not null references public.profiles (id) on delete cascade,
  to_user uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (from_user, to_user),
  constraint friend_requests_not_self check (from_user <> to_user)
);
create index friend_requests_to_user_idx on public.friend_requests (to_user);

-- One row per pair, the smaller id first.
create table public.friendships (
  user_a uuid not null references public.profiles (id) on delete cascade,
  user_b uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_a, user_b),
  constraint friendships_ordered check (user_a < user_b)
);
create index friendships_user_b_idx on public.friendships (user_b);

create table public.profile_hidden_from (
  owner_id uuid not null references public.profiles (id) on delete cascade,
  hidden_from_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (owner_id, hidden_from_id),
  constraint profile_hidden_from_not_self check (owner_id <> hidden_from_id)
);
create index profile_hidden_from_hidden_idx on public.profile_hidden_from (hidden_from_id);

create table public.blocks (
  blocker_id uuid not null references public.profiles (id) on delete cascade,
  blocked_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id),
  constraint blocks_not_self check (blocker_id <> blocked_id)
);
create index blocks_blocked_idx on public.blocks (blocked_id);

create table private.rate_limits (
  user_id uuid not null references public.profiles (id) on delete cascade,
  action text not null,
  window_start timestamptz not null default now(),
  hits integer not null default 1,
  primary key (user_id, action)
);

-- Byte order, so that a prefix search is an index range.
create index profiles_username_prefix_idx on public.profiles (username collate "C");

alter table public.friend_requests enable row level security;
alter table public.friendships enable row level security;
alter table public.profile_hidden_from enable row level security;
alter table public.blocks enable row level security;
alter table private.rate_limits enable row level security;

grant select, delete on public.friend_requests to authenticated;
grant select, delete on public.friendships to authenticated;
grant select, delete on public.profile_hidden_from to authenticated;
grant insert (owner_id, hidden_from_id) on public.profile_hidden_from to authenticated;
grant select, delete on public.blocks to authenticated;

create policy "read own requests" on public.friend_requests
  for select to authenticated
  using ((select auth.uid()) in (from_user, to_user));
create policy "cancel or decline own requests" on public.friend_requests
  for delete to authenticated
  using ((select auth.uid()) in (from_user, to_user));

create policy "read own friendships" on public.friendships
  for select to authenticated
  using ((select auth.uid()) in (user_a, user_b));
create policy "end own friendships" on public.friendships
  for delete to authenticated
  using ((select auth.uid()) in (user_a, user_b));

create policy "read own hidden list" on public.profile_hidden_from
  for select to authenticated
  using ((select auth.uid()) = owner_id);
create policy "hide own profile" on public.profile_hidden_from
  for insert to authenticated
  with check ((select auth.uid()) = owner_id);
create policy "stop hiding own profile" on public.profile_hidden_from
  for delete to authenticated
  using ((select auth.uid()) = owner_id);

create policy "read own blocks" on public.blocks
  for select to authenticated
  using ((select auth.uid()) = blocker_id);
create policy "remove own blocks" on public.blocks
  for delete to authenticated
  using ((select auth.uid()) = blocker_id);

-- Helpers. Not granted to anyone: only the functions below call them.

create function private.is_active_user(person uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.user_access
    where user_id = person
      and (status = 'active' or (status = 'suspended' and suspended_until <= now()))
  );
$$;

create or replace function private.is_active()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select private.is_active_user((select auth.uid()));
$$;

create function private.are_friends(one uuid, two uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.friendships
    where user_a = least(one, two) and user_b = greatest(one, two)
  );
$$;

create function private.can_see_profile(viewer uuid, owner uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.profiles p
    where p.id = owner
      and p.id <> viewer
      and p.username is not null
      and (
        p.visibility = 'everyone'
        or (p.visibility = 'friends' and private.are_friends(viewer, owner))
      )
      and private.is_active_user(p.id)
      and not exists (
        select 1 from public.profile_hidden_from h
        where h.owner_id = owner and h.hidden_from_id = viewer
      )
      and not exists (
        select 1 from public.blocks b
        where (b.blocker_id = owner and b.blocked_id = viewer)
           or (b.blocker_id = viewer and b.blocked_id = owner)
      )
  );
$$;

-- PTxxx codes become the HTTP status of the Data API's answer.
create function private.require_active_user()
returns uuid
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
begin
  if me is null or not private.is_active_user(me) then
    raise exception using errcode = 'PT403', message = 'account_not_active';
  end if;
  return me;
end;
$$;

create function private.check_rate_limit(person uuid, limited_action text, max_hits integer, period interval)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_hits integer;
begin
  insert into private.rate_limits as l (user_id, action)
  values (person, limited_action)
  on conflict (user_id, action) do update set
    hits = case when l.window_start <= now() - period then 1 else l.hits + 1 end,
    window_start = case when l.window_start <= now() - period then now() else l.window_start end
  returning hits into current_hits;

  if current_hits > max_hits then
    raise exception using errcode = 'PT429', message = 'too_many_requests';
  end if;
end;
$$;

-- Requests, answers and blocks between the same two people wait for each other.
create function private.lock_pair(one uuid, two uuid)
returns void
language sql
security definer
set search_path = ''
as $$
  select pg_advisory_xact_lock(hashtextextended(least(one, two)::text || greatest(one, two)::text, 0));
$$;

create function private.search_people(query text)
returns table (id uuid, username text, display_name text, avatar text)
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := private.require_active_user();
  prefix text := ltrim(lower(btrim(query)), '@');
begin
  -- Counted before anything else. The daily limit is what makes copying the user list slow.
  perform private.check_rate_limit(me, 'search_minute', 30, interval '1 minute');
  perform private.check_rate_limit(me, 'search_day', 500, interval '1 day');

  if prefix is null or prefix !~ '^[a-z0-9_]{3,20}$' then
    return;
  end if;

  return query
    select p.id, p.username, p.display_name, p.avatar
    from public.profiles p
    -- "~" sorts after every character a username can have.
    where p.username collate "C" >= prefix
      and p.username collate "C" < prefix || '~'
      and private.can_see_profile(me, p.id)
    order by p.username collate "C"
    limit 10;
end;
$$;

create function private.send_friend_request(person uuid)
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
  delete from public.friend_requests where from_user = person and to_user = me;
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

create function private.accept_friend_request(person uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := private.require_active_user();
begin
  perform private.lock_pair(me, person);

  delete from public.friend_requests where from_user = person and to_user = me;
  if not found then
    raise exception using errcode = 'PT404', message = 'request_not_found';
  end if;

  insert into public.friendships (user_a, user_b) values (least(me, person), greatest(me, person));
end;
$$;

-- Works for a suspended account too: protecting yourself is never switched off.
create function private.block_person(person uuid)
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
  if person is null or person = me or not exists (select 1 from public.profiles p where p.id = person) then
    raise exception using errcode = 'PT404', message = 'person_not_found';
  end if;

  perform private.lock_pair(me, person);

  insert into public.blocks (blocker_id, blocked_id) values (me, person) on conflict do nothing;
  delete from public.friendships
  where user_a = least(me, person) and user_b = greatest(me, person);
  delete from public.friend_requests
  where (from_user = me and to_user = person) or (from_user = person and to_user = me);
end;
$$;

-- Names of the people the caller already has something to do with, whatever their visibility is.
create function private.my_people()
returns table (
  relation text,
  id uuid,
  username text,
  display_name text,
  avatar text,
  since timestamptz
)
language sql
stable
security definer
set search_path = ''
as $$
  select r.relation, p.id, p.username, p.display_name, p.avatar, r.since
  from (
    select 'friend' as relation, case when f.user_a = auth.uid() then f.user_b else f.user_a end as person, f.created_at as since
    from public.friendships f
    where auth.uid() in (f.user_a, f.user_b)
    union all
    select 'request_received', q.from_user, q.created_at
    from public.friend_requests q
    where q.to_user = auth.uid() and private.is_active_user(q.from_user)
    union all
    select 'request_sent', q.to_user, q.created_at
    from public.friend_requests q
    where q.from_user = auth.uid()
    union all
    select 'blocked', b.blocked_id, b.created_at
    from public.blocks b
    where b.blocker_id = auth.uid()
    union all
    select 'hidden_from', h.hidden_from_id, h.created_at
    from public.profile_hidden_from h
    where h.owner_id = auth.uid()
  ) r
  join public.profiles p on p.id = r.person
  order by r.relation, p.username;
$$;

grant execute on function
  private.search_people(text),
  private.send_friend_request(uuid),
  private.accept_friend_request(uuid),
  private.block_person(uuid),
  private.my_people()
to authenticated;

-- The API

create function public.search_people(query text)
returns table (id uuid, username text, display_name text, avatar text)
language sql
set search_path = ''
as $$ select * from private.search_people(query); $$;

create function public.send_friend_request(person uuid)
returns text
language sql
set search_path = ''
as $$ select private.send_friend_request(person); $$;

create function public.accept_friend_request(person uuid)
returns void
language sql
set search_path = ''
as $$ select private.accept_friend_request(person); $$;

create function public.block_person(person uuid)
returns void
language sql
set search_path = ''
as $$ select private.block_person(person); $$;

create function public.my_people()
returns table (
  relation text,
  id uuid,
  username text,
  display_name text,
  avatar text,
  since timestamptz
)
language sql
stable
set search_path = ''
as $$ select * from private.my_people(); $$;

grant execute on function
  public.search_people(text),
  public.send_friend_request(uuid),
  public.accept_friend_request(uuid),
  public.block_person(uuid),
  public.my_people()
to authenticated;
