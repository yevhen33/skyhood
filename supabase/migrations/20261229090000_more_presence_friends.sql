-- The online status of more than 99 friends (#366). Realtime allows 100 channels per connection, so
-- the app opens a second and a third one when they are needed. The number is what the app splits
-- into connections in src/api/presence.ts. It has an end because the connections of a whole project
-- are limited too. Rights stay as they were: `create or replace` keeps the owner and the grants.
create or replace function private.presence_friends()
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
  order by f.created_at desc, f.person
  limit 290;
$$;
