import { expect, it, vi } from 'vitest';
import { verifyMfa } from './actions';

const { listFactors, challengeAndVerify } = vi.hoisted(() => ({
  listFactors: vi.fn(),
  challengeAndVerify: vi.fn()
}));
vi.mock('@/lib/supabase/server', () => ({
  createClient: async () => ({ auth: { mfa: { listFactors, challengeAndVerify } } })
}));

const submit = () => {
  const form = new FormData();
  form.set('code', '123456');
  return verifyMfa({ status: 'idle' }, form);
};

it('blames the code only when it was checked', async () => {
  listFactors.mockResolvedValue({ data: null, error: { message: 'unavailable' } });
  expect(await submit()).toEqual({ status: 'failed' });
  expect(challengeAndVerify).not.toHaveBeenCalled();

  listFactors.mockResolvedValue({
    data: { totp: [{ id: 'factor', status: 'verified' }] },
    error: null
  });
  challengeAndVerify.mockResolvedValue({ error: { code: 'mfa_verification_failed' } });
  expect(await submit()).toEqual({ status: 'wrong_code' });
});
