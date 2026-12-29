-- The forum (#314): conversations of people with an account. Every read and write goes through the
-- functions below, so the tables have no grants and no policies.

create table public.forum_threads (
  -- Random: a number would tell how many private conversations there are.
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null references public.profiles (id) on delete cascade,
  topic text not null
    constraint forum_threads_topic_known check (topic in ('weather', 'travel', 'garden', 'skyhood')),
  title text not null constraint forum_threads_title_length check (char_length(title) between 3 and 120),
  body text not null constraint forum_threads_body_length check (char_length(body) between 1 and 5000),
  -- Never changes: a wider circle would show replies that were written for a smaller one.
  audience text not null
    constraint forum_threads_audience_known check (audience in ('everyone', 'friends', 'invited')),
  -- An attached city, as the geocoding service gives it. Not where the author is.
  place_id bigint constraint forum_threads_place_id_known check (place_id between 1 and 9007199254740991),
  place_name text constraint forum_threads_place_name_length check (char_length(place_name) between 1 and 100),
  place_region text constraint forum_threads_place_region_length check (char_length(place_region) <= 100),
  place_country text constraint forum_threads_place_country_length check (char_length(place_country) <= 100),
  place_timezone text constraint forum_threads_place_timezone_length check (char_length(place_timezone) <= 64),
  place_latitude numeric(7, 5) constraint forum_threads_place_latitude check (place_latitude between -90 and 90),
  place_longitude numeric(8, 5) constraint forum_threads_place_longitude check (place_longitude between -180 and 180),
  created_at timestamptz not null default now(),
  edited_at timestamptz,
  -- Hidden by a moderator: only the author still sees it.
  hidden_at timestamptz,
  last_activity_at timestamptz not null default now(),
  constraint forum_threads_place_complete
    check (num_nonnulls(place_id, place_name, place_latitude, place_longitude) in (0, 4))
);

create index forum_threads_activity_idx on public.forum_threads (last_activity_at desc, id desc);
create index forum_threads_topic_idx on public.forum_threads (topic, last_activity_at desc, id desc);
create index forum_threads_author_idx on public.forum_threads (author_id);

create table public.forum_invites (
  thread_id uuid not null references public.forum_threads (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  primary key (thread_id, user_id)
);

create index forum_invites_user_idx on public.forum_invites (user_id);

create table public.forum_posts (
  id uuid primary key default gen_random_uuid(),
  thread_id uuid not null references public.forum_threads (id) on delete cascade,
  -- One level: a reply to a nested reply gets the same parent. If the parent is deleted, the replies
  -- of others stay, one level up.
  parent_id uuid references public.forum_posts (id) on delete set null,
  author_id uuid not null references public.profiles (id) on delete cascade,
  body text not null constraint forum_posts_body_length check (char_length(body) between 1 and 3000),
  created_at timestamptz not null default now(),
  edited_at timestamptz,
  hidden_at timestamptz
);

create index forum_posts_thread_idx on public.forum_posts (thread_id, created_at, id);
create index forum_posts_parent_idx on public.forum_posts (parent_id);
create index forum_posts_author_idx on public.forum_posts (author_id);
create index forum_posts_created_idx on public.forum_posts (created_at);

create table public.forum_hearts (
  user_id uuid not null references public.profiles (id) on delete cascade,
  thread_id uuid references public.forum_threads (id) on delete cascade,
  post_id uuid references public.forum_posts (id) on delete cascade,
  constraint forum_hearts_one_target check (num_nonnulls(thread_id, post_id) = 1)
);

create unique index forum_hearts_thread_idx on public.forum_hearts (thread_id, user_id) where thread_id is not null;
create unique index forum_hearts_post_idx on public.forum_hearts (post_id, user_id) where post_id is not null;
create index forum_hearts_user_idx on public.forum_hearts (user_id);

alter table public.forum_threads enable row level security;
alter table public.forum_invites enable row level security;
alter table public.forum_posts enable row level security;
alter table public.forum_hearts enable row level security;

-- Who may read what ---------------------------------------------------------------------------------

-- Blocking works both ways, hiding the profile from someone only one way. What a suspended or banned
-- person wrote disappears until they are back.
create function private.can_read_author(viewer uuid, author uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select viewer = author or (
    private.is_active_user(author)
    and not exists (
      select 1 from public.profile_hidden_from h
      where h.owner_id = author and h.hidden_from_id = viewer
    )
    and not exists (
      select 1 from public.blocks b
      where (b.blocker_id = author and b.blocked_id = viewer)
         or (b.blocker_id = viewer and b.blocked_id = author)
    )
  );
$$;

create function private.can_read_thread(viewer uuid, thread public.forum_threads)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select thread.author_id = viewer or (
    thread.hidden_at is null
    and (
      thread.audience = 'everyone'
      or (
        private.are_friends(viewer, thread.author_id)
        and (
          thread.audience = 'friends'
          or exists (
            select 1 from public.forum_invites i
            where i.thread_id = thread.id and i.user_id = viewer
          )
        )
      )
    )
    and private.can_read_author(viewer, thread.author_id)
  );
$$;

-- Of a thread the viewer can read. A reply below one that can't be read is not shown either.
create function private.can_read_post(viewer uuid, post public.forum_posts)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select (post.author_id = viewer or (post.hidden_at is null and private.can_read_author(viewer, post.author_id)))
    and (
      post.parent_id is null
      or exists (
        select 1 from public.forum_posts p
        where p.id = post.parent_id
          and (p.author_id = viewer or (p.hidden_at is null and private.can_read_author(viewer, p.author_id)))
      )
    );
$$;

-- The same answer for a conversation that doesn't exist and one that isn't for this person.
create function private.require_thread(viewer uuid, thread uuid)
returns public.forum_threads
language plpgsql stable security definer set search_path = ''
as $$
declare
  found_thread public.forum_threads;
begin
  select * into found_thread from public.forum_threads t where t.id = thread;
  if not found or not private.can_read_thread(viewer, found_thread) then
    raise exception using errcode = 'PT404', message = 'not_found';
  end if;
  return found_thread;
end;
$$;

create function private.require_post(viewer uuid, post uuid)
returns public.forum_posts
language plpgsql stable security definer set search_path = ''
as $$
declare
  found_post public.forum_posts;
begin
  select * into found_post from public.forum_posts p where p.id = post;
  if not found or not private.can_read_post(viewer, found_post) then
    raise exception using errcode = 'PT404', message = 'not_found';
  end if;
  perform private.require_thread(viewer, found_post.thread_id);
  return found_post;
end;
$$;

-- Others need something to call the author by.
create function private.require_forum_writer()
returns uuid
language plpgsql stable security definer set search_path = ''
as $$
declare
  me uuid := private.require_active_user();
begin
  if not exists (select 1 from public.profiles p where p.id = me and p.username is not null) then
    raise exception using errcode = 'PT409', message = 'username_required';
  end if;
  return me;
end;
$$;

-- Trims spaces and empty lines at both ends, and removes control characters and those that turn the
-- direction of the text around: they could make an address look like another one. Empty when there is
-- nothing to see.
create function private.clean_text(value text)
returns text
language sql immutable set search_path = ''
as $$
  select case when private.clean_name(value) = '' then '' else regexp_replace(
    regexp_replace(value, '[\u0001-\u0008\u000E-\u001F\u202A-\u202E\u2066-\u2069]', '', 'g'),
    '^\s+|\s+$', '', 'g'
  ) end;
$$;

-- Reading -------------------------------------------------------------------------------------------

create type private.forum_thread_row as (
  id uuid, topic text, title text, body text, audience text,
  place_id bigint, place_name text, place_region text, place_country text, place_timezone text,
  place_latitude numeric, place_longitude numeric,
  created_at timestamptz, edited_at timestamptz, hidden boolean, last_activity_at timestamptz,
  mine boolean, author_id uuid, username text, display_name text, avatar text,
  hearts bigint, hearted boolean, replies bigint
);

create function private.forum_thread_view(viewer uuid, thread public.forum_threads, body_length integer)
returns private.forum_thread_row
language sql stable security definer set search_path = ''
as $$
  select
    thread.id, thread.topic, thread.title, left(thread.body, body_length), thread.audience,
    thread.place_id, thread.place_name, thread.place_region, thread.place_country, thread.place_timezone,
    thread.place_latitude, thread.place_longitude,
    thread.created_at, thread.edited_at, thread.hidden_at is not null, thread.last_activity_at,
    thread.author_id = viewer, a.id, a.username, a.display_name, a.avatar,
    (select count(*) from public.forum_hearts h where h.thread_id = thread.id),
    exists (select 1 from public.forum_hearts h where h.thread_id = thread.id and h.user_id = viewer),
    (select count(*) from public.forum_posts p where p.thread_id = thread.id and private.can_read_post(viewer, p))
  from public.profiles a where a.id = thread.author_id;
$$;

-- 20 conversations, the latest activity first. The next page starts after the last one of this page.
create function private.forum_feed(scope text, only_topic text, before_time timestamptz, before_id uuid)
returns setof private.forum_thread_row
language plpgsql stable security definer set search_path = ''
as $$
declare
  me uuid := private.require_active_user();
begin
  if scope is null or scope not in ('all', 'friends', 'mine') then
    raise exception using errcode = 'PT400', message = 'invalid_scope';
  end if;
  return query
    select v.*
    from (
      select t.* from public.forum_threads t
      where (only_topic is null or t.topic = only_topic)
        and (before_time is null or (t.last_activity_at, t.id) < (before_time, before_id))
        and case scope
          when 'mine' then t.author_id = me
          when 'friends' then private.are_friends(me, t.author_id)
          else true
        end
        and private.can_read_thread(me, t)
      order by t.last_activity_at desc, t.id desc
      limit 20
    ) t
    cross join lateral private.forum_thread_view(me, t::public.forum_threads, 400) v
    order by t.last_activity_at desc, t.id desc;
end;
$$;

create function private.forum_thread(thread uuid)
returns setof private.forum_thread_row
language plpgsql stable security definer set search_path = ''
as $$
declare
  me uuid := private.require_active_user();
begin
  return query select v.* from private.forum_thread_view(me, private.require_thread(me, thread), 5000) v;
end;
$$;

-- 30 replies in the order they were written, each with the replies below it.
create function private.forum_replies(thread uuid, after_time timestamptz, after_id uuid)
returns table (
  id uuid, parent_id uuid, body text, created_at timestamptz, edited_at timestamptz, hidden boolean,
  mine boolean, author_id uuid, username text, display_name text, avatar text,
  hearts bigint, hearted boolean
)
language plpgsql stable security definer set search_path = ''
as $$
declare
  me uuid := private.require_active_user();
begin
  perform private.require_thread(me, thread);
  return query
    with page as (
      select p.id from public.forum_posts p
      where p.thread_id = thread and p.parent_id is null
        and (after_time is null or (p.created_at, p.id) > (after_time, after_id))
        and private.can_read_post(me, p)
      order by p.created_at, p.id
      limit 30
    )
    select p.id, p.parent_id, p.body, p.created_at, p.edited_at, p.hidden_at is not null,
      p.author_id = me, a.id, a.username, a.display_name, a.avatar,
      (select count(*) from public.forum_hearts h where h.post_id = p.id),
      exists (select 1 from public.forum_hearts h where h.post_id = p.id and h.user_id = me)
    from public.forum_posts p
    join public.profiles a on a.id = p.author_id
    where p.thread_id = thread
      and (p.id in (select page.id from page) or p.parent_id in (select page.id from page))
      and private.can_read_post(me, p)
    order by p.created_at, p.id;
end;
$$;

-- How many conversations of each topic this person can read.
create function private.forum_topics()
returns table (topic text, threads bigint)
language plpgsql stable security definer set search_path = ''
as $$
declare
  me uuid := private.require_active_user();
begin
  return query
    select t.topic, count(*) from public.forum_threads t
    where private.can_read_thread(me, t)
    group by t.topic;
end;
$$;

-- The three conversations with the most replies in the last seven days.
create function private.forum_week()
returns table (id uuid, title text, replies bigint)
language plpgsql stable security definer set search_path = ''
as $$
declare
  me uuid := private.require_active_user();
begin
  -- Who may read what is checked only for the busiest ones: for every reply of a week it is too slow.
  return query
    select busy.id, busy.title, readable.replies
    from (
      select t.id, t.title, t.last_activity_at
      from (
        select p.thread_id, count(*) as replies from public.forum_posts p
        where p.created_at > now() - interval '7 days'
        group by p.thread_id
        order by count(*) desc
        offset 0
      ) counted
      join lateral (
        select * from public.forum_threads t where t.id = counted.thread_id
      ) t on private.can_read_thread(me, t::public.forum_threads)
      order by counted.replies desc
      limit 10
    ) busy
    cross join lateral (
      select count(*) as replies from public.forum_posts p
      where p.thread_id = busy.id and p.created_at > now() - interval '7 days' and private.can_read_post(me, p)
    ) readable
    where readable.replies > 0
    order by readable.replies desc, busy.last_activity_at desc
    limit 3;
end;
$$;

-- One's own replies that can't be reached any more: the friendship ended, or the reply above is hidden.
-- Others may still read them, so their author has to be able to delete them.
create function private.forum_lost_replies()
returns table (
  id uuid, parent_id uuid, body text, created_at timestamptz, edited_at timestamptz, hidden boolean,
  mine boolean, author_id uuid, username text, display_name text, avatar text,
  hearts bigint, hearted boolean
)
language plpgsql stable security definer set search_path = ''
as $$
declare
  me uuid := private.require_active_user();
begin
  return query
    select p.id, p.parent_id, p.body, p.created_at, p.edited_at, p.hidden_at is not null,
      true, a.id, a.username, a.display_name, a.avatar, 0::bigint, false
    from public.forum_posts p
    join public.forum_threads t on t.id = p.thread_id
    join public.profiles a on a.id = p.author_id
    where p.author_id = me and not (private.can_read_thread(me, t) and private.can_read_post(me, p))
    order by p.created_at desc, p.id
    limit 100;
end;
$$;

-- Writing -------------------------------------------------------------------------------------------

-- `place` is {id, name, region, country, timezone, latitude, longitude} or null.
create function private.add_forum_thread(
  topic text, title text, body text, audience text, invited uuid[], place jsonb
)
returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  me uuid := private.require_forum_writer();
  guests uuid[] := array(select distinct unnest(invited));
  added uuid;
begin
  perform private.check_rate_limit(me, 'forum_thread_hour', 5, interval '1 hour');
  if audience = 'invited' and (cardinality(guests) not between 1 and 50) then
    raise exception using errcode = 'PT400', message = 'invalid_guests';
  end if;
  if audience = 'invited' and exists (
    select 1 from unnest(guests) guest where guest is null or not private.are_friends(me, guest)
  ) then
    raise exception using errcode = 'PT409', message = 'not_friends';
  end if;

  insert into public.forum_threads (
    author_id, topic, title, body, audience,
    place_id, place_name, place_region, place_country, place_timezone, place_latitude, place_longitude
  )
  values (
    me, topic, private.clean_name(title), private.clean_text(body), audience,
    (place ->> 'id')::bigint, private.clean_name(place ->> 'name'), place ->> 'region', place ->> 'country',
    place ->> 'timezone', (place ->> 'latitude')::numeric, (place ->> 'longitude')::numeric
  )
  returning id into added;
  if audience = 'invited' then
    insert into public.forum_invites (thread_id, user_id) select added, guest from unnest(guests) guest;
  end if;
  return added;
end;
$$;

create function private.edit_forum_thread(thread uuid, topic text, title text, body text, place jsonb)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  me uuid := private.require_forum_writer();
begin
  perform private.check_rate_limit(me, 'forum_edit_hour', 60, interval '1 hour');
  update public.forum_threads t set
    topic = edit_forum_thread.topic, title = private.clean_name(edit_forum_thread.title),
    body = private.clean_text(edit_forum_thread.body), edited_at = now(),
    place_id = (place ->> 'id')::bigint, place_name = private.clean_name(place ->> 'name'),
    place_region = place ->> 'region', place_country = place ->> 'country',
    place_timezone = place ->> 'timezone', place_latitude = (place ->> 'latitude')::numeric,
    place_longitude = (place ->> 'longitude')::numeric
  where t.id = thread and t.author_id = me and t.hidden_at is null;
  if not found then
    raise exception using errcode = 'PT404', message = 'not_found';
  end if;
end;
$$;

-- Deleting stays open to suspended people: anyone may take back their own words.
create function private.delete_forum_thread(thread uuid)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  delete from public.forum_threads t where t.id = thread and t.author_id = auth.uid();
  if not found then
    raise exception using errcode = 'PT404', message = 'not_found';
  end if;
end;
$$;

create function private.add_forum_reply(thread uuid, parent uuid, body text)
returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  me uuid := private.require_forum_writer();
  in_thread public.forum_threads := private.require_thread(me, thread);
  above public.forum_posts;
  added uuid;
begin
  perform private.check_rate_limit(me, 'forum_reply_hour', 60, interval '1 hour');
  if in_thread.hidden_at is not null then
    raise exception using errcode = 'PT409', message = 'hidden_by_moderator';
  end if;
  if parent is not null then
    above := private.require_post(me, parent);
    if above.thread_id <> thread then
      raise exception using errcode = 'PT404', message = 'not_found';
    end if;
    -- Nobody else would see the answer.
    if above.hidden_at is not null or exists (
      select 1 from public.forum_posts p where p.id = above.parent_id and p.hidden_at is not null
    ) then
      raise exception using errcode = 'PT409', message = 'hidden_by_moderator';
    end if;
  end if;

  insert into public.forum_posts (thread_id, parent_id, author_id, body)
  values (thread, coalesce(above.parent_id, above.id), me, private.clean_text(body))
  returning id into added;
  update public.forum_threads t set last_activity_at = now() where t.id = thread;
  return added;
end;
$$;

create function private.edit_forum_reply(reply uuid, body text)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  me uuid := private.require_forum_writer();
begin
  perform private.check_rate_limit(me, 'forum_edit_hour', 60, interval '1 hour');
  perform private.require_post(me, reply);
  update public.forum_posts p
  set body = private.clean_text(edit_forum_reply.body), edited_at = now()
  where p.id = reply and p.author_id = me and p.hidden_at is null;
  if not found then
    raise exception using errcode = 'PT404', message = 'not_found';
  end if;
end;
$$;

create function private.delete_forum_reply(reply uuid)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  delete from public.forum_posts p where p.id = reply and p.author_id = auth.uid();
  if not found then
    raise exception using errcode = 'PT404', message = 'not_found';
  end if;
end;
$$;

create function private.set_forum_heart(kind text, content uuid, hearted boolean)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  me uuid := private.require_active_user();
begin
  perform private.check_rate_limit(me, 'forum_heart_hour', 300, interval '1 hour');
  if kind = 'thread' then
    perform private.require_thread(me, content);
    if hearted then
      insert into public.forum_hearts (user_id, thread_id) values (me, content) on conflict do nothing;
    else
      delete from public.forum_hearts h where h.thread_id = content and h.user_id = me;
    end if;
  elsif kind = 'reply' then
    perform private.require_post(me, content);
    if hearted then
      insert into public.forum_hearts (user_id, post_id) values (me, content) on conflict do nothing;
    else
      delete from public.forum_hearts h where h.post_id = content and h.user_id = me;
    end if;
  else
    raise exception using errcode = 'PT400', message = 'invalid_kind';
  end if;
end;
$$;

-- Reports and moderation ----------------------------------------------------------------------------

-- A report about something a person wrote keeps a copy of it: moderators see only what was reported,
-- not the private conversation around it, and still see it if the author changes or deletes it.
alter table public.reports
  add column content_kind text
    constraint reports_content_kind_known check (content_kind in ('thread', 'reply')),
  add column content_id uuid,
  add column content_text text
    constraint reports_content_text_length check (char_length(content_text) <= 5200),
  add constraint reports_content_complete check (num_nonnulls(content_kind, content_id, content_text) in (0, 3));

grant select (content_kind, content_id, content_text) on public.reports to authenticated;

-- One unresolved report about a person, and one about each thing they wrote.
drop index public.reports_one_unresolved_idx;
create unique index reports_one_unresolved_idx on public.reports (reporter_id, reported_id, content_id)
  nulls not distinct where status <> 'closed' and reporter_id is not null;

create or replace function private.report_person(person uuid, reason text, details text)
returns text
language plpgsql security definer set search_path = ''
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
    on conflict (reporter_id, reported_id, content_id)
      where status <> 'closed' and reporter_id is not null do nothing;
  exception when check_violation or not_null_violation then
    return 'invalid_report';
  end;
  return 'reported';
end;
$$;

create function private.report_forum_content(kind text, content uuid, reason text, details text)
returns text
language plpgsql security definer set search_path = ''
as $$
declare
  me uuid := private.require_active_user();
  author uuid;
  copy text;
begin
  perform private.check_rate_limit(me, 'report_day', 10, interval '1 day');
  if kind = 'thread' then
    select t.author_id, t.title || E'\n\n' || t.body into author, copy
    from public.forum_threads t where t.id = content and private.can_read_thread(me, t);
  elsif kind = 'reply' then
    select p.author_id, p.body into author, copy
    from public.forum_posts p join public.forum_threads t on t.id = p.thread_id
    where p.id = content and private.can_read_thread(me, t) and private.can_read_post(me, p);
  end if;
  if author is null or author = me then
    return 'not_found';
  end if;

  begin
    insert into public.reports (reporter_id, reported_id, reason, details, content_kind, content_id, content_text)
    values (me, author, reason, nullif(btrim(details), ''), kind, content, copy)
    on conflict (reporter_id, reported_id, content_id)
      where status <> 'closed' and reporter_id is not null do nothing;
  exception when check_violation or not_null_violation then
    return 'invalid_report';
  end;
  return 'reported';
end;
$$;

alter table public.reports
  drop constraint reports_decision_known,
  add constraint reports_decision_known
    check (decision in ('no_violation', 'hide_content', 'hide_name', 'suspend', 'ban'));

alter table public.moderation_actions
  drop constraint moderation_actions_action_known,
  add constraint moderation_actions_action_known check (action in (
    'take_reports', 'close_reports', 'suspend', 'ban', 'lift', 'hide_name', 'set_role',
    'delete_account', 'hide_news', 'pin_news', 'unhide_news', 'unpin_news', 'show_content'
  ));

-- As before, but closes only the reports the moderator had on the screen (`shown`): each can now be about
-- something else, and one that arrived meanwhile stays open. Without `shown`, all of them.
drop function public.close_reports(uuid, text, text, integer);
drop function private.close_reports(uuid, text, text, integer);

create function private.close_reports(person uuid, decision text, reason text, days integer, shown bigint[])
returns integer
language plpgsql security definer set search_path = ''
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

  update public.reports r
  set status = 'closed', decision = close_reports.decision, decision_reason = why,
    closed_by = actor.user_id, closed_at = now()
  where r.reported_id = person and r.status <> 'closed' and (shown is null or r.id = any (shown));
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

-- The decision "hide_content". Unlike the others it is about what the person wrote.
create function private.hide_reported_content(person uuid, shown bigint[], reason text)
returns integer
language plpgsql security definer set search_path = ''
as $$
declare
  actor public.user_access := private.require_staff();
  why text := private.clean_reason(reason);
  contents uuid[];
  closed integer;
begin
  perform private.lock_target(actor, person);
  perform 1 from public.reports r where r.reported_id = person and r.status <> 'closed' for update;
  if private.is_taken_by_other(actor.user_id, person) then
    raise exception using errcode = 'PT409', message = 'taken_by_someone_else';
  end if;

  select count(*), array_agg(r.content_id) filter (where r.content_id is not null) into closed, contents
  from public.reports r where r.reported_id = person and r.status <> 'closed' and r.id = any (shown);
  if closed = 0 then
    raise exception using errcode = 'PT404', message = 'no_open_reports';
  end if;
  if contents is null then
    raise exception using errcode = 'PT400', message = 'no_reported_content';
  end if;

  update public.forum_threads t set hidden_at = now()
  where t.author_id = person and t.hidden_at is null and t.id = any (contents);
  update public.forum_posts p set hidden_at = now()
  where p.author_id = person and p.hidden_at is null and p.id = any (contents);
  update public.reports r
  set status = 'closed', decision = 'hide_content', decision_reason = why,
    closed_by = actor.user_id, closed_at = now()
  where r.reported_id = person and r.status <> 'closed' and r.id = any (shown);

  perform private.log_action(actor.user_id, person, 'close_reports', why,
    jsonb_build_object('decision', 'hide_content', 'count', closed));
  return closed;
end;
$$;

-- Takes back "hide_content" for one conversation or reply.
create function private.show_forum_content(kind text, content uuid, reason text)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  actor public.user_access := private.require_staff();
  why text := private.clean_reason(reason);
  author uuid;
begin
  if kind = 'thread' then
    select t.author_id into author from public.forum_threads t where t.id = content and t.hidden_at is not null;
  elsif kind = 'reply' then
    select p.author_id into author from public.forum_posts p where p.id = content and p.hidden_at is not null;
  end if;
  if author is null then
    raise exception using errcode = 'PT404', message = 'not_found';
  end if;
  perform private.lock_target(actor, author);
  if kind = 'thread' then
    update public.forum_threads t set hidden_at = null where t.id = content;
  else
    update public.forum_posts p set hidden_at = null where p.id = content;
  end if;
  perform private.log_action(actor.user_id, author, 'show_content', why,
    jsonb_build_object('kind', kind, 'id', content));
end;
$$;

-- The API -------------------------------------------------------------------------------------------

create function public.forum_feed(
  scope text default 'all', only_topic text default null,
  before_time timestamptz default null, before_id uuid default null
)
returns table (
  id uuid, topic text, title text, body text, audience text,
  place_id bigint, place_name text, place_region text, place_country text, place_timezone text,
  place_latitude numeric, place_longitude numeric,
  created_at timestamptz, edited_at timestamptz, hidden boolean, last_activity_at timestamptz,
  mine boolean, author_id uuid, username text, display_name text, avatar text,
  hearts bigint, hearted boolean, replies bigint
)
language sql stable set search_path = ''
as $$ select * from private.forum_feed(scope, only_topic, before_time, before_id); $$;

create function public.forum_thread(thread uuid)
returns table (
  id uuid, topic text, title text, body text, audience text,
  place_id bigint, place_name text, place_region text, place_country text, place_timezone text,
  place_latitude numeric, place_longitude numeric,
  created_at timestamptz, edited_at timestamptz, hidden boolean, last_activity_at timestamptz,
  mine boolean, author_id uuid, username text, display_name text, avatar text,
  hearts bigint, hearted boolean, replies bigint
)
language sql stable set search_path = ''
as $$ select * from private.forum_thread(thread); $$;

create function public.forum_replies(
  thread uuid, after_time timestamptz default null, after_id uuid default null
)
returns table (
  id uuid, parent_id uuid, body text, created_at timestamptz, edited_at timestamptz, hidden boolean,
  mine boolean, author_id uuid, username text, display_name text, avatar text,
  hearts bigint, hearted boolean
)
language sql stable set search_path = ''
as $$ select * from private.forum_replies(thread, after_time, after_id); $$;

create function public.forum_topics()
returns table (topic text, threads bigint)
language sql stable set search_path = ''
as $$ select * from private.forum_topics(); $$;

create function public.forum_week()
returns table (id uuid, title text, replies bigint)
language sql stable set search_path = ''
as $$ select * from private.forum_week(); $$;

create function public.forum_lost_replies()
returns table (
  id uuid, parent_id uuid, body text, created_at timestamptz, edited_at timestamptz, hidden boolean,
  mine boolean, author_id uuid, username text, display_name text, avatar text,
  hearts bigint, hearted boolean
)
language sql stable set search_path = ''
as $$ select * from private.forum_lost_replies(); $$;

create function public.add_forum_thread(
  topic text, title text, body text, audience text, invited uuid[] default '{}', place jsonb default null
)
returns uuid
language sql set search_path = ''
as $$ select private.add_forum_thread(topic, title, body, audience, invited, place); $$;

create function public.edit_forum_thread(thread uuid, topic text, title text, body text, place jsonb default null)
returns void
language sql set search_path = ''
as $$ select private.edit_forum_thread(thread, topic, title, body, place); $$;

create function public.delete_forum_thread(thread uuid)
returns void
language sql set search_path = ''
as $$ select private.delete_forum_thread(thread); $$;

create function public.add_forum_reply(thread uuid, body text, parent uuid default null)
returns uuid
language sql set search_path = ''
as $$ select private.add_forum_reply(thread, parent, body); $$;

create function public.edit_forum_reply(reply uuid, body text)
returns void
language sql set search_path = ''
as $$ select private.edit_forum_reply(reply, body); $$;

create function public.delete_forum_reply(reply uuid)
returns void
language sql set search_path = ''
as $$ select private.delete_forum_reply(reply); $$;

create function public.set_forum_heart(kind text, content uuid, hearted boolean)
returns void
language sql set search_path = ''
as $$ select private.set_forum_heart(kind, content, hearted); $$;

create function public.report_forum_content(kind text, content uuid, reason text, details text default null)
returns text
language sql set search_path = ''
as $$ select private.report_forum_content(kind, content, reason, details); $$;

create function public.close_reports(
  person uuid, decision text, reason text, days integer default null, shown bigint[] default null
)
returns integer
language sql set search_path = ''
as $$ select private.close_reports(person, decision, reason, days, shown); $$;

create function public.hide_reported_content(person uuid, shown bigint[], reason text)
returns integer
language sql set search_path = ''
as $$ select private.hide_reported_content(person, shown, reason); $$;

create function public.show_forum_content(kind text, content uuid, reason text)
returns void
language sql set search_path = ''
as $$ select private.show_forum_content(kind, content, reason); $$;

grant execute on function
  private.forum_feed(text, text, timestamptz, uuid), public.forum_feed(text, text, timestamptz, uuid),
  private.forum_thread(uuid), public.forum_thread(uuid),
  private.forum_replies(uuid, timestamptz, uuid), public.forum_replies(uuid, timestamptz, uuid),
  private.forum_topics(), public.forum_topics(),
  private.forum_week(), public.forum_week(),
  private.forum_lost_replies(), public.forum_lost_replies(),
  private.add_forum_thread(text, text, text, text, uuid[], jsonb),
  public.add_forum_thread(text, text, text, text, uuid[], jsonb),
  private.edit_forum_thread(uuid, text, text, text, jsonb),
  public.edit_forum_thread(uuid, text, text, text, jsonb),
  private.delete_forum_thread(uuid), public.delete_forum_thread(uuid),
  private.add_forum_reply(uuid, uuid, text), public.add_forum_reply(uuid, text, uuid),
  private.edit_forum_reply(uuid, text), public.edit_forum_reply(uuid, text),
  private.delete_forum_reply(uuid), public.delete_forum_reply(uuid),
  private.set_forum_heart(text, uuid, boolean), public.set_forum_heart(text, uuid, boolean),
  private.report_forum_content(text, uuid, text, text), public.report_forum_content(text, uuid, text, text),
  private.close_reports(uuid, text, text, integer, bigint[]),
  public.close_reports(uuid, text, text, integer, bigint[]),
  private.hide_reported_content(uuid, bigint[], text), public.hide_reported_content(uuid, bigint[], text),
  private.show_forum_content(text, uuid, text), public.show_forum_content(text, uuid, text)
to authenticated;
