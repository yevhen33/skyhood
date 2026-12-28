-- A second storm on the same day is news too (#279), so a claim remembers when its danger starts.
-- Null: it was already there when it was claimed.
alter table private.sent_alerts add column starts_at timestamptz;

create or replace function private.claim_alerts(alerts jsonb)
returns jsonb
language sql
security definer
set search_path = ''
as $$
  with claimed as (
    insert into private.sent_alerts as sent (user_id, place_id, kind, starts_at)
    select a.user_id, a.place_id, a.kind, min(a.starts_at)
    from jsonb_to_recordset(alerts)
      as a (user_id uuid, place_id bigint, kind text, starts_at timestamptz)
    -- Turned off or removed in the meantime.
    join public.alert_places p on p.user_id = a.user_id and p.place_id = a.place_id
    group by a.user_id, a.place_id, a.kind
    on conflict (user_id, place_id, kind) do update
      set claimed_at = now(), is_confirmed = false, starts_at = excluded.starts_at
      -- The next hourly check can take an unconfirmed one.
      where sent.claimed_at <= now()
          - case when sent.is_confirmed then interval '20 hours' else interval '50 minutes' end
        -- Another danger, not a forecast that has moved a little. The hours until it are free of
        -- it, so three of them also mean that the last one is over.
        or (sent.is_confirmed
          and excluded.starts_at >= coalesce(sent.starts_at, sent.claimed_at) + interval '6 hours'
          and excluded.starts_at >= now() + interval '3 hours')
    returning sent.user_id, sent.place_id, sent.kind
  )
  select coalesce(jsonb_agg(to_jsonb(claimed)), '[]') from claimed;
$$;
