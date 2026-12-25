import axe from 'axe-core';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AppRoutes } from '../../app/AppRoutes';
import { LANGUAGES } from '../../i18n/languages';
import { useLanguageStore } from '../../store/languageStore';
import { renderWithProviders } from '../../test/utils';

const TOKEN = '3f0f7e0c-5a53-4c39-9d0b-0d7a3c9e1a11';

beforeEach(() => {
  vi.stubEnv('VITE_SUPABASE_URL', 'https://project.supabase.co');
  vi.stubEnv('VITE_SUPABASE_PUBLISHABLE_KEY', 'publishable');
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

it('unsubscribes only after a click, and can try again', async () => {
  const fetchMock = vi.fn(
    async (_url: string, _init: RequestInit) => new Response(null, { status: 204 })
  );
  fetchMock.mockResolvedValueOnce(new Response(null, { status: 502 }));
  vi.stubGlobal('fetch', fetchMock);
  renderWithProviders(<AppRoutes />, { route: `/unsubscribe#${TOKEN}` });
  const button = await screen.findByRole('button', { name: 'Unsubscribe' });
  const calls = () => fetchMock.mock.calls.filter(([url]) => url.startsWith('/api/unsubscribe'));
  expect(calls()).toHaveLength(0);
  await userEvent.click(screen.getByRole('link', { name: 'Skip to content' }));

  await userEvent.click(button);
  expect(await screen.findByText(/That didn't work/)).toBeVisible();
  await userEvent.click(button);
  expect(await screen.findByText(/no more news will come/)).toBeVisible();
  expect(button).not.toBeInTheDocument();
  expect(calls()[1]?.[0]).toBe(`/api/unsubscribe?token=${TOKEN}`);
});

it.each(LANGUAGES)('explains a link without its key, accessibly (%s)', async language => {
  useLanguageStore.setState({ language });
  const { container } = renderWithProviders(<AppRoutes />, { route: '/unsubscribe' });
  await screen.findByRole('heading', { level: 1 });
  expect(container.querySelector('main button')).toBeNull();
  const { violations } = await axe.run(container, {
    rules: { 'color-contrast': { enabled: false } }
  });
  expect(violations.map(violation => violation.id)).toEqual([]);
});
