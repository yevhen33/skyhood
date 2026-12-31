-- The forum list gets a fourth view (#314): what has been discussed the most in the last 30 days. It is
-- one page of 20 without a next one, so the function keeps its signature.
create or replace function private.forum_feed(scope text, only_topic text, before_time timestamptz, before_id uuid)
returns setof private.forum_thread_row
language plpgsql stable security definer set search_path = ''
as $$
declare
  me uuid := private.forum_viewer();
begin
  if scope is null or scope not in ('all', 'discussed', 'friends', 'mine') then
    raise exception using errcode = 'PT400', message = 'invalid_scope';
  end if;
  if me is null and scope not in ('all', 'discussed') then
    raise exception using errcode = 'PT403', message = 'account_not_active';
  end if;

  if scope = 'discussed' then
    -- As in forum_week: who may read which reply is checked only for the busiest conversations.
    return query
      select v.*
      from (
        select t.id
        from (
          select p.thread_id, count(*) as replies from public.forum_posts p
          where p.created_at > now() - interval '30 days'
          group by p.thread_id
          order by count(*) desc
          offset 0
        ) counted
        join lateral (
          select * from public.forum_threads t
          where t.id = counted.thread_id and (only_topic is null or t.topic = only_topic)
        ) t on private.can_read_thread(me, t::public.forum_threads)
        order by counted.replies desc, t.last_activity_at desc
        limit 20
      ) busy
      join public.forum_threads t on t.id = busy.id
      cross join lateral (
        select count(*) as replies from public.forum_posts p
        where p.thread_id = t.id and p.created_at > now() - interval '30 days' and private.can_read_post(me, p)
      ) readable
      cross join lateral private.forum_thread_view(me, t, 400) v
      where readable.replies > 0
      order by readable.replies desc, t.last_activity_at desc, t.id desc;
    return;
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
