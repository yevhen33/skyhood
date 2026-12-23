-- Push warnings about dangerous weather (#74), for people with an account. A row in weather_alerts
-- means they are on: deleting it, or the account, deletes the cities, the devices and what was sent.

create table public.weather_alerts (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  kinds text[] not null
    constraint weather_alerts_kinds_known
      check (kinds <@ array['storm', 'wind', 'heat', 'frost', 'rain'] and cardinality(kinds) <= 5),
  -- Nothing is sent between them, by the person's time zone. The same time twice: no quiet hours.
  quiet_from time not null default '22:00',
  quiet_to time not null default '07:00',
  time_zone text not null
    constraint weather_alerts_time_zone_length check (char_length(time_zone) between 1 and 64),
  language text not null
    constraint weather_alerts_language_known check (language in ('en', 'uk', 'ru')),
  temperature_unit text not null
    constraint weather_alerts_temperature_known check (temperature_unit in ('celsius', 'fahrenheit')),
  wind_unit text not null
    constraint weather_alerts_wind_known check (wind_unit in ('ms', 'kmh', 'mph')),
  updated_at timestamptz not null default now()
);

create table public.alert_places (
  user_id uuid not null references public.weather_alerts (user_id) on delete cascade,
  -- The id of the city in the geocoding service. JavaScript reads larger numbers wrong.
  place_id bigint not null
    constraint alert_places_id_known check (place_id between 1 and 9007199254740991),
  name text not null constraint alert_places_name_length check (char_length(name) between 1 and 100),
  -- About a kilometre: the forecast isn't finer, and people of one city share one request.
  latitude numeric(4, 2) not null
    constraint alert_places_latitude check (latitude between -90 and 90),
  longitude numeric(5, 2) not null
    constraint alert_places_longitude check (longitude between -180 and 180),
  primary key (user_id, place_id)
);

-- The browsers to send to. Our server sends requests to these addresses, so only the push services
-- of the browsers are allowed.
create table public.push_devices (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.weather_alerts (user_id) on delete cascade,
  endpoint text not null unique
    constraint push_devices_endpoint_known check (
      char_length(endpoint) <= 1000
      and endpoint ~ '^https://(fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|web\.push\.apple\.com|[a-z0-9-]+\.notify\.windows\.com)/[!-~]+$'
    ),
  p256dh text not null constraint push_devices_p256dh check (p256dh ~ '^[A-Za-z0-9_-]{87}$'),
  auth text not null constraint push_devices_auth check (auth ~ '^[A-Za-z0-9_-]{22}$'),
  created_at timestamptz not null default now()
);
create index push_devices_user_idx on public.push_devices (user_id, created_at);

-- What was sent last, so that the hourly check doesn't repeat itself. A warning is claimed before it
-- is sent and confirmed after: one that reached nobody, or whose sender stopped, is free again soon.
create table private.sent_alerts (
  user_id uuid not null,
  place_id bigint not null,
  kind text not null,
  claimed_at timestamptz not null default now(),
  is_confirmed boolean not null default false,
  primary key (user_id, place_id, kind),
  foreign key (user_id, place_id) references public.alert_places (user_id, place_id) on delete cascade
);

alter table public.weather_alerts enable row level security;
alter table public.alert_places enable row level security;
alter table public.push_devices enable row level security;
alter table private.sent_alerts enable row level security;

grant select, delete on public.weather_alerts to authenticated;
grant select on public.alert_places to authenticated;
-- Without the keys: the browser has its own.
grant select (user_id, endpoint) on public.push_devices to authenticated;

create policy "read own alerts" on public.weather_alerts
  for select to authenticated using ((select auth.uid()) = user_id);
-- Open to suspended people too: anyone may turn them off.
create policy "turn off own alerts" on public.weather_alerts
  for delete to authenticated using ((select auth.uid()) = user_id);
create policy "read own alert places" on public.alert_places
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "read own devices" on public.push_devices
  for select to authenticated using ((select auth.uid()) = user_id);

-- Saves all settings at once, and turns the warnings on. `places`: [{id, name, latitude, longitude}].
create function private.save_weather_alerts(
  kinds text[], quiet_from time, quiet_to time, time_zone text, language text,
  temperature_unit text, wind_unit text, places jsonb
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := private.require_active_user();
begin
  if not exists (select 1 from pg_catalog.pg_timezone_names z where z.name = time_zone) then
    raise exception using errcode = 'PT400', message = 'invalid_time_zone';
  end if;
  if places is null or jsonb_typeof(places) <> 'array' or jsonb_array_length(places) > 5 then
    raise exception using errcode = 'PT400', message = 'invalid_places';
  end if;

  insert into public.weather_alerts
    (user_id, kinds, quiet_from, quiet_to, time_zone, language, temperature_unit, wind_unit)
  values (me, kinds, quiet_from, quiet_to, time_zone, language, temperature_unit, wind_unit)
  on conflict (user_id) do update set
    kinds = excluded.kinds, quiet_from = excluded.quiet_from, quiet_to = excluded.quiet_to,
    time_zone = excluded.time_zone, language = excluded.language,
    temperature_unit = excluded.temperature_unit, wind_unit = excluded.wind_unit,
    updated_at = now();

  -- A city that stays keeps its row: what was sent about it goes with the row.
  delete from public.alert_places p
  where p.user_id = me
    and p.place_id not in (select (place ->> 'id')::bigint from jsonb_array_elements(places) place);
  insert into public.alert_places (user_id, place_id, name, latitude, longitude)
  select distinct on (place.id)
    me, place.id, btrim(place.name), round(place.latitude, 2), round(place.longitude, 2)
  from jsonb_to_recordset(places) as place (id bigint, name text, latitude numeric, longitude numeric)
  order by place.id
  on conflict (user_id, place_id) do update set
    name = excluded.name, latitude = excluded.latitude, longitude = excluded.longitude;
end;
$$;

-- Adds this browser. A browser has one address, whoever is signed in: it moves to the last of them.
create function private.add_push_device(endpoint text, p256dh text, auth text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := private.require_active_user();
begin
  -- Also makes two browsers of one person wait for each other, so the limit below holds.
  perform 1 from public.weather_alerts a where a.user_id = me for update;
  if not found then
    raise exception using errcode = 'PT409', message = 'alerts_off';
  end if;

  insert into public.push_devices (user_id, endpoint, p256dh, auth, created_at)
  values (me, endpoint, p256dh, auth, clock_timestamp())
  on conflict on constraint push_devices_endpoint_key do update set
    user_id = excluded.user_id, p256dh = excluded.p256dh, auth = excluded.auth,
    created_at = excluded.created_at;

  -- Browsers that were reset leave their old address behind.
  delete from public.push_devices d
  where d.user_id = me and d.id not in (
    select latest.id from public.push_devices latest
    where latest.user_id = me order by latest.created_at desc, latest.id limit 10
  );
end;
$$;

create function private.remove_push_device(endpoint text)
returns void
language sql
security definer
set search_path = ''
as $$
  delete from public.push_devices d
  where d.user_id = (select auth.uid()) and d.endpoint = remove_push_device.endpoint;
$$;

create function public.save_weather_alerts(
  kinds text[], quiet_from time, quiet_to time, time_zone text, language text,
  temperature_unit text, wind_unit text, places jsonb
)
returns void
language sql set search_path = ''
as $$
  select private.save_weather_alerts(
    kinds, quiet_from, quiet_to, time_zone, language, temperature_unit, wind_unit, places
  );
$$;

create function public.add_push_device(endpoint text, p256dh text, auth text)
returns void
language sql set search_path = ''
as $$ select private.add_push_device(endpoint, p256dh, auth); $$;

create function public.remove_push_device(endpoint text)
returns void
language sql set search_path = ''
as $$ select private.remove_push_device(endpoint); $$;

grant execute on function
  private.save_weather_alerts(text[], time, time, text, text, text, text, jsonb),
  private.add_push_device(text, text, text),
  private.remove_push_device(text),
  public.save_weather_alerts(text[], time, time, text, text, text, text, jsonb),
  public.add_push_device(text, text, text),
  public.remove_push_device(text)
to authenticated;

-- For api/push-check.ts, which has the secret key.

create function private.is_quiet(quiet_from time, quiet_to time, local_time time)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select case
    when quiet_from <= quiet_to then local_time >= quiet_from and local_time < quiet_to
    -- Over midnight.
    else local_time >= quiet_from or local_time < quiet_to
  end;
$$;

-- Everyone who can get a warning now, with their cities and devices. One JSON value, because the API
-- cuts long lists of rows.
create function private.list_alert_checks()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'user_id', a.user_id,
    'kinds', a.kinds,
    'language', a.language,
    'temperature_unit', a.temperature_unit,
    'wind_unit', a.wind_unit,
    -- Null without quiet hours. A phone that is offline must not get a warning after they begin.
    'seconds_until_quiet', case when a.quiet_from <> a.quiet_to then
      (86400 + floor(extract(epoch from a.quiet_from - local.time))::integer) % 86400 end,
    'places', places.list,
    'devices', devices.list
  )), '[]')
  from public.weather_alerts a
  -- A join, so that a time zone that no longer exists leaves out one person and doesn't stop all.
  join pg_catalog.pg_timezone_names z on z.name = a.time_zone
  cross join lateral (select ((now() at time zone 'utc') + z.utc_offset)::time as time) local
  cross join lateral (
    select jsonb_agg(jsonb_build_object(
      'id', p.place_id, 'name', p.name, 'latitude', p.latitude, 'longitude', p.longitude
    )) as list
    from public.alert_places p where p.user_id = a.user_id
  ) places
  cross join lateral (
    select jsonb_agg(jsonb_build_object(
      'id', d.id, 'endpoint', d.endpoint, 'p256dh', d.p256dh, 'auth', d.auth
    )) as list
    from public.push_devices d where d.user_id = a.user_id
  ) devices
  where cardinality(a.kinds) > 0
    and places.list is not null
    and devices.list is not null
    and private.is_active_user(a.user_id)
    and not private.is_quiet(a.quiet_from, a.quiet_to, local.time);
$$;

-- Returns the warnings that weren't sent yet and claims them, so that two checks at once don't send
-- the same. `alerts`: [{user_id, place_id, kind}].
create function private.claim_alerts(alerts jsonb)
returns jsonb
language sql
security definer
set search_path = ''
as $$
  with claimed as (
    insert into private.sent_alerts as sent (user_id, place_id, kind)
    select distinct a.user_id, a.place_id, a.kind
    from jsonb_to_recordset(alerts) as a (user_id uuid, place_id bigint, kind text)
    -- Turned off or removed in the meantime.
    join public.alert_places p on p.user_id = a.user_id and p.place_id = a.place_id
    on conflict (user_id, place_id, kind) do update set claimed_at = now(), is_confirmed = false
      -- The next hourly check can take an unconfirmed one.
      where sent.claimed_at <= now()
        - case when sent.is_confirmed then interval '20 hours' else interval '50 minutes' end
    returning sent.user_id, sent.place_id, sent.kind
  )
  select coalesce(jsonb_agg(to_jsonb(claimed)), '[]') from claimed;
$$;

-- After sending: confirms the warnings that reached a device, and deletes the addresses that the push
-- service no longer knows.
create function private.finish_alerts(delivered jsonb, gone_devices uuid[])
returns void
language sql
security definer
set search_path = ''
as $$
  update private.sent_alerts sent set is_confirmed = true
  from jsonb_to_recordset(delivered) as a (user_id uuid, place_id bigint, kind text)
  where sent.user_id = a.user_id and sent.place_id = a.place_id and sent.kind = a.kind;
  delete from public.push_devices where id = any (gone_devices);
$$;

create function public.list_alert_checks()
returns jsonb
language sql stable set search_path = ''
as $$ select private.list_alert_checks(); $$;

create function public.claim_alerts(alerts jsonb)
returns jsonb
language sql set search_path = ''
as $$ select private.claim_alerts(alerts); $$;

create function public.finish_alerts(delivered jsonb, gone_devices uuid[])
returns void
language sql set search_path = ''
as $$ select private.finish_alerts(delivered, gone_devices); $$;

grant usage on schema private to service_role;
grant execute on function
  private.list_alert_checks(),
  private.claim_alerts(jsonb),
  private.finish_alerts(jsonb, uuid[]),
  public.list_alert_checks(),
  public.claim_alerts(jsonb),
  public.finish_alerts(jsonb, uuid[])
to service_role;

-- The schedule. The address of api/push-check.ts and its secret are in Vault, under the names below.
-- Without them, as in a local database, nothing is called.
create extension if not exists pg_net with schema extensions;

create function private.request_alert_check()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  check_url text;
  check_secret text;
begin
  select decrypted_secret into check_url from vault.decrypted_secrets where name = 'push_check_url';
  select decrypted_secret into check_secret
  from vault.decrypted_secrets where name = 'push_check_secret';
  if check_url is null or check_secret is null
    or not exists (select 1 from public.push_devices) then
    return;
  end if;
  perform net.http_post(
    url := check_url,
    headers := jsonb_build_object(
      'Content-Type', 'application/json', 'Authorization', 'Bearer ' || check_secret
    ),
    timeout_milliseconds := 60000
  );
end;
$$;

-- Not on the hour, when everyone's schedules run.
select cron.schedule('check-weather-alerts', '7 * * * *', 'select private.request_alert_check()');
