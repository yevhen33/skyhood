-- Accounts: profiles, roles and account status (#108).

-- Nothing new is reachable through the Data API until a migration grants it.
alter default privileges for role postgres in schema public
  revoke all on tables from anon, authenticated, service_role;
alter default privileges for role postgres in schema public
  revoke all on sequences from anon, authenticated, service_role;
alter default privileges for role postgres in schema public
  revoke all on functions from anon, authenticated, service_role;
-- Postgres lets everyone execute new functions, and only a global revoke removes that.
alter default privileges for role postgres
  revoke execute on functions from public;

-- Helpers for policies and triggers. The Data API doesn't expose this schema.
create schema private;
grant usage on schema private to authenticated;

-- What people may see about each other. The email stays in auth.users.
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  -- Null until the user chooses one.
  username text unique
    constraint profiles_username_format check (username ~ '^[a-z0-9_]{3,20}$'),
  display_name text
    constraint profiles_display_name_format
      check (display_name = btrim(display_name) and char_length(display_name) between 1 and 50),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Separate from profiles, so that no grant on a profile can ever include the role.
create table public.user_access (
  user_id uuid primary key references auth.users (id) on delete cascade,
  role text not null default 'user'
    constraint user_access_role_known check (role in ('user', 'moderator', 'admin')),
  status text not null default 'active'
    constraint user_access_status_known check (status in ('active', 'suspended', 'banned')),
  suspended_until timestamptz,
  updated_at timestamptz not null default now(),
  constraint user_access_suspension_has_end
    check ((status = 'suspended') = (suspended_until is not null))
);

create function private.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create trigger set_updated_at before update on public.profiles
  for each row execute function private.set_updated_at();
create trigger set_updated_at before update on public.user_access
  for each row execute function private.set_updated_at();

-- Security definer: the auth service creates users and has no rights on our tables.
-- The name and picture that Google sends are left out on purpose: the user chooses what to show.
create function private.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id) values (new.id);
  insert into public.user_access (user_id) values (new.id);
  return new;
end;
$$;

create trigger create_account_rows after insert on auth.users
  for each row execute function private.handle_new_user();

-- Read from the table on every request, so a ban applies at once and not when the token expires.
create function private.is_active()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.user_access
    where user_id = (select auth.uid())
      and (status = 'active' or (status = 'suspended' and suspended_until <= now()))
  );
$$;

grant execute on function private.is_active() to authenticated;

alter table public.profiles enable row level security;
alter table public.user_access enable row level security;

grant select on public.profiles to authenticated;
grant update (username, display_name) on public.profiles to authenticated;

create policy "read own profile" on public.profiles
  for select to authenticated
  using ((select auth.uid()) = id);

create policy "update own profile while active" on public.profiles
  for update to authenticated
  using ((select auth.uid()) = id and (select private.is_active()))
  with check ((select auth.uid()) = id and (select private.is_active()));

-- No write grants for anyone: roles and bans change only in the database until #75.
grant select on public.user_access to authenticated;

create policy "read own access" on public.user_access
  for select to authenticated
  using ((select auth.uid()) = user_id);
