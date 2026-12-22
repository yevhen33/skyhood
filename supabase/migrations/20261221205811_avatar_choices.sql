-- Cloud avatars (#141): a character and a colour, "<character>-<colour>". The same lists as
-- packages/ui/src/avatar.ts. Anything else would show initials anyway, so it isn't stored.

update public.profiles
set avatar = null
where avatar !~ '^(smile|wink|calm|sleep|surprise|cool|happy|shy)-(blue|amber|green|navy|red|violet|sky|orange)$';

alter table public.profiles
  drop constraint profiles_avatar_format,
  add constraint profiles_avatar_known check (
    avatar ~ '^(smile|wink|calm|sleep|surprise|cool|happy|shy)-(blue|amber|green|navy|red|violet|sky|orange)$'
  );
