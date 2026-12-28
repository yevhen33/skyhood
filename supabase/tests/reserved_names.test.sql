begin;
-- On a hosted project the CLI signs in with a role of its own, which can't see pgTAP.
set local role postgres;
set local search_path = public, extensions;
create extension if not exists pgtap with schema extensions;
select no_plan();

insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-00000000000a', 'a@example.com', '{"name": "Skyhood Support"}'),
  ('00000000-0000-0000-0000-00000000000b', 'b@example.com', '{"name": "An\u202Ena"}'),
  ('00000000-0000-0000-0000-00000000000d', 'd@example.com',
    json_build_object('name', repeat('x', 48) || E'\U0001F469\u200D\U0001F4BB')::jsonb),
  ('00000000-0000-0000-0000-00000000000c', 'c@example.com', '{"name": "Anna\u00A0Root"}');

select results_eq(
  'select display_name from public.profiles order by id',
  $$ values (null), ('Anna'), ('Anna Root'), (repeat('x', 48) || E'\U0001F469') $$,
  'a name from the provider is cleaned, or left out when reserved, and never blocks the sign-up'
);

select ok(private.is_reserved_name(name), 'reserved: ' || name)
from unnest(array[
  'admin', 'admin_1', '_admin_', 'adm1n', 'admln', '2admin', 'support_team', 'supp0rt', 'mod',
  'skyhood', 'skyh00d_news', 'my_sky_hood', 'Admin', 'Аdmіn', 'Ádmin', 'Ａdmin', 'A d m i n',
  'Skyhood Support', 'Адмін', 'Aдмiн', 'Администратор', 'Служба підтримки', 'Поддержка!',
  '4dmin', '5upport', '5kyhood', '0fficial', 'r007', '5upport22', 'Support |', 'Ad|min', 'adm|n',
  'Skyһood', 'Skyhοοd', 'αdmin', 'SKΥHOOD', 'admins', 'moderators', 'Адміни', 'Модераторы',
  '@dmin', '$upport!', 'Adm!n (1)', 'Support 24/7', 'Admin #1!', 'Admin²', 'Admin１', 'Skyhøød', 'ᴀdmin',
  'ꜱᴜᴘᴘᴏʀᴛ', 'Техподдержка', 'Техпідтримка', 'Безопасность', 'Владелец', 'Команда Skyhood',
  'Скайхуд', 'Скайхуд підтримка', 'СКАЙ-ХУД', 'Cкaйxyд', 'Служба Скайхуд',
  'Скайхуд Новини', 'Погода Скайхуд', 'СкайхудНовини', 'Скай-худ Новини', 'Новини Скай Худ', 'С к а й х у д news',
  'Ск@йхуд Новини', 'Cкaйxyд Погода', 'Скайхуд24', 'Новини «Скайхуд» ☀️',
  'Новини Скай Худ24', 'Скай-Худ1 Новини', 'Скай2Худ Новини'
]) as name;

select ok(not private.is_reserved_name(name), 'free: ' || name)
from unnest(array[
  'sky_fan', 'admiral', 'modest', 'helper_ann', 'rooth', 'teamwork', '123', 'Олена', 'John Root',
  'Їжак', '李雷', '☀️', 'skyler', 'Husky Hood', 'husky_hood', 'Ann!', 'Ann 2', 'Скай', 'Робін Худ', 'Скай Худяков',
  'Скай Худенко', 'Скай Ніхуд', 'Скай Новини', 'Анна Скай', 'Майскай Худ', 'Скай Худенко 24'
]) as name;

select is(private.clean_name(before), after, 'cleaned: ' || quote_literal(before))
from (values
  (E'An\u200Bna', 'Anna'), (E'\u202EAnna\u2060 ', 'Anna'), (E'Anna\u00A0\u3000B', 'Anna B'),
  (E'An\tna', 'An na'), (E'An\u200Dna', 'Anna'), (E'Anna \u200D B', 'Anna B'), (E'Anna\U000E0041', 'Anna'),
  (E'\u3164', ''), (E'\u2800', ''), (E'\uFE0F', ''), (E'An\uFE0Fna', 'Anna'), (E'a\uFE0F\u200D\U0001F525', E'a\U0001F525'), (E'\U0001D173', ''), (E'\u200D', '')
) as names (before, after);

select is(private.clean_name(name), name, 'kept: ' || name)
from unnest(array[
  'Анна-Марія О’Ніл', '李雷', 'José', E'\u2600\uFE0F Sun', E'\U0001F469\u200D\U0001F4BB Anna',
  E'\u2764\uFE0F\u200D\U0001F525', E'1\uFE0F\u20E3', E'\u0639\u0644\u06CC\u200C\u0631\u0636\u0627',
  E'\U0001F3F4\U000E0067\U000E0062\U000E0065\U000E006E\U000E0067\U000E007F'
]) as name;

select set_config(
  'request.jwt.claims', '{"sub": "00000000-0000-0000-0000-00000000000a", "role": "authenticated"}', true);
set local role authenticated;

select throws_like(
  $$ update public.profiles set username = 'support' $$,
  '%"profiles_username_not_reserved"%', 'a user can''t take a staff username');
select throws_like(
  $$ update public.profiles set display_name = 'Skyhood' $$,
  '%"profiles_display_name_not_reserved"%', 'a user can''t take a staff name');
select throws_like(
  $$ update public.profiles set display_name = E'An\u200Bna' $$,
  '%"profiles_display_name_visible"%', 'a user can''t hide characters in a name');
select lives_ok(
  $$ update public.profiles set username = 'sky_fan', display_name = 'Анна ☀️' $$, 'usual names are saved');
select lives_ok(
  $$ update public.profiles set username = null, display_name = null $$, 'names can be empty');

select * from finish();
rollback;
