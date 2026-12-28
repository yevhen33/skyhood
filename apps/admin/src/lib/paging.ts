/** The id a page continues from, out of the address; anything malformed means the first page. */
export function parseBefore(value: string | string[] | undefined): number | null {
  const before = typeof value === 'string' ? Number(value.trim()) : NaN;
  return Number.isSafeInteger(before) && before > 0 ? before : null;
}
