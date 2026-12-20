-- Profile: name from the sign-in provider, avatar and visibility (#110).

alter table public.profiles
  -- Key of a picture that ships with the app. Null shows initials, and so does a key it doesn't know.
  add column avatar text
    constraint profiles_avatar_format check (avatar ~ '^[a-z0-9-]{1,30}$'),
  -- "everyone" means signed-in users: guests never see profiles.
  add column visibility text not null default 'everyone'
    constraint profiles_visibility_known check (visibility in ('everyone', 'friends', 'nobody'));

grant update (avatar, visibility) on public.profiles to authenticated;

-- The name is only a starting point that the user can change. The email and the picture aren't copied.
-- Cleaned up to pass the check on display_name: an odd name must not block the sign-up.
create or replace function private.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  provider_name text := coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name');
begin
  provider_name := btrim(regexp_replace(provider_name, '\s+', ' ', 'g'));
  provider_name := nullif(btrim(left(provider_name, 50)), '');

  insert into public.profiles (id, display_name) values (new.id, provider_name);
  insert into public.user_access (user_id) values (new.id);
  return new;
end;
$$;
