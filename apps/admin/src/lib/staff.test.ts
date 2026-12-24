import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { checkStaff } from './staff';

const { getClaims, maybeSingle } = vi.hoisted(() => ({ getClaims: vi.fn(), maybeSingle: vi.fn() }));
vi.mock('server-only', () => ({}));
vi.mock('./supabase/server', () => ({
  createClient: async () => ({
    auth: { getClaims },
    from: () => ({ select: () => ({ eq: () => ({ maybeSingle }) }) })
  })
}));

beforeEach(() => {
  vi.useFakeTimers();
  vi.spyOn(console, 'error').mockImplementation(() => {});
  getClaims.mockResolvedValue({ data: { claims: { sub: 'me', aal: 'aal2' } }, error: null });
  maybeSingle.mockResolvedValue({
    data: { role: 'admin', status: 'active', suspended_until: null },
    error: null
  });
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

it('lets staff act, and nobody without the second factor', async () => {
  expect(await checkStaff()).toMatchObject({ staff: { id: 'me', role: 'admin' } });
  expect(vi.getTimerCount()).toBe(0);
  getClaims.mockResolvedValue({ data: { claims: { sub: 'me', aal: 'aal1' } }, error: null });
  expect(await checkStaff()).toEqual({ error: 'not_staff' });
});

it('answers in the form after a few seconds when the session check does not', async () => {
  getClaims.mockReturnValue(new Promise(() => {}));
  const check = checkStaff();
  await vi.advanceTimersByTimeAsync(5000);
  expect(await check).toEqual({ error: 'failed' });
  expect(maybeSingle).not.toHaveBeenCalled();
});
