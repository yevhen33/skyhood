import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import * as api from '../api/newsletter';
import { useNewsletterConsent, useSaveNewsletterConsent } from './useNewsletter';

vi.mock('../api/newsletter', () => ({
  loadNewsletterConsent: vi.fn(),
  saveNewsletterConsent: vi.fn(async () => {})
}));

it('a slow answer from before the change does not undo it', async () => {
  vi.mocked(api.loadNewsletterConsent).mockResolvedValueOnce(false);
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  const { result } = renderHook(
    () => ({ consent: useNewsletterConsent('me'), save: useSaveNewsletterConsent('me') }),
    { wrapper }
  );
  await waitFor(() => expect(result.current.consent.data).toBe(false));

  let answer = (_isAgreed: boolean) => {};
  vi.mocked(api.loadNewsletterConsent).mockReturnValueOnce(
    new Promise(resolve => (answer = resolve))
  );
  act(() => void result.current.consent.refetch());
  await act(() => result.current.save.mutateAsync(true));
  await act(async () => answer(false));
  // The hook shows a change of the cache a moment later.
  await waitFor(() => expect(result.current.consent.data).toBe(true));
});
