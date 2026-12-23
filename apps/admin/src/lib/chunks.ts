/** `in()` puts every id into the address of the request, and addresses have a length limit. */
export const MAX_IDS = 100;

export function chunks<T>(items: readonly T[], size: number): T[][] {
  const result: T[][] = [];
  for (let start = 0; start < items.length; start += size) {
    result.push(items.slice(start, start + size));
  }
  return result;
}
