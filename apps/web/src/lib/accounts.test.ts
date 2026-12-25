import { hasAccountEntry, hasStoredSession, SESSION_STORAGE_KEY } from './accounts';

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

describe('hasAccountEntry', () => {
  beforeEach(() => {
    vi.stubEnv('VITE_SUPABASE_URL', 'https://project.supabase.co');
    vi.stubEnv('VITE_SUPABASE_PUBLISHABLE_KEY', 'publishable');
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    localStorage.clear();
  });

  it('is there wherever accounts are', () => {
    expect(hasAccountEntry()).toBe(true);
    vi.stubEnv('VITE_SUPABASE_URL', '');
    expect(hasAccountEntry()).toBe(false);
  });

  it('is only for signed-in people while accounts are hidden', () => {
    vi.stubEnv('VITE_ACCOUNTS_HIDDEN', 'true');
    expect(hasAccountEntry()).toBe(false);
    localStorage.setItem(SESSION_STORAGE_KEY, '{}');
    expect(hasAccountEntry()).toBe(true);
  });
});
