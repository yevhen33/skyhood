-- Emails that the database starts (#337): to people whose account staff restricted or deleted, and
-- news to those who agreed. api/send-emails.ts sends them; what waits here is only the queue.

-- The language of the welcome email, for later ones. Null for accounts from before.
alter table public.welcome_emails
  add column language text
    constraint welcome_emails_language_known check (language in ('en', 'uk', 'ru'));

create function private.email_language(person uuid)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    (select language from public.weather_alerts where user_id = person),
    (select language from public.newsletter_consents where user_id = person),
    (select language from public.welcome_emails where user_id = person),
    'en'
  );
$$;

-- Notices about decisions of staff. A row is deleted once it's sent, or after a day.

create table private.account_notices (
  id uuid primary key default gen_random_uuid(),
  kind text not null constraint account_notices_kind_known check (kind in ('suspended', 'banned', 'removed')),
  -- One per person: a newer decision replaces one that wasn't sent yet.
  user_id uuid unique references public.profiles (id) on delete cascade,
  -- Only for a deleted account, whose address is nowhere else any more.
  email text,
  language text not null,
  suspended_until timestamptz,
  created_at timestamptz not null default now(),
  claimed_at timestamptz,
  attempts integer not null default 0,
  constraint account_notices_has_address check ((kind = 'removed') = (email is not null)),
  constraint account_notices_has_person check ((kind = 'removed') = (user_id is null))
);
alter table private.account_notices enable row level security;

-- Newsletters. Admins write one draft at a time, in every language of the app.

create table public.newsletters (
  id bigint generated always as identity primary key,
  -- {"en": {"subject": "…", "body": "…"}, "uk": …, "ru": …}, checked by save_newsletter().
  texts jsonb not null,
  created_by uuid references public.profiles (id) on delete set null,
  started_at timestamptz,
  recipients integer not null default 0,
  sent integer not null default 0
);
create unique index newsletters_one_draft_idx on public.newsletters ((true)) where started_at is null;

alter table public.newsletters enable row level security;
grant select on public.newsletters to authenticated;
create policy "admins read newsletters" on public.newsletters
  for select to authenticated using ((select private.is_admin()));

-- Who gets a newsletter. Withdrawing the consent deletes the person's rows.
create table private.newsletter_deliveries (
  id uuid primary key default gen_random_uuid(),
  newsletter_id bigint not null references public.newsletters (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  language text not null,
  -- To the admin who writes it, in every language, without a consent.
  is_test boolean not null default false,
  claimed_at timestamptz,
  attempts integer not null default 0,
  sent_at timestamptz,
  unique (newsletter_id, user_id, language, is_test)
);
create index newsletter_deliveries_user_idx on private.newsletter_deliveries (user_id);
create index newsletter_deliveries_waiting_idx on private.newsletter_deliveries (newsletter_id)
  where sent_at is null;
create index newsletter_deliveries_claimed_idx on private.newsletter_deliveries (claimed_at);
alter table private.newsletter_deliveries enable row level security;

-- For unsubscribing without signing in. Outlives the consent: after a new one, the links in old emails
-- must still work.
create table private.unsubscribe_keys (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  token uuid not null unique default gen_random_uuid()
);
alter table private.unsubscribe_keys enable row level security;

-- Whoever left before their email went out is no recipient: the progress can reach the end.
create function private.uncount_recipient()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.newsletters set recipients = recipients - 1 where id = old.newsletter_id;
  return old;
end;
$$;
create trigger uncount_recipient after delete on private.newsletter_deliveries
  for each row when (old.sent_at is null and not old.is_test)
  execute function private.uncount_recipient();

create function private.forget_newsletter_deliveries()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from private.newsletter_deliveries where user_id = old.user_id and not is_test;
  return old;
end;
$$;
create trigger forget_newsletter_deliveries after delete on public.newsletter_consents
  for each row execute function private.forget_newsletter_deliveries();

create function private.unsubscribe_newsletter(token uuid)
returns void
language sql
security definer
set search_path = ''
as $$
  delete from public.newsletter_consents c using private.unsubscribe_keys k
  where k.token = unsubscribe_newsletter.token and c.user_id = k.user_id;
$$;

-- The queue

-- News must leave room for the other emails: Resend's free plan sends 100 a day.
create function private.newsletter_quota_left()
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select greatest(0, 50 - count(*)::integer) from private.newsletter_deliveries
  where not is_test and claimed_at > now() - interval '24 hours';
$$;

-- An email that wasn't confirmed is free again after 15 minutes, then 1, 4 and 16 hours. So the tries
-- outlast a used up daily limit, but not the 24 hours in which Resend recognises a repeated email.
create function private.can_claim(claimed_at timestamptz, attempts integer)
returns boolean
language sql
stable
set search_path = ''
as $$
  select claimed_at is null
    or (attempts < 5 and claimed_at < now() - interval '15 minutes' * power(4, attempts - 1));
$$;

-- What can be sent now: tests, and news to people who still agree and aren't restricted.
create function private.waiting_deliveries()
returns setof private.newsletter_deliveries
language sql
stable
security definer
set search_path = ''
as $$
  select d.* from private.newsletter_deliveries d
  where d.sent_at is null
    and private.can_claim(d.claimed_at, d.attempts)
    and (d.is_test or (
      private.is_active_user(d.user_id)
      and exists (select 1 from public.newsletter_consents c where c.user_id = d.user_id)
    ));
$$;

-- The privacy page promises a day at most. Doesn't depend on whether emails can be sent.
create function private.drop_old_notices()
returns void
language sql
security definer
set search_path = ''
as $$
  delete from private.account_notices where created_at < now() - interval '23 hours';
$$;

-- Returns up to `batch` emails and claims them, notices first.
create function private.claim_emails(batch integer)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  notices jsonb;
  news jsonb;
begin
  -- Two senders at once would both see the same quota.
  perform pg_advisory_xact_lock(hashtext('claim_emails'));

  perform private.drop_old_notices();
  -- Lifted, run out or changed in the meantime.
  delete from private.account_notices n
  where n.kind <> 'removed' and not exists (
    select 1 from public.user_access a
    where a.user_id = n.user_id and a.status = n.kind
      and a.suspended_until is not distinct from n.suspended_until
      and (a.suspended_until is null or a.suspended_until > now())
  );

  with picked as (
    select id from private.account_notices
    where private.can_claim(claimed_at, attempts)
    order by created_at limit batch
  ), claimed as (
    update private.account_notices n set claimed_at = now(), attempts = n.attempts + 1
    from picked where n.id = picked.id
    returning n.*
  )
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', c.id, 'kind', c.kind, 'email', coalesce(c.email, u.email), 'language', c.language,
    'suspended_until', c.suspended_until
  )), '[]') into notices
  from claimed c left join auth.users u on u.id = c.user_id;

  with waiting as (
    -- A second try is in the quota already, and waiting for a new one could bring the email twice.
    select w.id, w.is_test or w.claimed_at is not null as is_free,
      row_number() over (
        partition by w.is_test or w.claimed_at is not null order by w.newsletter_id, w.id
      ) as place
    from private.waiting_deliveries() w
  ), picked as (
    select id from waiting
    where is_free or place <= private.newsletter_quota_left()
    order by is_free desc, place
    limit greatest(0, batch - jsonb_array_length(notices))
  ), claimed as (
    update private.newsletter_deliveries d set claimed_at = now(), attempts = d.attempts + 1
    from picked where d.id = picked.id
    returning d.*
  ), new_keys as (
    insert into private.unsubscribe_keys (user_id) select user_id from claimed
    on conflict (user_id) do nothing
    returning user_id, token
  ), keys as (
    select user_id, token from new_keys
    union
    select user_id, token from private.unsubscribe_keys
  )
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', c.id, 'kind', 'news', 'email', u.email, 'language', c.language,
    'subject', n.texts -> c.language ->> 'subject', 'body', n.texts -> c.language ->> 'body',
    'token', case when not c.is_test then k.token end
  )), '[]') into news
  from claimed c
  join auth.users u on u.id = c.user_id
  join public.newsletters n on n.id = c.newsletter_id
  join keys k on k.user_id = c.user_id;

  return notices || news;
end;
$$;

create function private.finish_emails(sent_ids uuid[])
returns void
language sql
security definer
set search_path = ''
as $$
  delete from private.account_notices where id = any (sent_ids);
  with done as (
    update private.newsletter_deliveries set sent_at = now()
    where id = any (sent_ids) and sent_at is null
    returning newsletter_id, is_test
  )
  update public.newsletters n set sent = n.sent + counted.number
  from (select newsletter_id, count(*)::integer as number from done where not is_test group by 1) counted
  where n.id = counted.newsletter_id;
$$;

-- Asks the site to send what waits. The site's address and the secret are the ones of the weather
-- warnings, in Vault; without them, as in a local database, nothing is called.
create function private.request_emails()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  check_url text;
  check_secret text;
begin
  perform private.drop_old_notices();
  begin
    select decrypted_secret into check_url from vault.decrypted_secrets where name = 'push_check_url';
    select decrypted_secret into check_secret
    from vault.decrypted_secrets where name = 'push_check_secret';
    if check_url is null or check_secret is null then
      return;
    end if;
    if not exists (select 1 from private.account_notices n where private.can_claim(n.claimed_at, n.attempts))
      and not exists (
        select 1 from private.waiting_deliveries() w
        where w.is_test or w.claimed_at is not null or private.newsletter_quota_left() > 0
      ) then
      return;
    end if;
    perform net.http_post(
      url := regexp_replace(check_url, '/api/push-check/?$', '/api/send-emails'),
      headers := jsonb_build_object(
        'Content-Type', 'application/json', 'Authorization', 'Bearer ' || check_secret
      ),
      timeout_milliseconds := 60000
    );
  exception when others then
    -- An email is never a reason to undo a decision; the schedule tries again.
    raise warning 'Requesting emails failed: %', sqlerrm;
  end;
end;
$$;

select cron.schedule('send-emails', '*/10 * * * *', 'select private.request_emails()');

-- Decisions of staff

create function private.notify_restriction()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.status = 'active' then
    delete from private.account_notices where user_id = new.user_id;
    return new;
  end if;
  insert into private.account_notices (kind, user_id, language, suspended_until)
  values (new.status, new.user_id, private.email_language(new.user_id), new.suspended_until)
  on conflict (user_id) do update set
    id = gen_random_uuid(), kind = excluded.kind, language = excluded.language,
    suspended_until = excluded.suspended_until, created_at = now(), claimed_at = null, attempts = 0;
  perform private.request_emails();
  return new;
end;
$$;
create trigger notify_restriction after update of status, suspended_until on public.user_access
  for each row when (
    (old.status, old.suspended_until) is distinct from (new.status, new.suspended_until)
  )
  execute function private.notify_restriction();

create or replace function private.delete_person(person uuid, reason text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor public.user_access := private.require_staff();
  why text := private.clean_reason(reason);
begin
  if actor.role <> 'admin' then
    raise exception using errcode = 'PT403', message = 'not_allowed';
  end if;
  perform private.lock_target(actor, person);
  perform private.log_action(actor.user_id, person, 'delete_account', why);
  -- The person learns it by email: the address stays for that, a day at most.
  insert into private.account_notices (kind, email, language)
  select 'removed', u.email, private.email_language(person)
  from auth.users u where u.id = person and u.email is not null;
  delete from auth.users where id = person;
  perform private.request_emails();
end;
$$;

-- Newsletters in the admin panel

create function private.check_newsletter_texts(texts jsonb)
returns jsonb
language plpgsql
immutable
set search_path = ''
as $$
declare
  clean jsonb := '{}';
  lang text;
  subject text;
  body text;
begin
  foreach lang in array array['en', 'uk', 'ru'] loop
    subject := btrim(regexp_replace(texts -> lang ->> 'subject', '\s+', ' ', 'g'));
    body := btrim(replace(texts -> lang ->> 'body', E'\r', ''), E' \n\t');
    if coalesce(char_length(subject), 0) not between 1 and 150
      or coalesce(char_length(body), 0) not between 1 and 5000 then
      raise exception using errcode = 'PT400', message = 'invalid_newsletter';
    end if;
    clean := clean || jsonb_build_object(lang, jsonb_build_object('subject', subject, 'body', body));
  end loop;
  return clean;
end;
$$;

-- Saves the draft. A test counts only for the texts it was sent with.
create function private.save_newsletter(texts jsonb)
returns bigint
language plpgsql
security definer
set search_path = ''
as $$
declare
  clean jsonb;
  before jsonb;
  draft bigint;
begin
  perform private.require_admin();
  clean := private.check_newsletter_texts(texts);
  select n.texts into before from public.newsletters n where n.started_at is null for update;
  insert into public.newsletters as n (texts, created_by) values (clean, auth.uid())
  on conflict ((true)) where started_at is null do update set texts = excluded.texts
  returning id into draft;
  if before is distinct from clean then
    delete from private.newsletter_deliveries where newsletter_id = draft and is_test;
  end if;
  return draft;
end;
$$;

create function private.test_newsletter(texts jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  draft bigint := private.save_newsletter(texts);
begin
  delete from private.newsletter_deliveries where newsletter_id = draft and is_test;
  insert into private.newsletter_deliveries (newsletter_id, user_id, language, is_test)
  select draft, auth.uid(), lang, true from unnest(array['en', 'uk', 'ru']) lang;
  perform private.request_emails();
end;
$$;

-- Can't be taken back, so exactly these texts must have reached the admin as a test first.
create function private.start_newsletter(texts jsonb)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  draft bigint := private.save_newsletter(texts);
  number integer;
begin
  perform 1 from public.newsletters where id = draft and started_at is null for update;
  if not found or (
    select count(*) from private.newsletter_deliveries
    where newsletter_id = draft and is_test and sent_at is not null
  ) < 3 then
    raise exception using errcode = 'PT409', message = 'test_first';
  end if;

  insert into private.newsletter_deliveries (newsletter_id, user_id, language)
  select draft, c.user_id, c.language from public.newsletter_consents c
  where private.is_active_user(c.user_id);
  get diagnostics number = row_count;
  if number = 0 then
    raise exception using errcode = 'PT409', message = 'no_subscribers';
  end if;
  update public.newsletters set started_at = now(), recipients = number where id = draft;
  perform private.request_emails();
  return number;
end;
$$;

create function private.count_subscribers()
returns integer
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform private.require_admin();
  return (
    select count(*) from public.newsletter_consents c where private.is_active_user(c.user_id)
  );
end;
$$;

-- The API

create function public.save_newsletter(texts jsonb)
returns bigint language sql set search_path = ''
as $$ select private.save_newsletter(texts); $$;
create function public.test_newsletter(texts jsonb)
returns void language sql set search_path = ''
as $$ select private.test_newsletter(texts); $$;
create function public.start_newsletter(texts jsonb)
returns integer language sql set search_path = ''
as $$ select private.start_newsletter(texts); $$;
create function public.count_subscribers()
returns integer language sql stable set search_path = ''
as $$ select private.count_subscribers(); $$;
create function public.claim_emails(batch integer)
returns jsonb language sql set search_path = ''
as $$ select private.claim_emails(batch); $$;
create function public.finish_emails(sent_ids uuid[])
returns void language sql set search_path = ''
as $$ select private.finish_emails(sent_ids); $$;
create function public.unsubscribe_newsletter(token uuid)
returns void language sql set search_path = ''
as $$ select private.unsubscribe_newsletter(token); $$;

grant execute on function
  private.save_newsletter(jsonb), private.test_newsletter(jsonb), private.start_newsletter(jsonb),
  private.count_subscribers(),
  public.save_newsletter(jsonb), public.test_newsletter(jsonb), public.start_newsletter(jsonb),
  public.count_subscribers()
to authenticated;
grant execute on function
  private.claim_emails(integer), private.finish_emails(uuid[]), private.unsubscribe_newsletter(uuid),
  public.claim_emails(integer), public.finish_emails(uuid[]), public.unsubscribe_newsletter(uuid)
to service_role;
