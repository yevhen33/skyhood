-- Two rules of moderation: a suspension never gets shorter, and Skyhood is reserved in Cyrillic too.

-- A new decision about someone already suspended must not let them back earlier. To shorten a
-- suspension, staff lift it first. The log says when the longer one stayed.
create or replace function private.apply_suspension(person uuid, days integer)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  asked timestamptz := now() + make_interval(days => days);
  ends timestamptz;
begin
  if days is null or days not in (1, 7, 30) then
    raise exception using errcode = 'PT400', message = 'invalid_days';
  end if;
  update public.user_access
  set status = 'suspended',
    suspended_until = greatest(asked, case when status = 'suspended' then suspended_until end)
  where user_id = person and status <> 'banned'
  returning suspended_until into ends;
  if not found then
    raise exception using errcode = 'PT409', message = 'already_banned';
  end if;
  return jsonb_build_object('days', days)
    || case when ends > asked then '{"longer_stays": true}'::jsonb else '{}'::jsonb end;
end;
$$;

-- Same as before, with the name of the app as it sounds in Ukrainian and Russian.
create or replace function private.is_reserved_name(value text)
returns boolean
language sql
immutable
set search_path = ''
as $$
  with words as (
    select string_agg(private.name_skeleton(word), '|') as pattern
    from unnest(array[
      'admin', 'administrator', 'administration', 'mod', 'moderator', 'moderation', 'support', 'help',
      'helpdesk', 'staff', 'team', 'official', 'system', 'root', 'security', 'service', 'owner',
      'адмін', 'адміни', 'адміністратор', 'адміністратори', 'адміністрація', 'модератор', 'модератори',
      'модерація', 'підтримка', 'підтримки', 'техпідтримка', 'служба', 'команда', 'команди',
      'офіційний', 'офіційна', 'безпека', 'безпеки', 'система', 'власник',
      'админ', 'админы', 'администратор', 'администраторы', 'администрация', 'модераторы',
      'модерация', 'поддержка', 'поддержки', 'техподдержка', 'команды', 'официальный', 'официальная',
      'безопасность', 'безопасности', 'владелец',
      -- The app as it sounds. A word, not a part of one like the Latin name: "Скай Худяков" is a person.
      'скайхуд'
    ]) as word
  ),
  plain as (select normalize(value, NFKD) as name)
  -- Digits and signs are either letters ("5upport", "@dmin") or an addition ("Support 24/7"), so
  -- each end is tried with and without them. "Husky Hood" is an ordinary name.
  select bool_or(
    private.name_skeleton(form) ~ pattern or private.name_skeleton(translate(form, '|@$!', 'lasi')) ~ pattern
  )
  from plain,
    (select '(?<!hy)skyhood|^((' || words.pattern || ')s?)+$' as pattern from words) as rule,
    unnest(array[
      name,
      regexp_replace(name, '^[^[:alpha:]]+', ''),
      regexp_replace(name, '[^[:alpha:]]+$', ''),
      regexp_replace(name, '^[^[:alpha:]]+|[^[:alpha:]]+$', '', 'g')
    ]) as form;
$$;

-- People choose again, the same as after a moderator hides a name. Usernames are Latin only.
update public.profiles set display_name = null where private.is_reserved_name(display_name);
