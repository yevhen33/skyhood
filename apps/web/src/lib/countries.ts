/** Names more than this are counted, not listed: a drought can cover dozens of countries. */
const MAX_NAMED = 3;

/**
 * Country names in the user's language from ISO 3166 codes, by the browser's own data.
 * `andMore` words the rest, such as "France, Spain, Italy and 4 more".
 */
export function formatCountries(
  codes: readonly string[],
  locale: string,
  andMore: (list: string, count: number) => string
): string {
  const names = new Intl.DisplayNames([locale], { type: 'region', fallback: 'code' });
  const named = codes.slice(0, MAX_NAMED).map(code => names.of(code) ?? code);
  const list = named.join(', ');
  return codes.length > MAX_NAMED ? andMore(list, codes.length - MAX_NAMED) : list;
}
