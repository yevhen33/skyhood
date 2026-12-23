import { NextRequest } from 'next/server';
import { AuthRetryableFetchError } from '@supabase/supabase-js';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { proxy } from './proxy';

const { getClaims, maybeSingle } = vi.hoisted(() => ({ getClaims: vi.fn(), maybeSingle: vi.fn() }));
vi.mock('@supabase/ssr', () => ({
  createServerClient: () => ({
    auth: { getClaims },
    from: () => ({ select: () => ({ eq: () => ({ maybeSingle }) }) })
  })
}));

const visit = (path = '/reports') => proxy(new NextRequest(`https://admin.example${path}`));
const ADMIN = { role: 'admin', status: 'active', suspended_until: null };

beforeEach(() => {
  vi.stubEnv('SUPABASE_URL', 'https://db.example');
  vi.stubEnv('SUPABASE_PUBLISHABLE_KEY', 'sb_publishable_test');
  vi.spyOn(console, 'error').mockImplementation(() => {});
  getClaims.mockResolvedValue({ data: { claims: { sub: 'me', aal: 'aal2' } }, error: null });
  maybeSingle.mockResolvedValue({ data: ADMIN, error: null });
});

describe('proxy', () => {
  it('lets staff through and sends others away', async () => {
    expect((await visit()).status).toBe(200);
    maybeSingle.mockResolvedValue({ data: null, error: null });
    expect((await visit()).headers.get('location')).toBe('https://admin.example/no-access');
    getClaims.mockResolvedValue({ data: null, error: null });
    expect((await visit()).headers.get('location')).toBe('https://admin.example/sign-in');
  });

  it.each([
    [
      'role',
      () => maybeSingle.mockResolvedValue({ data: null, error: { code: '', message: 'x' } })
    ],
    [
      'session',
      () =>
        getClaims.mockResolvedValue({ data: null, error: new AuthRetryableFetchError('x', 503) })
    ]
  ])('says it is unavailable when the %s cannot be checked', async (_what, fail) => {
    fail();
    const response = await visit();
    expect(response.status).toBe(503);
    expect(response.headers.get('location')).toBeNull();
    expect(response.headers.get('x-middleware-rewrite')).toBe('https://admin.example/unavailable');
    expect(response.headers.get('Content-Security-Policy')).toContain('nonce-');
    expect(console.error).toHaveBeenCalledOnce();
  });
});
