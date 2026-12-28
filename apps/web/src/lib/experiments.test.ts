import { experimentsEnabled } from './experiments';

describe('experimentsEnabled', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('is on for "true" or "1"', () => {
    vi.stubEnv('VITE_EXPERIMENTS', 'true');
    expect(experimentsEnabled()).toBe(true);
    vi.stubEnv('VITE_EXPERIMENTS', '1');
    expect(experimentsEnabled()).toBe(true);
  });

  it('is off when unset or any other value', () => {
    vi.stubEnv('VITE_EXPERIMENTS', '');
    expect(experimentsEnabled()).toBe(false);
    vi.stubEnv('VITE_EXPERIMENTS', 'false');
    expect(experimentsEnabled()).toBe(false);
    vi.stubEnv('VITE_EXPERIMENTS', 'yes');
    expect(experimentsEnabled()).toBe(false);
  });
});
