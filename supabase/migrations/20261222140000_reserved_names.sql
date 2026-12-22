-- Names that can't pass for Skyhood staff or hide characters.

-- What a name looks like: "Аdmіn", "a_d_m_1_n" and "Ad|min" all read as "admin".
create function private.name_skeleton(value text)
returns text
language sql
immutable
set search_path = ''
as $$
  select translate(
    -- Accents, punctuation, spaces and invisible characters.
    regexp_replace(lower(normalize(value, NFKD)), '[^[:alnum:]]', '', 'g'),
    -- Cyrillic, Greek, Latin letters and digits that look like another letter, small or capital.
    'аеорсхуіјѕкмтнвԁӏһαοιρυκτηνμεıɑluøđłħᴀᴄᴅᴇꜰʜɪᴋʟᴍɴᴏᴘʀꜱᴛᴜʏ013457',
    'aeopcxyijskmthbdihaoipykthnmeiaiyodihacdefhikimnoprstyyoieast'
  );
$$;

create function private.is_reserved_name(value text)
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
      'безопасность', 'безопасности', 'владелец'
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

-- Removes what nobody can see; an empty string when nothing is left. The app does the same in
-- profileSchema.ts. Cleaning a clean name changes nothing, which the check below relies on.
create function private.clean_name(value text)
returns text
language plpgsql
immutable
set search_path = ''
as $$
begin
  -- Control, zero-width, text direction and blank characters. The first part keeps the flags of
  -- England, Scotland and Wales, which are spelled with invisible letters.
  value := regexp_replace(
    value,
    '(\U0001F3F4[\U000E0061-\U000E007A]{5}\U000E007F)'
    '|[\u0001-\u0008\u000E-\u001F\u007F-\u009F\u00AD\u034F\u061C\u115F\u1160\u17B4\u17B5'
    '\u180B-\u180F\u200B\u200E\u200F\u202A-\u202E\u2060-\u206F\u2800\u3164\uFE00-\uFE0E\uFEFF'
    '\uFFA0\uFFF0-\uFFFB\U0001BCA0-\U0001BCA3\U0001D173-\U0001D17A\U000E0000-\U000E0FFF]',
    '\1', 'g'
  );
  -- U+FE0F asks for the colour picture of an emoji and does nothing after other characters.
  value := regexp_replace(
    value,
    '(?<![\u00A9\u00AE\u203C-\u2BFF\u3030\u303D\u3297\u3299\U0001F000-\U0001FAFF])\uFE0F(?!\u20E3)',
    '', 'g'
  );
  -- Joiners belong inside emoji and in scripts such as Persian and Hindi, not next to Latin,
  -- Greek or Cyrillic letters, spaces, the ends of the name or each other.
  value := regexp_replace(
    value,
    '[\u200C\u200D](?![^\u0001-\u058F\u1680\u2000-\u206F\u3000])'
    '|(?<![^\u0001-\u058F\u1680\u2000-\u206F\u3000])[\u200C\u200D]',
    '', 'g'
  );
  return btrim(regexp_replace(
    value, '[\u0009-\u000D\u0020\u00A0\u1680\u2000-\u200A\u2028\u2029\u202F\u205F\u3000]+', ' ', 'g'
  ));
end;
$$;

-- The checks run with the rights of the person who saves the profile.
grant execute on function private.name_skeleton(text) to authenticated;
grant execute on function private.is_reserved_name(text) to authenticated;
grant execute on function private.clean_name(text) to authenticated;

update public.profiles set display_name = nullif(private.clean_name(display_name), '')
  where display_name <> private.clean_name(display_name);
-- People choose again, the same as after a moderator hides a name.
update public.profiles set display_name = null where private.is_reserved_name(display_name);
update public.profiles set username = null where private.is_reserved_name(username);

-- The app reads these names to say what is wrong.
alter table public.profiles
  add constraint profiles_username_not_reserved check (not private.is_reserved_name(username)),
  add constraint profiles_display_name_not_reserved check (not private.is_reserved_name(display_name)),
  add constraint profiles_display_name_visible check (display_name = private.clean_name(display_name));

-- Same as before, with the name cleaned and a reserved one left out: it must not block the sign-up.
create or replace function private.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  provider_name text := coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name');
begin
  -- Cleaned again after the cut, which can leave half an emoji.
  provider_name := nullif(private.clean_name(left(private.clean_name(provider_name), 50)), '');
  if private.is_reserved_name(provider_name) then
    provider_name := null;
  end if;

  insert into public.profiles (id, display_name) values (new.id, provider_name);
  insert into public.user_access (user_id) values (new.id);
  return new;
end;
$$;
