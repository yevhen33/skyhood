/**
 * The state of a link whose page starts at the top even when only the query changes: a link far from
 * what it changes, unlike a filter beside its list.
 */
export const FROM_THE_TOP = { fromTheTop: true };

export const isFromTheTop = (state: unknown): boolean =>
  typeof state === 'object' && state !== null && 'fromTheTop' in state;
