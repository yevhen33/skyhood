-- News of any kind beside the natural events (#387): an admin opens sections, writes short news in the
-- three languages of the site and attaches feeds of other sites. Everyone reads them through /api/news.

create table public.news_sections (
  -- In addresses, so it never changes.
  slug text primary key
    constraint news_sections_slug_format check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(slug) <= 44),
  name_en text not null constraint news_sections_name_en_length check (char_length(name_en) between 2 and 40),
  name_uk text not null constraint news_sections_name_uk_length check (char_length(name_uk) between 2 and 40),
  name_ru text not null constraint news_sections_name_ru_length check (char_length(name_ru) between 2 and 40),
  created_at timestamptz not null default now(),
  -- Neither the section nor its news are on the site.
  closed_at timestamptz
);

create table public.news_posts (
  id bigint generated always as identity primary key,
  section text not null references public.news_sections (slug),
  title_en text not null constraint news_posts_title_en_length check (char_length(title_en) between 1 and 120),
  title_uk text not null constraint news_posts_title_uk_length check (char_length(title_uk) between 1 and 120),
  title_ru text not null constraint news_posts_title_ru_length check (char_length(title_ru) between 1 and 120),
  body_en text not null constraint news_posts_body_en_length check (char_length(body_en) between 1 and 600),
  body_uk text not null constraint news_posts_body_uk_length check (char_length(body_uk) between 1 and 600),
  body_ru text not null constraint news_posts_body_ru_length check (char_length(body_ru) between 1 and 600),
  url text constraint news_posts_url_format check (url ~ '^https://[^\s"<>]+$' and char_length(url) <= 500),
  created_at timestamptz not null default now()
);

create index news_posts_section_idx on public.news_posts (section, created_at desc);
create index news_posts_created_at_idx on public.news_posts (created_at desc);

create table public.news_feeds (
  id bigint generated always as identity primary key,
  section text not null references public.news_sections (slug),
  -- The site, as readers see it beside each headline.
  name text not null constraint news_feeds_name_length check (char_length(name) between 2 and 40),
  -- A host name with a dot and letters at its end: no ports, no sign-ins, no addresses in numbers.
  url text not null constraint news_feeds_url_unique unique
    constraint news_feeds_url_format check (
      url ~* '^https://([a-z0-9]([a-z0-9-]*[a-z0-9])?\.)+[a-z][a-z0-9-]*[a-z0-9]/[^\s"<>]*$' and char_length(url) <= 500
    ),
  -- Where the site allows it: checked by the admin who adds the feed.
  terms_url text not null constraint news_feeds_terms_url_format
    check (terms_url ~ '^https://[^\s"<>]+$' and char_length(terms_url) <= 500),
  created_at timestamptz not null default now()
);

create index news_feeds_section_idx on public.news_feeds (section);

alter table public.news_sections enable row level security;
alter table public.news_posts enable row level security;
alter table public.news_feeds enable row level security;
grant select on public.news_sections, public.news_posts, public.news_feeds to authenticated;

create policy "admins read news sections" on public.news_sections
  for select to authenticated using ((select private.is_admin()));
create policy "admins read news posts" on public.news_posts
  for select to authenticated using ((select private.is_admin()));
create policy "admins read news feeds" on public.news_feeds
  for select to authenticated using ((select private.is_admin()));

alter table public.moderation_actions
  drop constraint moderation_actions_action_known,
  add constraint moderation_actions_action_known check (action in (
    'take_reports', 'close_reports', 'suspend', 'ban', 'lift', 'hide_name', 'set_role',
    'delete_account', 'hide_news', 'pin_news', 'unhide_news', 'unpin_news', 'show_content',
    'open_section', 'rename_section', 'close_section', 'reopen_section', 'decline_section',
    'open_news_section', 'rename_news_section', 'close_news_section', 'reopen_news_section',
    'publish_post', 'edit_post', 'remove_post', 'add_feed', 'remove_feed'
  ));

-- Sections ------------------------------------------------------------------------------------------

-- `section` is the one to rename, or null for a new one.
create function private.save_news_section(section text, name_en text, name_uk text, name_ru text)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  en text := private.clean_name(name_en);
  uk text := private.clean_name(name_uk);
  ru text := private.clean_name(name_ru);
  old_name text;
  base text;
  added text;
  attempt integer := 1;
begin
  perform private.require_admin();
  perform private.check_section_names(en, uk, ru);
  -- Two sections opened at the same moment must not get the same name or address.
  lock table public.news_sections in share row exclusive mode;
  if section is not null then
    select s.name_en into old_name from public.news_sections s where s.slug = section;
    if not found then
      raise exception using errcode = 'PT404', message = 'section_not_found';
    end if;
  end if;
  if exists (
    select 1 from public.news_sections s
    where s.slug is distinct from section
      and (lower(s.name_en) = lower(en) or lower(s.name_uk) = lower(uk) or lower(s.name_ru) = lower(ru))
  ) then
    raise exception using errcode = 'PT409', message = 'section_exists';
  end if;
  if section is not null then
    update public.news_sections s set name_en = en, name_uk = uk, name_ru = ru where s.slug = section;
    perform private.log_action(auth.uid(), null, 'rename_news_section', old_name,
      jsonb_build_object('title', en, 'section', section));
    return;
  end if;
  base := coalesce(nullif(btrim(regexp_replace(lower(en), '[^a-z0-9]+', '-', 'g'), '-'), ''), 'section');
  added := base;
  while exists (select 1 from public.news_sections s where s.slug = added) loop
    attempt := attempt + 1;
    added := base || '-' || attempt;
  end loop;
  insert into public.news_sections (slug, name_en, name_uk, name_ru) values (added, en, uk, ru);
  perform private.log_action(auth.uid(), null, 'open_news_section', en,
    jsonb_build_object('title', en, 'section', added));
end;
$$;

create function private.close_news_section(section text, closed boolean, reason text)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  why text := private.clean_reason(reason);
  name text;
begin
  perform private.require_admin();
  update public.news_sections s set closed_at = case when closed then now() end
  where s.slug = section and (s.closed_at is null) = closed
  returning s.name_en into name;
  if not found then
    raise exception using errcode = 'PT404', message = 'section_not_found';
  end if;
  perform private.log_action(auth.uid(), null,
    case when closed then 'close_news_section' else 'reopen_news_section' end, why,
    jsonb_build_object('title', name, 'section', section));
end;
$$;

-- Written news --------------------------------------------------------------------------------------

-- `post` is the one to change, or null for a new one. `titles` and `bodies` are in the order en, uk, ru.
create function private.save_news_post(post bigint, section text, titles text[], bodies text[], url text)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  link text := nullif(btrim(url), '');
  item text;
begin
  perform private.require_admin();
  if cardinality(titles) is distinct from 3 or cardinality(bodies) is distinct from 3 then
    raise exception using errcode = 'PT400', message = 'invalid_post';
  end if;
  for i in 1..3 loop
    titles[i] := private.clean_name(titles[i]);
    bodies[i] := btrim(replace(bodies[i], E'\r\n', E'\n'), E' \n\t');
    if titles[i] is null or char_length(titles[i]) not between 1 and 120
      or bodies[i] is null or char_length(bodies[i]) not between 1 and 600 then
      raise exception using errcode = 'PT400', message = 'invalid_post';
    end if;
  end loop;
  if link is not null and (link !~ '^https://[^\s"<>]+$' or char_length(link) > 500) then
    raise exception using errcode = 'PT400', message = 'invalid_link';
  end if;
  if not exists (select 1 from public.news_sections s where s.slug = save_news_post.section) then
    raise exception using errcode = 'PT404', message = 'section_not_found';
  end if;
  if post is null then
    insert into public.news_posts (
      section, title_en, title_uk, title_ru, body_en, body_uk, body_ru, url
    ) values (
      save_news_post.section, titles[1], titles[2], titles[3], bodies[1], bodies[2], bodies[3], link
    );
    item := 'publish_post';
  else
    update public.news_posts p set
      section = save_news_post.section, title_en = titles[1], title_uk = titles[2], title_ru = titles[3],
      body_en = bodies[1], body_uk = bodies[2], body_ru = bodies[3], url = link
    where p.id = post;
    if not found then
      raise exception using errcode = 'PT404', message = 'post_not_found';
    end if;
    item := 'edit_post';
  end if;
  perform private.log_action(auth.uid(), null, item, titles[1],
    jsonb_build_object('title', titles[1], 'section', save_news_post.section));
end;
$$;

create function private.remove_news_post(post bigint, reason text)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  why text := private.clean_reason(reason);
  heading text;
begin
  perform private.require_admin();
  delete from public.news_posts p where p.id = post returning p.title_en into heading;
  if not found then
    raise exception using errcode = 'PT404', message = 'post_not_found';
  end if;
  perform private.log_action(auth.uid(), null, 'remove_post', why, jsonb_build_object('title', heading));
end;
$$;

-- Feeds ---------------------------------------------------------------------------------------------

create function private.add_news_feed(section text, name text, url text, terms_url text)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  site text := private.clean_name(name);
  address text := btrim(url);
  terms text := btrim(terms_url);
begin
  perform private.require_admin();
  if site is null or char_length(site) not between 2 and 40 then
    raise exception using errcode = 'PT400', message = 'invalid_feed';
  end if;
  if address is null or char_length(address) > 500
    or address !~* '^https://([a-z0-9]([a-z0-9-]*[a-z0-9])?\.)+[a-z][a-z0-9-]*[a-z0-9]/[^\s"<>]*$'
    or terms is null or char_length(terms) > 500 or terms !~ '^https://[^\s"<>]+$' then
    raise exception using errcode = 'PT400', message = 'invalid_link';
  end if;
  lock table public.news_feeds in share row exclusive mode;
  -- /api/news reads them all at once and waits for the slowest.
  if (select count(*) from public.news_feeds) >= 10 then
    raise exception using errcode = 'PT409', message = 'too_many_feeds';
  end if;
  if exists (select 1 from public.news_feeds f where f.url = address) then
    raise exception using errcode = 'PT409', message = 'feed_exists';
  end if;
  if not exists (select 1 from public.news_sections s where s.slug = add_news_feed.section) then
    raise exception using errcode = 'PT404', message = 'section_not_found';
  end if;
  insert into public.news_feeds (section, name, url, terms_url)
  values (add_news_feed.section, site, address, terms);
  perform private.log_action(auth.uid(), null, 'add_feed', address,
    jsonb_build_object('title', site, 'section', add_news_feed.section, 'terms', terms));
end;
$$;

create function private.remove_news_feed(feed bigint, reason text)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  why text := private.clean_reason(reason);
  site text;
begin
  perform private.require_admin();
  delete from public.news_feeds f where f.id = feed returning f.name into site;
  if not found then
    raise exception using errcode = 'PT404', message = 'feed_not_found';
  end if;
  perform private.log_action(auth.uid(), null, 'remove_feed', why, jsonb_build_object('title', site));
end;
$$;

-- Reading -------------------------------------------------------------------------------------------

-- Everything /api/news needs, in one request. Nothing about who wrote it.
create function private.public_news()
returns jsonb
language sql stable security definer set search_path = ''
as $$
  select jsonb_build_object(
    'sections', coalesce((
      select jsonb_agg(jsonb_build_object(
        'slug', s.slug, 'names', jsonb_build_object('en', s.name_en, 'uk', s.name_uk, 'ru', s.name_ru)
      ) order by s.created_at, s.slug)
      from public.news_sections s where s.closed_at is null
    ), '[]'),
    'posts', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', p.id, 'section', p.section, 'time', p.created_at, 'url', p.url,
        'titles', jsonb_build_object('en', p.title_en, 'uk', p.title_uk, 'ru', p.title_ru),
        'bodies', jsonb_build_object('en', p.body_en, 'uk', p.body_uk, 'ru', p.body_ru)
      ) order by p.created_at desc, p.id desc)
      from (
        -- The newest of every section always, then three of each: a busy section can't empty a quiet one.
        select * from (
          select n.*, row_number() over (partition by n.section order by n.created_at desc, n.id desc) as place
          from public.news_posts n
          join public.news_sections s on s.slug = n.section and s.closed_at is null
        ) r
        order by r.place > 1, r.place > 3, r.created_at desc, r.id desc
        limit greatest(20, (select count(*) from public.news_sections))
      ) p
    ), '[]'),
    'feeds', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', f.id, 'section', f.section, 'name', f.name, 'url', f.url
      ) order by f.id)
      from public.news_feeds f
      join public.news_sections s on s.slug = f.section and s.closed_at is null
    ), '[]')
  );
$$;

-- The API -------------------------------------------------------------------------------------------

create function public.save_news_section(name_en text, name_uk text, name_ru text, section text default null)
returns void language sql set search_path = ''
as $$ select private.save_news_section(section, name_en, name_uk, name_ru); $$;

create function public.close_news_section(section text, closed boolean, reason text)
returns void language sql set search_path = ''
as $$ select private.close_news_section(section, closed, reason); $$;

create function public.save_news_post(section text, titles text[], bodies text[], url text default null, post bigint default null)
returns void language sql set search_path = ''
as $$ select private.save_news_post(post, section, titles, bodies, url); $$;

create function public.remove_news_post(post bigint, reason text)
returns void language sql set search_path = ''
as $$ select private.remove_news_post(post, reason); $$;

create function public.add_news_feed(section text, name text, url text, terms_url text)
returns void language sql set search_path = ''
as $$ select private.add_news_feed(section, name, url, terms_url); $$;

create function public.remove_news_feed(feed bigint, reason text)
returns void language sql set search_path = ''
as $$ select private.remove_news_feed(feed, reason); $$;

create function public.public_news()
returns jsonb language sql stable set search_path = ''
as $$ select private.public_news(); $$;

grant execute on function
  private.save_news_section(text, text, text, text), public.save_news_section(text, text, text, text),
  private.close_news_section(text, boolean, text), public.close_news_section(text, boolean, text),
  private.save_news_post(bigint, text, text[], text[], text),
  public.save_news_post(text, text[], text[], text, bigint),
  private.remove_news_post(bigint, text), public.remove_news_post(bigint, text),
  private.add_news_feed(text, text, text, text), public.add_news_feed(text, text, text, text),
  private.remove_news_feed(bigint, text), public.remove_news_feed(bigint, text)
to authenticated;

grant execute on function private.public_news(), public.public_news() to anon, authenticated;
