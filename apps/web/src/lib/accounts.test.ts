import { hasStoredSession, SESSION_STORAGE_KEY } from './accounts';

describe('hasStoredSession', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    localStorage.clear();
  });

  it('is false without Supabase, even with a session stored', () => {
    vi.stubEnv('VITE_SUPABASE_URL', '');
    localStorage.setItem(SESSION_STORAGE_KEY, '{}');
    expect(hasStoredSession()).toBe(false);
  });

  it('follows the stored session when accounts are on', () => {
    vi.stubEnv('VITE_SUPABASE_URL', 'https://project.supabase.co');
    vi.stubEnv('VITE_SUPABASE_PUBLISHABLE_KEY', 'publishable');
    expect(hasStoredSession()).toBe(false);
    localStorage.setItem(SESSION_STORAGE_KEY, '{}');
    expect(hasStoredSession()).toBe(true);
  });
});
