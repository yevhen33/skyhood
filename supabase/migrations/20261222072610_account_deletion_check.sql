-- The account function (api/account.ts) refuses to delete a suspended or banned account, so that a
-- moderation decision isn't undone by signing up again. It reads the status with the secret key.
grant select (user_id, status, suspended_until) on public.user_access to service_role;
