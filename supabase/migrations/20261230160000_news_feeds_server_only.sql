-- The address of a feed can hold a personal key, and public_news() gave it to everyone who asked. Now only
-- the server reads the addresses, with its secret key.

create or replace function private.public_news()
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
    ), '[]')
  );
$$;

create function private.news_feeds_to_read()
returns jsonb
language sql stable security definer set search_path = ''
as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', f.id, 'section', f.section, 'name', f.name, 'url', f.url
  ) order by f.id), '[]')
  from public.news_feeds f
  join public.news_sections s on s.slug = f.section and s.closed_at is null;
$$;

create function public.news_feeds_to_read()
returns jsonb language sql stable set search_path = ''
as $$ select private.news_feeds_to_read(); $$;

grant execute on function private.news_feeds_to_read(), public.news_feeds_to_read() to service_role;
