import { act, renderHook } from '@testing-library/react';
import { registerSW } from 'virtual:pwa-register';
import { useServiceWorkerUpdate } from './useServiceWorkerUpdate';

vi.mock('virtual:pwa-register', () => ({ registerSW: vi.fn() }));

const register = vi.mocked(registerSW);

it('registers once, however often it renders, and offers a waiting update', () => {
  const update = vi.fn(() => Promise.resolve());
  register.mockReturnValue(update);
  const { result, rerender } = renderHook(() => useServiceWorkerUpdate());
  rerender();
  expect(register).toHaveBeenCalledTimes(1);
  expect(result.current.updateAvailable).toBe(false);

  act(() => register.mock.calls[0]?.[0]?.onNeedRefresh?.());
  expect(result.current.updateAvailable).toBe(true);
  act(() => result.current.applyUpdate());
  expect(update).toHaveBeenCalledWith(true);
  act(() => result.current.dismiss());
  expect(result.current.updateAvailable).toBe(false);
});
