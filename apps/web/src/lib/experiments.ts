/**
 * Features still being built, shown only where VITE_EXPERIMENTS is set: locally and on the dev site,
 * never in production. Keeps unfinished work (the chat, #76) out of the release until it is ready.
 */
export function experimentsEnabled(): boolean {
  const flag = import.meta.env.VITE_EXPERIMENTS;
  return flag === 'true' || flag === '1';
}
