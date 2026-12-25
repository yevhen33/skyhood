-- Fix: the server must own the "from" of a chat signal (#322 review). signal_peer passed the client's
-- body straight through with `jsonb_build_object('from', me) || body`, but jsonb `||` lets the right
-- side win on a shared key, so a client could put its own `from` in body and override the server's.
-- A friend could then forge a signal that looks like it comes from a third party and inject SDP into
-- the victim's session with that person. Concatenating the other way round makes the server's `from`
-- always win.
create or replace function private.signal_peer(friend uuid, body jsonb)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := private.require_active_user();
begin
  perform private.check_rate_limit(me, 'chat_signal', 60, interval '1 minute');
  if not private.are_friends(me, friend) or not private.is_active_user(friend) then
    return 'unavailable';
  end if;
  if exists (
    select 1 from public.blocks
    where (blocker_id = me and blocked_id = friend) or (blocker_id = friend and blocked_id = me)
  ) then
    return 'unavailable';
  end if;
  -- body first, server's "from" last, so the server value always wins over any client-supplied one.
  perform private.signal_chat(friend, 'chat_signal', body || jsonb_build_object('from', me));
  return 'sent';
end;
$$;
