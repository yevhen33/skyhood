-- Hiding the status keeps the friends chosen before (#264), so that showing it again starts
-- from the same choice. They still don't see it: only the setting 'chosen' uses the list.
create or replace function private.set_presence(new_presence text, chosen uuid[])
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := private.require_active_user();
  seen_by uuid[];
begin
  if new_presence is null or new_presence not in ('friends', 'chosen', 'nobody') then
    raise exception using errcode = 'PT400', message = 'invalid_presence';
  end if;
  perform private.check_rate_limit(me, 'set_presence_hour', 30, interval '1 hour');
  select array_agg(f.person) into seen_by
  from (
    select case when user_a = me then user_b else user_a end as person
    from public.friendships where me in (user_a, user_b)
  ) f
  where private.shows_presence_to(me, f.person);

  update public.profiles set presence = new_presence where id = me;
  delete from public.presence_chosen where owner_id = me;
  if new_presence <> 'friends' then
    insert into public.presence_chosen (owner_id, friend_id)
    select distinct me, person
    from unnest(coalesce(chosen, '{}')) as person
    where private.are_friends(me, person);
  end if;
  perform private.move_presence(me);
  update public.profiles p set presence_epoch = p.presence_epoch + 1
  where p.id = any (seen_by) and not private.shows_presence_to(me, p.id);
end;
$$;
