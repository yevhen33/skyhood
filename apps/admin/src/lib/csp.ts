interface CspOptions {
  nonce: string;
  supabaseUrl: string | null;
  isDev: boolean;
}

/** As strict as the weather app's: our own scripts and styles only, the nonce for Next's inline ones. */
export function contentSecurityPolicy({ nonce, supabaseUrl, isDev }: CspOptions): string {
  const supabase = supabaseUrl ? new URL(supabaseUrl).origin : '';
  return [
    "default-src 'self'",
    // React's development build needs eval for its error overlay; production never does.
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${isDev ? " 'unsafe-eval'" : ''}`,
    `style-src 'self' 'nonce-${nonce}'`,
    "font-src 'self'",
    // data: is the QR code for the authenticator app.
    "img-src 'self' data:",
    "connect-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    // Signing in posts a form that ends at Supabase and Google.
    `form-action 'self' ${supabase} https://accounts.google.com`.trim(),
    "frame-ancestors 'none'",
    ...(isDev ? [] : ['upgrade-insecure-requests'])
  ].join('; ');
}

export function createNonce(): string {
  return btoa(crypto.randomUUID());
}
