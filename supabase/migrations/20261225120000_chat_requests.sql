-- Asking a friend for a chat (#316, part of #76). Nothing here stores a message or a request: the
-- ask, the answer and a cancellation travel as Realtime broadcasts and are gone once delivered.
--
-- Each person listens on one private broadcast channel, "chat:<their id>". Only the owner may join
-- it, so no one else can read what is sent there. The ask itself is not a client broadcast: it goes
-- through request_chat(), which checks the friendship and a rate limit and then emits it server-side
-- with realtime.send(). So a client can only receive on its own channel, never send on another's.
-- WebRTC connection setup (offers, answers, ICE), where clients do send, comes in a later slice with
-- its own policy; this slice is only the ask, the answer and the cancel.

-- The caller's own channel, the only chat channel they may join. A broken or other topic owns nobody.
create function private.owns_chat_topic(topic text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select (select auth.uid()) is not null and topic = 'chat:' || (select auth.uid());
$$;

grant execute on function private.owns_chat_topic(text) to authenticated;

-- Realtime checks this when a client joins its private channel and when its token is refreshed.
create policy "receive own chat" on realtime.messages
  for select to authenticated
  using (
    realtime.messages.extension = 'broadcast'
    and private.owns_chat_topic((select realtime.topic()))
  );

-- Emits one broadcast to a person's channel. No row is kept: realtime.send delivers it to whoever is
-- listening now and nothing remains.
create function private.signal_chat(person uuid, kind text, body jsonb)
returns void
language sql
security definer
set search_path = ''
as $$
  select realtime.send(body, kind, 'chat:' || person, true);
$$;

-- Asks a friend who is online for a chat. Friends only, both active, neither blocking the other, and
-- rate-limited. The answer is a code, like the friend actions, so a refusal doesn't undo the count.
create function private.request_chat(friend uuid)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := private.require_active_user();
begin
  perform private.check_rate_limit(me, 'chat_request', 30, interval '1 minute');
  if friend = me or not private.are_friends(me, friend) or not private.is_active_user(friend) then
    return 'unavailable';
  end if;
  if exists (
    select 1 from public.blocks
    where (blocker_id = me and blocked_id = friend) or (blocker_id = friend and blocked_id = me)
  ) then
    return 'unavailable';
  end if;
  perform private.signal_chat(friend, 'chat_request', jsonb_build_object('from', me));
  return 'sent';
end;
$$;

-- Accepts or declines an ask. The other side learns only "from" and whether it was accepted.
create function private.respond_chat(requester uuid, accept boolean)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := private.require_active_user();
begin
  perform private.check_rate_limit(me, 'chat_response', 60, interval '1 minute');
  if not private.are_friends(me, requester) then
    return 'unavailable';
  end if;
  perform private.signal_chat(
    requester, 'chat_response', jsonb_build_object('from', me, 'accepted', accept)
  );
  return 'sent';
end;
$$;

-- Withdraws an ask still waiting, so the friend's prompt disappears.
create function private.cancel_chat(friend uuid)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := private.require_active_user();
begin
  if not private.are_friends(me, friend) then
    return 'unavailable';
  end if;
  perform private.signal_chat(friend, 'chat_cancelled', jsonb_build_object('from', me));
  return 'sent';
end;
$$;

create function public.request_chat(friend uuid)
returns text language sql set search_path = ''
as $$ select private.request_chat(friend); $$;

create function public.respond_chat(requester uuid, accept boolean)
returns text language sql set search_path = ''
as $$ select private.respond_chat(requester, accept); $$;

create function public.cancel_chat(friend uuid)
returns text language sql set search_path = ''
as $$ select private.cancel_chat(friend); $$;

grant execute on function
  private.request_chat(uuid),
  private.respond_chat(uuid, boolean),
  private.cancel_chat(uuid),
  public.request_chat(uuid),
  public.respond_chat(uuid, boolean),
  public.cancel_chat(uuid)
to authenticated;
