import { describe, expect, it } from 'vitest';
import { readSupabaseEnv, readWebUrl } from './env';

describe('readSupabaseEnv', () => {
  it("prefers the panel's own variables", () => {
    expect(
      readSupabaseEnv({
        SUPABASE_URL: 'https://a',
        SUPABASE_PUBLISHABLE_KEY: 'k',
        VITE_SUPABASE_URL: 'https://b'
      })
    ).toEqual({ url: 'https://a', publishableKey: 'k' });
  });

  it('falls back to the shared local ones', () => {
    expect(
      readSupabaseEnv({ VITE_SUPABASE_URL: 'https://b', VITE_SUPABASE_PUBLISHABLE_KEY: 'v' })
    ).toEqual({ url: 'https://b', publishableKey: 'v' });
  });

  it('treats empty lines copied from .env.example as not set', () => {
    expect(
      readSupabaseEnv({
        SUPABASE_URL: '',
        SUPABASE_PUBLISHABLE_KEY: '',
        VITE_SUPABASE_URL: 'https://b',
        VITE_SUPABASE_PUBLISHABLE_KEY: 'v'
      })
    ).toEqual({ url: 'https://b', publishableKey: 'v' });
    expect(readWebUrl({ SKYHOOD_WEB_URL: '', NODE_ENV: 'development' })).toBe(
      'http://localhost:8008'
    );
    expect(readWebUrl({ SKYHOOD_WEB_URL: '', NODE_ENV: 'production' })).toBeNull();
  });

  it('is null when something is missing', () => {
    expect(readSupabaseEnv({ SUPABASE_URL: 'https://a' })).toBeNull();
  });
});
