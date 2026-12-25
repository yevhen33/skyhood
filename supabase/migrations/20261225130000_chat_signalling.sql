-- WebRTC connection setup between two friends (#317, part of #76). Once an ask is accepted, the two
-- browsers exchange an offer and an answer to connect directly. That setup data (session
-- descriptions with their ICE candidates) passes through here and is never stored: like the ask, it
-- travels as a Realtime broadcast on the friend's own channel and is gone once delivered.
--
-- Messages and photos themselves never come here: they go over the direct WebRTC channel, browser
-- to browser. This only carries the handshake that opens that channel.

-- Sends one piece of connection setup to a friend's channel. Same rules as an ask: friends only,
-- both active, neither blocking, rate-limited. The body (an offer or an answer) is passed straight
-- through; the server only stamps who it is "from".
create function private.signal_peer(friend uuid, body jsonb)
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
  perform private.signal_chat(friend, 'chat_signal', jsonb_build_object('from', me) || body);
  return 'sent';
end;
$$;

create function public.signal_peer(friend uuid, body jsonb)
returns text language sql set search_path = ''
as $$ select private.signal_peer(friend, body); $$;

grant execute on function
  private.signal_peer(uuid, jsonb),
  public.signal_peer(uuid, jsonb)
to authenticated;
