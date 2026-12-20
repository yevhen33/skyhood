// Used by the functions in api/. Keep it free of app imports: Vercel runs them as unbundled ESM.

/** Browsers always send Origin with a POST or DELETE; a page on another site can't fake it. */
export function isSameOrigin(request: Request): boolean {
  const origin = request.headers.get('Origin');
  if (!origin || !URL.canParse(origin)) return false;
  return new URL(origin).host === new URL(request.url).host;
}
