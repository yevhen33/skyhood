-- Favorite cities and units shared by the devices of a person (#73). Off until they turn it on. A row
-- in synced_settings means it's on: deleting it, or the account, deletes the cities too.

create table public.synced_settings (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  -- Stays the same until the copy is deleted: a device must not take the cities missing from a new
  -- copy for cities that were removed.
  copy_id uuid not null default gen_random_uuid(),
  temperature_unit text not null
    constraint synced_settings_temperature_known check (temperature_unit in ('celsius', 'fahrenheit')),
  wind_unit text not null
    constraint synced_settings_wind_known check (wind_unit in ('ms', 'kmh', 'mph')),
  precipitation_unit text not null
    constraint synced_settings_precipitation_known check (precipitation_unit in ('mm', 'inch')),
  pressure_unit text not null
    constraint synced_settings_pressure_known check (pressure_unit in ('hpa', 'mmhg', 'inhg')),
  -- New with every change: a device that has read an older one has to read again before it saves.
  revision uuid not null default gen_random_uuid()
);

create table public.synced_places (
  user_id uuid not null references public.synced_settings (user_id) on delete cascade,
  -- The id of the city in the geocoding service. JavaScript reads larger numbers wrong.
  place_id bigint not null
    constraint synced_places_id_known check (place_id between 1 and 9007199254740991),
  position smallint not null constraint synced_places_position check (position between 1 and 12),
  name text not null constraint synced_places_name_length check (char_length(name) between 1 and 100),
  region text constraint synced_places_region_length check (char_length(region) <= 100),
  country text constraint synced_places_country_length check (char_length(country) <= 100),
  timezone text constraint synced_places_timezone_length check (char_length(timezone) <= 64),
  -- Of the city, as the geocoding service gives them, not of the person.
  latitude numeric(7, 5) not null
    constraint synced_places_latitude check (latitude between -90 and 90),
  longitude numeric(8, 5) not null
    constraint synced_places_longitude check (longitude between -180 and 180),
  primary key (user_id, place_id),
  unique (user_id, position)
);

alter table public.synced_settings enable row level security;
alter table public.synced_places enable row level security;

grant select, delete on public.synced_settings to authenticated;
grant select on public.synced_places to authenticated;

create policy "read own synced settings" on public.synced_settings
  for select to authenticated using ((select auth.uid()) = user_id);
-- Open to suspended people too: anyone may delete their copy.
create policy "delete own synced settings" on public.synced_settings
  for delete to authenticated using ((select auth.uid()) = user_id);
create policy "read own synced places" on public.synced_places
  for select to authenticated using ((select auth.uid()) = user_id);

-- Saves everything at once and returns the id of the copy. `known` is the revision the device has read
-- last, null for the first copy. `places`, in their order:
-- [{id, name, region, country, timezone, latitude, longitude}].
create function private.save_synced_settings(
  known uuid, new_temperature text, new_wind text, new_precipitation text, new_pressure text,
  places jsonb
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := private.require_active_user();
  saved uuid;
begin
  if places is null or jsonb_typeof(places) <> 'array' or jsonb_array_length(places) > 12 then
    raise exception using errcode = 'PT400', message = 'invalid_places';
  end if;

  if known is null then
    insert into public.synced_settings
      (user_id, temperature_unit, wind_unit, precipitation_unit, pressure_unit)
    values (me, new_temperature, new_wind, new_precipitation, new_pressure)
    on conflict (user_id) do nothing
    returning copy_id into saved;
  else
    update public.synced_settings s set
      temperature_unit = new_temperature, wind_unit = new_wind,
      precipitation_unit = new_precipitation, pressure_unit = new_pressure,
      revision = gen_random_uuid()
    where s.user_id = me and s.revision = known
    returning s.copy_id into saved;
  end if;
  -- Another device was faster, or has deleted the copy.
  if saved is null then
    raise exception using errcode = 'PT409', message = 'changed_elsewhere';
  end if;

  delete from public.synced_places p where p.user_id = me;
  insert into public.synced_places
    (user_id, place_id, position, name, region, country, timezone, latitude, longitude)
  select me, (place.value ->> 'id')::bigint, place.ordinality, btrim(place.value ->> 'name'),
    place.value ->> 'region', place.value ->> 'country', place.value ->> 'timezone',
    (place.value ->> 'latitude')::numeric, (place.value ->> 'longitude')::numeric
  from jsonb_array_elements(places) with ordinality place;
  return saved;
end;
$$;

create function public.save_synced_settings(
  known uuid, new_temperature text, new_wind text, new_precipitation text, new_pressure text,
  places jsonb
)
returns uuid
language sql set search_path = ''
as $$
  select private.save_synced_settings(
    known, new_temperature, new_wind, new_precipitation, new_pressure, places
  );
$$;

grant execute on function
  private.save_synced_settings(uuid, text, text, text, text, jsonb),
  public.save_synced_settings(uuid, text, text, text, text, jsonb)
to authenticated;
