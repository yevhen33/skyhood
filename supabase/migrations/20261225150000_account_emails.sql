-- Emails to people with an account (#336). The addresses stay in auth.users.

-- A row is the consent to get news by email, with its date and the language it was given in.
-- Withdrawing it deletes the row.
create table public.newsletter_consents (
  user_id uuid primary key default auth.uid() references public.profiles (id) on delete cascade,
  language text not null
    constraint newsletter_consents_language_known check (language in ('en', 'uk', 'ru')),
  agreed_at timestamptz not null default now()
);

alter table public.newsletter_consents enable row level security;
-- Only the language can be given: whose consent it is and since when is up to the database.
grant select, delete, insert (language) on public.newsletter_consents to authenticated;

create policy "read own consent" on public.newsletter_consents
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "agree while active" on public.newsletter_consents
  for insert to authenticated
  with check ((select auth.uid()) = user_id and (select private.is_active()));
-- Open to suspended people too: anyone may withdraw.
create policy "withdraw own consent" on public.newsletter_consents
  for delete to authenticated using ((select auth.uid()) = user_id);

-- A row is written before the welcome email is sent, so that several tabs send only one, and
-- deleted again if sending fails. Only api/account.ts uses it.
create table public.welcome_emails (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  claimed_at timestamptz not null default now()
);

alter table public.welcome_emails enable row level security;
-- Deleting by id has to read the id.
grant insert, delete, select on public.welcome_emails to service_role;
