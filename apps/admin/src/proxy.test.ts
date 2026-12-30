import { NextRequest } from 'next/server';
import { AuthRetryableFetchError } from '@supabase/supabase-js';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { proxy } from './proxy';

const { createServerClient, getClaims, fromMock } = vi.hoisted(() => ({
  createServerClient: vi.fn(),
  getClaims: vi.fn(),
  fromMock: vi.fn()
}));
vi.mock('@supabase/ssr', () => ({ createServerClient }));

const visit = (path = '/reports') => proxy(new NextRequest(`https://admin.example${path}`));

beforeEach(() => {
  vi.stubEnv('SUPABASE_URL', 'https://db.example');
  vi.stubEnv('SUPABASE_PUBLISHABLE_KEY', 'sb_publishable_test');
  vi.spyOn(console, 'error').mockImplementation(() => {});
  createServerClient.mockReturnValue({ auth: { getClaims }, from: fromMock });
  getClaims.mockResolvedValue({ data: { claims: { sub: 'me', aal: 'aal2' } }, error: null });
});

describe('proxy', () => {
  it('lets a signed-in visitor through and sends guests and one-factor sessions on', async () => {
    expect((await visit()).status).toBe(200);
    getClaims.mockResolvedValue({ data: { claims: { sub: 'me', aal: 'aal1' } }, error: null });
    expect((await visit()).headers.get('location')).toBe('https://admin.example/mfa');
    getClaims.mockResolvedValue({ data: null, error: null });
    expect((await visit()).headers.get('location')).toBe('https://admin.example/sign-in');
  });

  it('keeps the session out of reach of scripts', async () => {
    await visit();
    expect(createServerClient).toHaveBeenLastCalledWith(
      'https://db.example',
      'sb_publishable_test',
      expect.objectContaining({ cookieOptions: expect.objectContaining({ httpOnly: true }) })
    );
  });

  it('never queries the database: the role is the layout and the database job', async () => {
    await visit();
    expect(fromMock).not.toHaveBeenCalled();
  });

  it('says it is unavailable when the session cannot be checked', async () => {
    getClaims.mockResolvedValue({ data: null, error: new AuthRetryableFetchError('x', 503) });
    const response = await visit();
    expect(response.status).toBe(503);
    expect(response.headers.get('location')).toBeNull();
    expect(response.headers.get('x-middleware-rewrite')).toBe('https://admin.example/unavailable');
    expect(response.headers.get('Content-Security-Policy')).toContain('nonce-');
    expect(console.error).toHaveBeenCalledOnce();
  });

  it('lets an action through while unavailable, so it answers in its own form', async () => {
    getClaims.mockResolvedValue({ data: null, error: new AuthRetryableFetchError('x', 503) });
    const response = await proxy(
      new NextRequest('https://admin.example/reports', {
        method: 'POST',
        headers: { 'next-action': 'id' }
      })
    );
    expect(response.status).toBe(200);
    expect(response.headers.get('x-middleware-rewrite')).toBeNull();
  });

  it('does not touch the session for a prefetch', async () => {
    const response = await proxy(
      new NextRequest('https://admin.example/reports', {
        headers: { 'next-router-prefetch': '1' }
      })
    );
    expect(response.status).toBe(200);
    expect(response.headers.get('location')).toBeNull();
    expect(response.headers.get('Content-Security-Policy')).toContain('nonce-');
    expect(getClaims).not.toHaveBeenCalled();
  });

  it('does not wait for a silent auth server', async () => {
    const deadline = new AbortController();
    vi.spyOn(AbortSignal, 'timeout').mockReturnValue(deadline.signal);
    getClaims.mockReturnValue(new Promise(() => {}));
    const response = visit();
    deadline.abort();
    expect((await response).status).toBe(503);
  });
});
