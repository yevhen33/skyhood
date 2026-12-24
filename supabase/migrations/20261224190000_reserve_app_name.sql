-- Skyhood in Cyrillic is reserved next to any other word too, as the Latin name is.

-- "Скайхуд" inside a word, or spelled apart as words of its own ("Скай-худ", "С к а й х у д").
-- "Скай Худяков" is a person: there the last word goes on.
create function private.has_cyrillic_app_name(value text)
returns boolean
language sql
immutable
set search_path = ''
as $$
  with app as (select private.name_skeleton('скайхуд') as name),
  spelled as (
    -- Empty for a name without letters, such as an emoji.
    select (
      select coalesce(string_agg(private.name_skeleton(word), ' ' order by place), '')
      -- Accents go first: they would cut a word in two, and "й" is one letter and an accent.
      from regexp_split_to_table(
        regexp_replace(normalize(form, NFKD), '[\u0300-\u036F]', '', 'g'), '[^[:alnum:]]+'
      ) with ordinality as parts (word, place)
      where word <> ''
    ) as words
    -- Digits are either letters or an addition ("Скай Худ24"), so also without them.
    from unnest(array[
      value,
      translate(value, '|@$!', 'lasi'),
      regexp_replace(normalize(value, NFKD), '[0-9]', '', 'g')
    ]) as form
  )
  select bool_or(
    words ~ app.name
    or words ~ ('(^| )' || regexp_replace(app.name, '(.)(?=.)', '\1 ?', 'g') || '( |$)')
  )
  from spelled, app;
$$;

-- The checks run with the rights of the person who saves the profile.
grant execute on function private.has_cyrillic_app_name(text) to authenticated;

-- Same as before, with the check above.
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
      'скайхуд'
    ]) as word
  ),
  plain as (select normalize(value, NFKD) as name)
  -- Digits and signs are either letters ("5upport", "@dmin") or an addition ("Support 24/7"), so
  -- each end is tried with and without them. "Husky Hood" is an ordinary name.
  select bool_or(
    private.name_skeleton(form) ~ pattern or private.name_skeleton(translate(form, '|@$!', 'lasi')) ~ pattern
  ) or private.has_cyrillic_app_name(value)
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
