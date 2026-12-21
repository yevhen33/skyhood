-- Reports about people (#118). Moderators review them in #75.

create table public.reports (
  id bigint generated always as identity primary key,
  -- Kept without the reporter if they delete their account: the report may still matter.
  reporter_id uuid references public.profiles (id) on delete set null,
  reported_id uuid not null references public.profiles (id) on delete cascade,
  reason text not null
    constraint reports_reason_known
      check (reason in ('spam', 'harassment', 'impersonation', 'inappropriate', 'other')),
  details text
    constraint reports_details_length check (char_length(details) between 1 and 500),
  status text not null default 'open'
    constraint reports_status_known check (status in ('open', 'in_progress', 'closed')),
  created_at timestamptz not null default now(),
  constraint reports_not_self check (reporter_id <> reported_id)
);

create index reports_reported_idx on public.reports (reported_id);
-- One open report per pair: a second one adds nothing for a moderator.
create unique index reports_one_open_idx on public.reports (reporter_id, reported_id)
  where status = 'open';

-- No grants and no policies: users can't read or write reports through the API, only send one.
alter table public.reports enable row level security;

-- Works for a suspended account too, like blocking.
create function private.report_person(person uuid, reason text, details text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
begin
  if me is null then
    raise exception using errcode = 'PT403', message = 'account_not_active';
  end if;
  perform private.check_rate_limit(me, 'report_day', 10, interval '1 day');

  if person is null or person = me or not exists (select 1 from public.profiles p where p.id = person) then
    raise exception using errcode = 'PT404', message = 'person_not_found';
  end if;

  insert into public.reports (reporter_id, reported_id, reason, details)
  values (me, person, reason, nullif(btrim(details), ''))
  on conflict (reporter_id, reported_id) where status = 'open' do nothing;
end;
$$;

grant execute on function private.report_person(uuid, text, text) to authenticated;

create function public.report_person(person uuid, reason text, details text default null)
returns void
language sql
set search_path = ''
as $$ select private.report_person(person, reason, details); $$;

grant execute on function public.report_person(uuid, text, text) to authenticated;
