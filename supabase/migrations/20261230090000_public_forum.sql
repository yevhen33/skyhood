-- The forum opens to readers without an account (#314): they read the conversations "for everyone" and
-- never see a username or an account id. Sections become rows, so that people can suggest new ones and
-- an admin opens them.

-- Sections ------------------------------------------------------------------------------------------

-- Read through forum_section_list, as everything in the forum: no grants and no policies.
create table public.forum_sections (
  -- In addresses, so it never changes.
  slug text primary key
    constraint forum_sections_slug_format check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(slug) <= 44),
  name_en text not null constraint forum_sections_name_en_length check (char_length(name_en) between 2 and 40),
  name_uk text not null constraint forum_sections_name_uk_length check (char_length(name_uk) between 2 and 40),
  name_ru text not null constraint forum_sections_name_ru_length check (char_length(name_ru) between 2 and 40),
  created_at timestamptz not null default now(),
  -- No new conversations; the ones it has stay readable.
  closed_at timestamptz
);

alter table public.forum_sections enable row level security;

insert into public.forum_sections (slug, name_en, name_uk, name_ru, created_at) values
  ('weather', 'Weather', 'Погода', 'Погода', now()),
  ('travel', 'Travel', 'Подорожі', 'Путешествия', now() + interval '1 second'),
  ('skyhood', 'About Skyhood', 'Про Skyhood', 'О Skyhood', now() + interval '2 seconds');

alter table public.forum_threads drop constraint forum_threads_topic_known;
-- The garden section is gone.
update public.forum_threads set topic = 'weather' where topic = 'garden';
alter table public.forum_threads
  add constraint forum_threads_topic_fkey foreign key (topic) references public.forum_sections (slug);

create function private.check_forum_section()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  -- A conversation in a closed section can still be edited.
  if tg_op = 'UPDATE' and new.topic is not distinct from old.topic then
    return new;
  end if;
  if not exists (select 1 from public.forum_sections s where s.slug = new.topic and s.closed_at is null) then
    raise exception using errcode = 'PT409', message = 'section_closed';
  end if;
  return new;
end;
$$;

create trigger check_forum_section before insert or update of topic on public.forum_threads
  for each row execute function private.check_forum_section();

-- Suggestions ---------------------------------------------------------------------------------------

create table public.forum_suggestions (
  id bigint generated always as identity primary key,
  author_id uuid not null references public.profiles (id) on delete cascade,
  name text not null constraint forum_suggestions_name_length check (char_length(name) between 2 and 40),
  description text not null
    constraint forum_suggestions_description_length check (char_length(description) between 1 and 500),
  status text not null default 'waiting'
    constraint forum_suggestions_status_known check (status in ('waiting', 'opened', 'declined')),
  -- To the author, in the words of the admin.
  answer text constraint forum_suggestions_answer_length check (char_length(answer) between 1 and 500),
  section text references public.forum_sections (slug),
  created_at timestamptz not null default now(),
  decided_at timestamptz,
  constraint forum_suggestions_decision_complete check (
    case status
      when 'waiting' then num_nonnulls(answer, section, decided_at) = 0
      when 'opened' then section is not null and decided_at is not null and answer is null
      else section is null and decided_at is not null and answer is not null
    end
  )
);

create unique index forum_suggestions_one_waiting_idx on public.forum_suggestions (author_id)
  where status = 'waiting';
create index forum_suggestions_author_idx on public.forum_suggestions (author_id);
create index forum_suggestions_status_idx on public.forum_suggestions (status, id desc);
create index forum_suggestions_section_idx on public.forum_suggestions (section);

alter table public.forum_suggestions enable row level security;
grant select on public.forum_suggestions to authenticated;
create policy "authors and admins read suggestions" on public.forum_suggestions
  for select to authenticated
  using (author_id = (select auth.uid()) or (select private.is_admin()));

create function private.suggest_forum_section(name text, description text)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  me uuid := private.require_forum_writer();
begin
  perform private.check_rate_limit(me, 'forum_section_day', 5, interval '1 day');
  insert into public.forum_suggestions (author_id, name, description)
  values (me, private.clean_name(suggest_forum_section.name), private.clean_text(suggest_forum_section.description))
  on conflict (author_id) where status = 'waiting' do nothing;
  if not found then
    raise exception using errcode = 'PT409', message = 'suggestion_waiting';
  end if;
end;
$$;

-- Stays open to suspended people, as every other deletion.
create function private.delete_forum_suggestion(suggestion bigint)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  delete from public.forum_suggestions s where s.id = suggestion and s.author_id = auth.uid();
  if not found then
    raise exception using errcode = 'PT404', message = 'not_found';
  end if;
end;
$$;

-- Decisions of admins -------------------------------------------------------------------------------

alter table public.moderation_actions
  drop constraint moderation_actions_action_known,
  add constraint moderation_actions_action_known check (action in (
    'take_reports', 'close_reports', 'suspend', 'ban', 'lift', 'hide_name', 'set_role',
    'delete_account', 'hide_news', 'pin_news', 'unhide_news', 'unpin_news', 'show_content',
    'open_section', 'rename_section', 'close_section', 'reopen_section', 'decline_section'
  ));

create function private.lock_forum_suggestion(suggestion bigint)
returns public.forum_suggestions
language plpgsql security definer set search_path = ''
as $$
declare
  waiting public.forum_suggestions;
begin
  select * into waiting from public.forum_suggestions s
  where s.id = suggestion and s.status = 'waiting' for update;
  if not found then
    raise exception using errcode = 'PT404', message = 'suggestion_not_found';
  end if;
  return waiting;
end;
$$;

create function private.check_section_names(name_en text, name_uk text, name_ru text)
returns void
language plpgsql immutable set search_path = ''
as $$
begin
  if exists (
    select 1 from unnest(array[name_en, name_uk, name_ru]) name
    where name is null or char_length(name) not between 2 and 40
  ) then
    raise exception using errcode = 'PT400', message = 'invalid_section_names';
  end if;
end;
$$;

-- `suggestion` is the one it answers, or null for a section of the admin's own.
create function private.open_forum_section(name_en text, name_uk text, name_ru text, suggestion bigint)
returns text
language plpgsql security definer set search_path = ''
as $$
declare
  actor uuid := auth.uid();
  waiting public.forum_suggestions;
  en text := private.clean_name(name_en);
  uk text := private.clean_name(name_uk);
  ru text := private.clean_name(name_ru);
  base text;
  added text;
  attempt integer := 1;
begin
  perform private.require_admin();
  perform private.check_section_names(en, uk, ru);
  if suggestion is not null then
    waiting := private.lock_forum_suggestion(suggestion);
  end if;
  -- Two sections opened at the same moment must not get the same address.
  lock table public.forum_sections in share row exclusive mode;
  if exists (
    select 1 from public.forum_sections s
    where lower(s.name_en) = lower(en) or lower(s.name_uk) = lower(uk) or lower(s.name_ru) = lower(ru)
  ) then
    raise exception using errcode = 'PT409', message = 'section_exists';
  end if;
  base := coalesce(nullif(btrim(regexp_replace(lower(en), '[^a-z0-9]+', '-', 'g'), '-'), ''), 'section');
  added := base;
  while exists (select 1 from public.forum_sections s where s.slug = added) loop
    attempt := attempt + 1;
    added := base || '-' || attempt;
  end loop;
  insert into public.forum_sections (slug, name_en, name_uk, name_ru) values (added, en, uk, ru);
  update public.forum_suggestions s set status = 'opened', section = added, decided_at = now()
  where s.id = waiting.id;
  perform private.log_action(actor, waiting.author_id, 'open_section', en,
    jsonb_build_object('title', en, 'section', added));
  return added;
end;
$$;

create function private.decline_forum_section(suggestion bigint, answer text)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  waiting public.forum_suggestions;
  why text := private.clean_reason(answer);
begin
  perform private.require_admin();
  if char_length(why) > 500 then
    raise exception using errcode = 'PT400', message = 'reason_too_long';
  end if;
  waiting := private.lock_forum_suggestion(suggestion);
  update public.forum_suggestions s set status = 'declined', answer = why, decided_at = now()
  where s.id = waiting.id;
  -- Without the name: the log stays when the author deletes the suggestion.
  perform private.log_action(auth.uid(), waiting.author_id, 'decline_section', why,
    jsonb_build_object('title', '#' || waiting.id));
end;
$$;

create function private.rename_forum_section(section text, name_en text, name_uk text, name_ru text)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  old_name text;
  en text := private.clean_name(name_en);
  uk text := private.clean_name(name_uk);
  ru text := private.clean_name(name_ru);
begin
  perform private.require_admin();
  perform private.check_section_names(en, uk, ru);
  lock table public.forum_sections in share row exclusive mode;
  select s.name_en into old_name from public.forum_sections s where s.slug = section;
  if not found then
    raise exception using errcode = 'PT404', message = 'section_not_found';
  end if;
  if exists (
    select 1 from public.forum_sections s
    where s.slug <> section
      and (lower(s.name_en) = lower(en) or lower(s.name_uk) = lower(uk) or lower(s.name_ru) = lower(ru))
  ) then
    raise exception using errcode = 'PT409', message = 'section_exists';
  end if;
  update public.forum_sections s set name_en = en, name_uk = uk, name_ru = ru where s.slug = section;
  perform private.log_action(auth.uid(), null, 'rename_section', old_name,
    jsonb_build_object('title', en, 'section', section));
end;
$$;

create function private.close_forum_section(section text, closed boolean, reason text)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  why text := private.clean_reason(reason);
  name text;
begin
  perform private.require_admin();
  update public.forum_sections s set closed_at = case when closed then now() end
  where s.slug = section and (s.closed_at is null) = closed
  returning s.name_en into name;
  if not found then
    raise exception using errcode = 'PT404', message = 'section_not_found';
  end if;
  perform private.log_action(auth.uid(), null, case when closed then 'close_section' else 'reopen_section' end, why,
    jsonb_build_object('title', name, 'section', section));
end;
$$;

-- Reading without an account ------------------------------------------------------------------------

-- Null for a guest. Suspended and banned people still get the refusal that explains it.
create function private.forum_viewer()
returns uuid
language plpgsql stable security definer set search_path = ''
as $$
begin
  return case when auth.uid() is not null then private.require_active_user() end;
end;
$$;

-- As before, but true or false for a guest too: comparing with their null must not give a null.
create or replace function private.can_read_author(viewer uuid, author uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select viewer is not distinct from author or (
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

create or replace function private.can_read_thread(viewer uuid, thread public.forum_threads)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select thread.author_id is not distinct from viewer or (
    thread.hidden_at is null
    and (
      thread.audience = 'everyone'
      or (
        viewer is not null
        and private.are_friends(viewer, thread.author_id)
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

create or replace function private.can_read_post(viewer uuid, post public.forum_posts)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select (
      post.author_id is not distinct from viewer
      or (post.hidden_at is null and private.can_read_author(viewer, post.author_id))
    )
    and (
      post.parent_id is null
      or exists (
        select 1 from public.forum_posts p
        where p.id = post.parent_id
          and (
            p.author_id is not distinct from viewer
            or (p.hidden_at is null and private.can_read_author(viewer, p.author_id))
          )
      )
    );
$$;

create or replace function private.forum_thread_view(viewer uuid, thread public.forum_threads, body_length integer)
returns private.forum_thread_row
language sql stable security definer set search_path = ''
as $$
  select
    thread.id, thread.topic, thread.title, left(thread.body, body_length), thread.audience,
    thread.place_id, thread.place_name, thread.place_region, thread.place_country, thread.place_timezone,
    thread.place_latitude, thread.place_longitude,
    thread.created_at, thread.edited_at, thread.hidden_at is not null, thread.last_activity_at,
    thread.author_id is not distinct from viewer,
    case when viewer is not null then a.id end, case when viewer is not null then a.username end,
    a.display_name, a.avatar,
    (select count(*) from public.forum_hearts h where h.thread_id = thread.id),
    exists (select 1 from public.forum_hearts h where h.thread_id = thread.id and h.user_id = viewer),
    (select count(*) from public.forum_posts p where p.thread_id = thread.id and private.can_read_post(viewer, p))
  from public.profiles a where a.id = thread.author_id;
$$;

create or replace function private.forum_feed(scope text, only_topic text, before_time timestamptz, before_id uuid)
returns setof private.forum_thread_row
language plpgsql stable security definer set search_path = ''
as $$
declare
  me uuid := private.forum_viewer();
begin
  if scope is null or scope not in ('all', 'friends', 'mine') then
    raise exception using errcode = 'PT400', message = 'invalid_scope';
  end if;
  if me is null and scope <> 'all' then
    raise exception using errcode = 'PT403', message = 'account_not_active';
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

create or replace function private.forum_thread(thread uuid)
returns setof private.forum_thread_row
language plpgsql stable security definer set search_path = ''
as $$
declare
  me uuid := private.forum_viewer();
begin
  return query select v.* from private.forum_thread_view(me, private.require_thread(me, thread), 5000) v;
end;
$$;

create or replace function private.forum_replies(thread uuid, after_time timestamptz, after_id uuid)
returns table (
  id uuid, parent_id uuid, body text, created_at timestamptz, edited_at timestamptz, hidden boolean,
  mine boolean, author_id uuid, username text, display_name text, avatar text,
  hearts bigint, hearted boolean
)
language plpgsql stable security definer set search_path = ''
as $$
declare
  me uuid := private.forum_viewer();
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
      p.author_id is not distinct from me,
      case when me is not null then a.id end, case when me is not null then a.username end,
      a.display_name, a.avatar,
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

create or replace function private.forum_week()
returns table (id uuid, title text, replies bigint)
language plpgsql stable security definer set search_path = ''
as $$
declare
  me uuid := private.forum_viewer();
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

-- Every section with the number of conversations this person can read. Replaces forum_topics.
drop function public.forum_topics();
drop function private.forum_topics();

create function private.forum_section_list()
returns table (slug text, name_en text, name_uk text, name_ru text, closed boolean, threads bigint)
language plpgsql stable security definer set search_path = ''
as $$
declare
  me uuid := private.forum_viewer();
begin
  return query
    select s.slug, s.name_en, s.name_uk, s.name_ru, s.closed_at is not null, coalesce(counted.threads, 0)
    from public.forum_sections s
    left join (
      select t.topic, count(*) as threads from public.forum_threads t
      where private.can_read_thread(me, t)
      group by t.topic
    ) counted on counted.topic = s.slug
    order by s.created_at, s.slug;
end;
$$;

-- For the sitemap: what a guest can read, the latest activity first.
create function private.forum_sitemap()
returns table (id uuid, last_activity_at timestamptz)
language sql stable security definer set search_path = ''
as $$
  select t.id, t.last_activity_at from public.forum_threads t
  where t.audience = 'everyone' and private.can_read_thread(null, t)
  order by t.last_activity_at desc
  limit 1000;
$$;

-- The API -------------------------------------------------------------------------------------------

create function public.forum_section_list()
returns table (slug text, name_en text, name_uk text, name_ru text, closed boolean, threads bigint)
language sql stable set search_path = ''
as $$ select * from private.forum_section_list(); $$;

create function public.forum_sitemap()
returns table (id uuid, last_activity_at timestamptz)
language sql stable set search_path = ''
as $$ select * from private.forum_sitemap(); $$;

create function public.suggest_forum_section(name text, description text)
returns void
language sql set search_path = ''
as $$ select private.suggest_forum_section(name, description); $$;

create function public.delete_forum_suggestion(suggestion bigint)
returns void
language sql set search_path = ''
as $$ select private.delete_forum_suggestion(suggestion); $$;

create function public.open_forum_section(name_en text, name_uk text, name_ru text, suggestion bigint default null)
returns text
language sql set search_path = ''
as $$ select private.open_forum_section(name_en, name_uk, name_ru, suggestion); $$;

create function public.decline_forum_section(suggestion bigint, answer text)
returns void
language sql set search_path = ''
as $$ select private.decline_forum_section(suggestion, answer); $$;

create function public.rename_forum_section(section text, name_en text, name_uk text, name_ru text)
returns void
language sql set search_path = ''
as $$ select private.rename_forum_section(section, name_en, name_uk, name_ru); $$;

create function public.close_forum_section(section text, closed boolean, reason text)
returns void
language sql set search_path = ''
as $$ select private.close_forum_section(section, closed, reason); $$;

grant execute on function
  private.forum_feed(text, text, timestamptz, uuid), public.forum_feed(text, text, timestamptz, uuid),
  private.forum_thread(uuid), public.forum_thread(uuid),
  private.forum_replies(uuid, timestamptz, uuid), public.forum_replies(uuid, timestamptz, uuid),
  private.forum_week(), public.forum_week(),
  private.forum_section_list(), public.forum_section_list(),
  private.forum_sitemap(), public.forum_sitemap()
to anon, authenticated;

grant execute on function
  private.suggest_forum_section(text, text), public.suggest_forum_section(text, text),
  private.delete_forum_suggestion(bigint), public.delete_forum_suggestion(bigint),
  private.open_forum_section(text, text, text, bigint), public.open_forum_section(text, text, text, bigint),
  private.decline_forum_section(bigint, text), public.decline_forum_section(bigint, text),
  private.rename_forum_section(text, text, text, text), public.rename_forum_section(text, text, text, text),
  private.close_forum_section(text, boolean, text), public.close_forum_section(text, boolean, text)
to authenticated;
