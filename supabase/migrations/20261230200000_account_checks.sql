-- Accounts are Google's alone: the address and the way in don't change here. The sign-in service
-- offers both to every session, also while its email provider is off.
create function private.keep_google_sign_in()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if (coalesce(new.encrypted_password, '') <> ''
      and new.encrypted_password is distinct from old.encrypted_password)
    or coalesce(new.phone, '') <> coalesce(old.phone, '')
    or (coalesce(new.phone_change, '') <> '' and new.phone_change is distinct from old.phone_change)
    -- Also ends a change that was asked for before this trigger.
    or (new.email is distinct from old.email and not exists (
      select 1 from auth.identities i
      -- The service makes one of the provider "email" just before it changes the address.
      where i.user_id = new.id and i.provider = 'google'
        and lower(i.identity_data ->> 'email') = lower(new.email)
    ))
  then
    raise exception using errcode = 'PT403', message = 'google_sign_in_only';
  end if;

  -- Forgotten, not refused: the service has already sent its email, and a refusal would also undo
  -- email_change_sent_at, which makes the next one wait.
  if coalesce(new.email_change, '') <> '' and new.email_change is distinct from old.email_change then
    new.email_change := '';
    new.email_change_token_new := '';
    new.email_change_token_current := '';
    new.email_change_confirm_status := 0;
  end if;
  return new;
end;
$$;

revoke all on function private.keep_google_sign_in() from public;

-- What was asked for or set before.
update auth.users set email_change = '', email_change_token_new = '', email_change_token_current = ''
where email_change <> '';
update auth.users set encrypted_password = '' where encrypted_password <> '';

create trigger keep_google_sign_in
before update of email, email_change, phone, phone_change, encrypted_password on auth.users
for each row execute function private.keep_google_sign_in();
