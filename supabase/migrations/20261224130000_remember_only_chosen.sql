-- While the status is hidden, remembers that it was only for chosen friends. The list alone can't
-- tell: it may be empty, or become empty when a friendship ends.
alter table public.profiles add column presence_only_chosen boolean not null default false;

update public.profiles p set presence_only_chosen = true
where p.presence = 'chosen'
   or (p.presence = 'nobody'
     and exists (select 1 from public.presence_chosen c where c.owner_id = p.id));

-- One more argument, which older versions of the app leave out: then it is worked out.
drop function public.set_presence(text, uuid[]);
drop function private.set_presence(text, uuid[]);

create function private.set_presence(new_presence text, chosen uuid[], only_chosen boolean)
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

  update public.profiles set
    presence = new_presence,
    presence_only_chosen = case new_presence
      when 'friends' then false
      when 'chosen' then true
      else coalesce(
        only_chosen, presence_only_chosen or cardinality(coalesce(chosen, '{}')) > 0
      )
    end
  where id = me;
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

create function public.set_presence(visibility text, chosen uuid[], only_chosen boolean default null)
returns void
language sql set search_path = ''
as $$ select private.set_presence(visibility, chosen, only_chosen); $$;

grant execute on function
  private.set_presence(text, uuid[], boolean),
  public.set_presence(text, uuid[], boolean)
to authenticated;
