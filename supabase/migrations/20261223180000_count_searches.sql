-- A people search can be counted in a call of its own, before it runs. A caller can make a call that
-- returns rows fail at the end, for example with a cast, and that undoes everything it wrote.
-- The first of two steps: a search that wasn't counted before still counts itself, for the app as it
-- was until now.

-- One row per counted search, until it runs.
create table private.counted_searches (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  prefix text not null,
  counted_at timestamptz not null default now()
);
create index counted_searches_user_idx on private.counted_searches (user_id, prefix);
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

create function private.check_search_limits(person uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  -- The daily limit is what makes copying the user list slow.
  perform private.check_rate_limit(person, 'search_minute', 30, interval '1 minute');
  perform private.check_rate_limit(person, 'search_day', 500, interval '1 day');
end;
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
  perform private.check_search_limits(me);
  if wanted is not null then
    insert into private.counted_searches (user_id, prefix) values (me, wanted);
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
    perform private.check_search_limits(me);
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

-- What was typed goes away even if the search never ran. Run by pg_cron, never through the API.
create function private.delete_old_searches()
returns void
language sql
security definer
set search_path = ''
as $$ delete from private.counted_searches where counted_at <= now() - interval '1 minute'; $$;

select cron.schedule(
  'delete-old-searches', '*/10 * * * *', 'select private.delete_old_searches()'
);
