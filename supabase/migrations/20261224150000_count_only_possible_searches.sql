-- Text that can't be a username finds nobody, so it uses up no search limit either (#275).
create or replace function private.count_search(query text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := private.require_active_user();
  wanted text := private.search_prefix(query);
begin
  if wanted is null then
    return;
  end if;
  perform private.check_search_limits(me);
  insert into private.counted_searches (user_id, prefix) values (me, wanted);
end;
$$;
