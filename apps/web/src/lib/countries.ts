import { regionOf, type Region } from './regions.js';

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

/**
 * A few countries by name, more of them by region: "Southern Europe, Western Europe and 2 more".
 * Regions with the most of the countries come first.
 */
export function formatArea(
  codes: readonly string[],
  locale: string,
  regionNames: Readonly<Record<Region, string>>,
  andMore: (list: string, count: number) => string
): string {
  const counts = new Map<Region, number>();
  for (const code of codes) {
    const region = regionOf(code);
    if (region) counts.set(region, (counts.get(region) ?? 0) + 1);
  }
  if (codes.length <= MAX_NAMED || counts.size === 0)
    return formatCountries(codes, locale, andMore);
  const regions = [...counts]
    .toSorted((a, b) => b[1] - a[1])
    .map(([region]) => regionNames[region]);
  const list = regions.slice(0, MAX_NAMED).join(', ');
  return regions.length > MAX_NAMED ? andMore(list, regions.length - MAX_NAMED) : list;
}
