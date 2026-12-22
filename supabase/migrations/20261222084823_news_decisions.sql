-- Moderation of the News page (#173): staff hide an event or pin it to the top. The events come
-- from public sources and aren't stored; only the decision about an event id is.

create table public.news_decisions (
  event_id text primary key
    constraint news_decisions_event_id_format check (event_id ~ '^[A-Za-z0-9_.:-]{1,100}$'),
  decision text not null
    constraint news_decisions_decision_known check (decision in ('hidden', 'pinned')),
  -- How the event read when it was decided on, so staff recognise a hidden one later.
  title text not null
    constraint news_decisions_title_length check (title = btrim(title) and char_length(title) between 1 and 200),
  decided_by uuid references public.profiles (id) on delete set null,
  reason text not null,
  created_at timestamptz not null default now()
);

create index news_decisions_decided_by_idx on public.news_decisions (decided_by);

alter table public.news_decisions enable row level security;
grant select on public.news_decisions to authenticated;

create policy "staff read news decisions" on public.news_decisions
  for select to authenticated
  using ((select private.is_staff()));

alter table public.moderation_actions
  drop constraint moderation_actions_action_known,
  add constraint moderation_actions_action_known check (
    action in (
      'take_reports', 'close_reports', 'suspend', 'ban', 'lift', 'hide_name', 'set_role',
      'delete_account', 'hide_news', 'pin_news', 'unhide_news', 'unpin_news'
    )
  );

-- A few pinned events are news; many would push the rest off the page.
create function private.decide_news(event_id text, title text, decision text, reason text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor public.user_access := private.require_staff();
  why text := private.clean_reason(reason);
  heading text := btrim(coalesce(title, ''));
begin
  if event_id is null or event_id !~ '^[A-Za-z0-9_.:-]{1,100}$' then
    raise exception using errcode = 'PT400', message = 'invalid_event';
  end if;
  if char_length(heading) not between 1 and 200 then
    raise exception using errcode = 'PT400', message = 'invalid_event';
  end if;
  -- Serialises decisions, so two staff members can't pin past the limit at the same moment.
  lock table public.news_decisions in share row exclusive mode;
  if decision = 'pinned' and (
    select count(*) from public.news_decisions d
    where d.decision = 'pinned' and d.event_id <> decide_news.event_id
  ) >= 3 then
    raise exception using errcode = 'PT409', message = 'too_many_pinned';
  end if;
  insert into public.news_decisions as d (event_id, decision, title, decided_by, reason)
  values (decide_news.event_id, decision, heading, actor.user_id, why)
  on conflict on constraint news_decisions_pkey do update
    set decision = excluded.decision, title = excluded.title, decided_by = excluded.decided_by,
      reason = excluded.reason, created_at = now();
  perform private.log_action(
    actor.user_id, null, case decision when 'hidden' then 'hide_news' else 'pin_news' end, why,
    jsonb_build_object('event_id', decide_news.event_id, 'title', heading)
  );
end;
$$;

create function private.clear_news_decision(event_id text, reason text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor public.user_access := private.require_staff();
  why text := private.clean_reason(reason);
  removed public.news_decisions;
begin
  delete from public.news_decisions d where d.event_id = clear_news_decision.event_id
  returning * into removed;
  if removed is null then
    raise exception using errcode = 'PT404', message = 'no_decision';
  end if;
  perform private.log_action(
    actor.user_id, null, case removed.decision when 'hidden' then 'unhide_news' else 'unpin_news' end,
    why, jsonb_build_object('event_id', removed.event_id, 'title', removed.title)
  );
end;
$$;

-- What /api/news needs, without who decided or why: anyone may read it.
create function private.public_news_decisions()
returns table (event_id text, decision text)
language sql
stable
security definer
set search_path = ''
as $$ select d.event_id, d.decision from public.news_decisions d; $$;

create function public.hide_news_event(event_id text, title text, reason text)
returns void language sql set search_path = ''
as $$ select private.decide_news(event_id, title, 'hidden', reason); $$;

create function public.pin_news_event(event_id text, title text, reason text)
returns void language sql set search_path = ''
as $$ select private.decide_news(event_id, title, 'pinned', reason); $$;

create function public.clear_news_decision(event_id text, reason text)
returns void language sql set search_path = ''
as $$ select private.clear_news_decision(event_id, reason); $$;

create function public.public_news_decisions()
returns table (event_id text, decision text)
language sql stable set search_path = ''
as $$ select * from private.public_news_decisions(); $$;

grant execute on function
  public.hide_news_event(text, text, text),
  public.pin_news_event(text, text, text),
  public.clear_news_decision(text, text),
  private.decide_news(text, text, text, text),
  private.clear_news_decision(text, text)
to authenticated;

-- Usage alone opens nothing: every function in private is revoked from public by default.
grant usage on schema private to anon;
grant execute on function
  public.public_news_decisions(),
  private.public_news_decisions()
to anon, authenticated;
