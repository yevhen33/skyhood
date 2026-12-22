-- Online status of friends (#143). Presence goes through Supabase Realtime on one private channel per
-- person, "presence:<id>:<epoch>": the person tracks there, and the friends allowed to see it listen.
-- Nothing about being online is stored, so there is no "last seen". These rules decide who may join.
--
-- Realtime checks the policies only when a client joins and when its token is refreshed, so taking
-- the right away from someone moves the person to a new channel: the epoch goes up, the old channel
-- is left empty, and only those still allowed may join the new one.

alter table public.profiles
  add column presence text not null default 'friends'
    constraint profiles_presence_known check (presence in ('friends', 'chosen', 'nobody')),
  add column presence_epoch integer not null default 0;

-- The friends who see the status when presence is 'chosen'.
create table public.presence_chosen (
  owner_id uuid not null references public.profiles (id) on delete cascade,
  friend_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (owner_id, friend_id),
  constraint presence_chosen_not_self check (owner_id <> friend_id)
);
create index presence_chosen_friend_idx on public.presence_chosen (friend_id);

alter table public.presence_chosen enable row level security;
grant select on public.presence_chosen to authenticated;
-- Changed only through set_presence(), which checks the friendship.
create policy "read own chosen friends" on public.presence_chosen
  for select to authenticated
  using ((select auth.uid()) = owner_id);

-- Moves a person to a new channel, leaving whoever listened to the old one behind.
create function private.move_presence(person uuid)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.profiles set presence_epoch = presence_epoch + 1 where id = person;
$$;

-- A friendship that ends (unfriending or blocking) takes its choices with it, so a new one starts
-- from the default, and neither side keeps listening to the other.
create function private.end_presence_friendship()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from public.presence_chosen
  where (owner_id = old.user_a and friend_id = old.user_b)
     or (owner_id = old.user_b and friend_id = old.user_a);
  perform private.move_presence(old.user_a);
  perform private.move_presence(old.user_b);
  return old;
end;
$$;

create trigger friendships_end_presence
  after delete on public.friendships
  for each row execute function private.end_presence_friendship();

-- Moves a person and all their friends: whoever the person listened to, or who listened to them.
create function private.move_presence_with_friends(person uuid)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.profiles p set presence_epoch = p.presence_epoch + 1
  where p.id = person
     or exists (
       select 1 from public.friendships f
       where (f.user_a = person and f.user_b = p.id) or (f.user_b = person and f.user_a = p.id)
     );
$$;

-- Hiding the profile from someone hides the status both ways.
create function private.hide_presence()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.move_presence(new.owner_id);
  perform private.move_presence(new.hidden_from_id);
  return new;
end;
$$;

create trigger profile_hidden_from_hide_presence
  after insert on public.profile_hidden_from
  for each row execute function private.hide_presence();

-- A suspended or banned person stops being shown, and stops seeing others, at once.
create function private.restrict_presence()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not private.is_active_user(new.user_id) then
    perform private.move_presence_with_friends(new.user_id);
  end if;
  return new;
end;
$$;

create trigger user_access_restrict_presence
  after update of status, suspended_until on public.user_access
  for each row execute function private.restrict_presence();

-- Whether `owner` lets `viewer` see that they are online, by the owner's side of the rules alone.
create function private.shows_presence_to(owner uuid, viewer uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select owner <> viewer
    and private.are_friends(owner, viewer)
    and private.is_active_user(owner)
    and exists (
      select 1 from public.profiles p
      where p.id = owner
        and (
          p.presence = 'friends'
          or (p.presence = 'chosen' and exists (
            select 1 from public.presence_chosen c where c.owner_id = owner and c.friend_id = viewer
          ))
        )
    )
    and not exists (
      select 1 from public.profile_hidden_from h where h.owner_id = owner and h.hidden_from_id = viewer
    )
    and not exists (
      select 1 from public.blocks b
      where (b.blocker_id = owner and b.blocked_id = viewer)
         or (b.blocker_id = viewer and b.blocked_id = owner)
    );
$$;

-- Both ways, as in messengers: whoever hides their status from someone doesn't see theirs.
create function private.can_see_presence(viewer uuid, owner uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select private.shows_presence_to(owner, viewer) and private.shows_presence_to(viewer, owner);
$$;

-- The current channel of a person.
create function private.presence_topic(person uuid)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select 'presence:' || p.id || ':' || p.presence_epoch from public.profiles p where p.id = person;
$$;

-- The person whose current channel a Realtime topic is; null for an old one or any other topic.
create function private.presence_topic_owner(topic text)
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select p.id
  from (
    -- CASE, not AND: the casts must never see a topic that failed the pattern.
    select
      case when t.is_presence then substr(topic, 10, 36)::uuid end as owner,
      case when t.is_presence then substr(topic, 47)::integer end as epoch
    from (
      select coalesce(
        topic ~ '^presence:[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}:[0-9]{1,9}$',
        false
      ) as is_presence
    ) t
  ) c
  join public.profiles p on p.id = c.owner and p.presence_epoch = c.epoch;
$$;

-- For the policies on realtime.messages: they run as the caller, so these need execute grants.
create function private.may_listen_to_presence(topic text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    (select auth.uid()) = private.presence_topic_owner(topic)
      or private.can_see_presence((select auth.uid()), private.presence_topic_owner(topic)),
    false
  );
$$;

create function private.may_track_presence(topic text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    (select auth.uid()) = private.presence_topic_owner(topic)
      and private.is_active_user((select auth.uid()))
      and exists (
        select 1 from public.profiles p where p.id = (select auth.uid()) and p.presence <> 'nobody'
      ),
    false
  );
$$;

-- Realtime checks these when a client joins a private channel and when its token is refreshed.
create policy "listen to allowed presence" on realtime.messages
  for select to authenticated
  using (
    realtime.messages.extension = 'presence'
    and private.may_listen_to_presence((select realtime.topic()))
  );

create policy "track own presence" on realtime.messages
  for insert to authenticated
  with check (
    realtime.messages.extension = 'presence'
    and private.may_track_presence((select realtime.topic()))
  );

-- The friends whose channel the caller may join, with its topic. Realtime allows 100 channels per
-- connection, and the caller's own channel is one of them.
create function private.presence_friends()
returns table (id uuid, topic text)
language sql
stable
security definer
set search_path = ''
as $$
  select f.person, private.presence_topic(f.person)
  from (
    select case when f.user_a = (select auth.uid()) then f.user_b else f.user_a end as person, f.created_at
    from public.friendships f
    where (select auth.uid()) in (f.user_a, f.user_b)
  ) f
  where private.can_see_presence((select auth.uid()), f.person)
  order by f.created_at desc
  limit 99;
$$;

-- The caller's setting and the channel to track on.
create function private.own_presence()
returns table (presence text, topic text)
language sql
stable
security definer
set search_path = ''
as $$
  select p.presence, private.presence_topic(p.id) from public.profiles p where p.id = (select auth.uid());
$$;

-- Saves who sees the caller's status, and moves them to a new channel, so that whoever lost the
-- right stops seeing it at once. Seeing goes both ways, so the friends the caller no longer sees
-- move too. Chosen people who aren't friends are left out.
create function private.set_presence(new_presence text, chosen uuid[])
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := private.require_active_user();
begin
  if new_presence is null or new_presence not in ('friends', 'chosen', 'nobody') then
    raise exception using errcode = 'PT400', message = 'invalid_presence';
  end if;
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
  where private.are_friends(me, p.id) and not private.shows_presence_to(me, p.id);
end;
$$;

create function public.presence_friends()
returns table (id uuid, topic text)
language sql stable set search_path = ''
as $$ select * from private.presence_friends(); $$;

create function public.own_presence()
returns table (presence text, topic text)
language sql stable set search_path = ''
as $$ select * from private.own_presence(); $$;

create function public.set_presence(visibility text, chosen uuid[])
returns void
language sql set search_path = ''
as $$ select private.set_presence(visibility, chosen); $$;

grant execute on function
  private.may_listen_to_presence(text),
  private.may_track_presence(text),
  private.presence_friends(),
  private.own_presence(),
  private.set_presence(text, uuid[]),
  public.presence_friends(),
  public.own_presence(),
  public.set_presence(text, uuid[])
to authenticated;
