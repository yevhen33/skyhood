-- The overview of the admin panel (#175): totals only, nothing that identifies a person. Days are
-- UTC days.

create function private.staff_overview()
returns table (
  accounts bigint,
  accounts_7_days bigint,
  accounts_30_days bigint,
  active_7_days bigint,
  active_30_days bigint,
  reported_new bigint,
  reported_in_progress bigint,
  restricted bigint,
  -- Messages hold email addresses: their count is for admins, null for moderators.
  new_messages bigint
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  actor public.user_access := private.require_staff();
begin
  return query
  select
    (select count(*) from public.profiles),
    (select count(*) from public.profiles p where p.created_at >= now() - interval '7 days'),
    (select count(*) from public.profiles p where p.created_at >= now() - interval '30 days'),
    (select count(*) from auth.users u where u.last_sign_in_at >= now() - interval '7 days'),
    (select count(*) from auth.users u where u.last_sign_in_at >= now() - interval '30 days'),
    -- People, not reports: the queue shows one row per reported person.
    (select count(distinct r.reported_id) from public.reports r where r.status = 'open'),
    (select count(distinct r.reported_id) from public.reports r where r.status = 'in_progress'),
    (select count(*) from public.user_access a
      where a.status = 'banned'
        or (a.status = 'suspended' and (a.suspended_until is null or a.suspended_until > now()))),
    case when actor.role = 'admin'
      then (select count(*) from public.contact_messages m where m.status = 'new')
    end;
end;
$$;

-- New accounts per day for the last 30 days, today included; days without any are 0.
create function private.staff_signups_by_day()
returns table (day date, signups bigint)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform private.require_staff();
  return query
  select d.day::date, count(p.id)
  from generate_series(
    (now() at time zone 'utc')::date - 29,
    (now() at time zone 'utc')::date,
    interval '1 day'
  ) as d(day)
  left join public.profiles p on (p.created_at at time zone 'utc')::date = d.day::date
  group by d.day
  order by d.day;
end;
$$;

create function public.staff_overview()
returns table (
  accounts bigint,
  accounts_7_days bigint,
  accounts_30_days bigint,
  active_7_days bigint,
  active_30_days bigint,
  reported_new bigint,
  reported_in_progress bigint,
  restricted bigint,
  new_messages bigint
)
language sql stable set search_path = ''
as $$ select * from private.staff_overview(); $$;

create function public.staff_signups_by_day()
returns table (day date, signups bigint)
language sql stable set search_path = ''
as $$ select * from private.staff_signups_by_day(); $$;

grant execute on function
  public.staff_overview(),
  public.staff_signups_by_day(),
  private.staff_overview(),
  private.staff_signups_by_day()
to authenticated;
