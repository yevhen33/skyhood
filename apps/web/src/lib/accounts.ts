/** Accounts exist only in builds with a Supabase project. The weather never depends on them. */
export function isAccountsEnabled(): boolean {
  return Boolean(
    import.meta.env.VITE_SUPABASE_URL && import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY
  );
}
