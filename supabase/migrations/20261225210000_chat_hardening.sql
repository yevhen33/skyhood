-- Limits for the chat functions (#322): everyone who is signed in can call them, also where the chat
-- itself is still switched off.

-- realtime.send() stores what it delivers, and Supabase keeps it for days. For a chat that is who asked
-- whom, and connection setup with IP addresses. Nobody needs it once it's delivered.
create function private.delete_chat_signals()
returns void
language sql
security definer
set search_path = ''
as $$
  delete from realtime.messages
  where topic like 'chat:%' and inserted_at < (now() at time zone 'utc') - interval '2 minutes';
$$;

select cron.schedule('delete-chat-signals', '*/5 * * * *', 'select private.delete_chat_signals()');

-- Only the two fields of an offer or an answer, of a size they really have. Anything else gets an
-- answer instead of an error, which would undo the count. One chat needs one call from each side.
create or replace function private.signal_peer(friend uuid, body jsonb)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := private.require_active_user();
begin
  perform private.check_rate_limit(me, 'chat_signal', 20, interval '1 minute');
  if coalesce(body ->> 'kind', '') not in ('offer', 'answer')
    or jsonb_typeof(body -> 'sdp') is distinct from 'string'
    or char_length(body ->> 'sdp') > 20000 then
    return 'unavailable';
  end if;
  if not private.are_friends(me, friend) or not private.is_active_user(friend) then
    return 'unavailable';
  end if;
  if exists (
    select 1 from public.blocks
    where (blocker_id = me and blocked_id = friend) or (blocker_id = friend and blocked_id = me)
  ) then
    return 'unavailable';
  end if;
  perform private.signal_chat(friend, 'chat_signal', jsonb_build_object(
    'from', me, 'kind', body ->> 'kind', 'sdp', body ->> 'sdp'
  ));
  return 'sent';
end;
$$;

create or replace function private.cancel_chat(friend uuid)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := private.require_active_user();
begin
  perform private.check_rate_limit(me, 'chat_cancel', 30, interval '1 minute');
  if not private.are_friends(me, friend) then
    return 'unavailable';
  end if;
  perform private.signal_chat(friend, 'chat_cancelled', jsonb_build_object('from', me));
  return 'sent';
end;
$$;
