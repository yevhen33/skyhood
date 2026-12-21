import { describe, expect, it } from 'vitest';
import { contentSecurityPolicy, createNonce } from './csp';

describe('contentSecurityPolicy', () => {
  const policy = contentSecurityPolicy({
    nonce: 'abc',
    supabaseUrl: 'https://project.supabase.co/rest',
    isDev: false
  });

  it('allows only our own scripts and styles, and the nonce', () => {
    expect(policy).toContain("script-src 'self' 'nonce-abc' 'strict-dynamic';");
    expect(policy).toContain("style-src 'self' 'nonce-abc';");
    expect(policy).not.toContain('unsafe');
  });

  it('talks to nobody from the browser', () => {
    expect(policy).toContain("connect-src 'self';");
  });

  it('lets the sign-in form end at Supabase and Google', () => {
    expect(policy).toContain(
      "form-action 'self' https://project.supabase.co https://accounts.google.com;"
    );
  });

  it('cannot be framed', () => {
    expect(policy).toContain("frame-ancestors 'none'");
  });

  it('adds eval only in development', () => {
    const dev = contentSecurityPolicy({ nonce: 'abc', supabaseUrl: null, isDev: true });
    expect(dev).toContain("'unsafe-eval'");
    expect(dev).not.toContain('upgrade-insecure-requests');
  });

  it('makes a new nonce each time', () => {
    expect(createNonce()).not.toBe(createNonce());
  });
});
