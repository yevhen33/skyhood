import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AppRoutes } from './AppRoutes';
import { renderWithProviders } from '../test/utils';

/** The footer repeats these links for phones, where the header has no navigation. */
const navLink = (name: string) =>
  within(screen.getByRole('navigation', { name: 'Main' })).getByRole('link', { name });

describe('AppRoutes', () => {
  it('renders the 404 page for unknown routes', async () => {
    renderWithProviders(<AppRoutes />, { route: '/nope' });
    expect(await screen.findByRole('heading', { name: 'Page not found' })).toBeInTheDocument();
  });

  it('navigates between pages and marks the active link', async () => {
    renderWithProviders(<AppRoutes />, { route: '/privacy' });
    await screen.findByRole('heading', { level: 1, name: 'Privacy' });
    expect(navLink('About')).not.toHaveAttribute('aria-current');

    await userEvent.click(navLink('About'));

    expect(
      await screen.findByRole('heading', { level: 1, name: 'About the app' })
    ).toBeInTheDocument();
    expect(navLink('About')).toHaveAttribute('aria-current', 'page');
  });

  it('opens the feedback form from a link to /about#feedback', async () => {
    renderWithProviders(<AppRoutes />, { route: '/about#feedback' });
    await screen.findByRole('heading', { level: 1, name: 'About the app' });

    const feedback = screen.getByRole('form', { name: 'Leave feedback' });
    await waitFor(() => expect(feedback.closest('details')).toHaveAttribute('open'));
    expect(
      screen.getByRole('form', { name: 'Share your ideas' }).closest('details')
    ).not.toHaveAttribute('open');
  });

  it('has no Contacts page any more', async () => {
    renderWithProviders(<AppRoutes />, { route: '/contacts' });
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Page not found' })
    ).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Contacts' })).not.toBeInTheDocument();
  });

  it('has a skip link to the main content', async () => {
    renderWithProviders(<AppRoutes />, { route: '/search' });
    await screen.findByRole('heading', { level: 1 });
    expect(screen.getByRole('link', { name: /skip to content/i })).toHaveAttribute('href', '#main');
    expect(screen.getByRole('main')).toHaveAttribute('id', 'main');
  });

  it('links to the privacy page from the footer', async () => {
    renderWithProviders(<AppRoutes />, { route: '/about' });
    await screen.findByRole('heading', { level: 1, name: 'About the app' });

    await userEvent.click(screen.getByRole('link', { name: 'Privacy' }));

    expect(await screen.findByRole('heading', { level: 1, name: 'Privacy' })).toBeInTheDocument();
    expect(screen.getByText('skyhood:theme')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /BigDataCloud/ })).toHaveAttribute(
      'href',
      'https://www.bigdatacloud.com/privacy-and-cookie-policy'
    );
  });

  it('describes the visit counts on the privacy page only where visits are counted', async () => {
    vi.stubEnv('VITE_COUNT_VISITS', '');
    const { unmount } = renderWithProviders(<AppRoutes />, { route: '/privacy' });
    await screen.findByRole('heading', { level: 1, name: 'Privacy' });
    expect(screen.queryByRole('heading', { name: 'Visit counts' })).not.toBeInTheDocument();
    unmount();

    vi.stubEnv('VITE_COUNT_VISITS', 'true');
    renderWithProviders(<AppRoutes />, { route: '/privacy' });
    expect(await screen.findByRole('heading', { name: 'Visit counts' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Vercel Web Analytics/ })).toBeInTheDocument();
    vi.unstubAllEnvs();
  });

  it.each([
    ['/search', 'Weather in cities around the world · Skyhood'],
    ['/about', 'About · Skyhood'],
    ['/privacy', 'Privacy · Skyhood'],
    ['/terms', 'Terms of use · Skyhood'],
    ['/nope', 'Page not found · Skyhood']
  ])('gives %s a unique document title', async (route, title) => {
    renderWithProviders(<AppRoutes />, { route });
    await screen.findByRole('heading', { level: 1 });
    await waitFor(() => expect(document.title).toBe(title));
  });

  it('starts the new page at the top without scrolling the header away', async () => {
    const scrollTo = vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
    const focus = vi.spyOn(HTMLElement.prototype, 'focus');
    renderWithProviders(<AppRoutes />, { route: '/about' });
    await screen.findByRole('heading', { level: 1, name: 'About the app' });

    await userEvent.click(screen.getByRole('link', { name: 'Privacy' }));
    await screen.findByRole('heading', { level: 1, name: 'Privacy' });

    expect(scrollTo).toHaveBeenCalledWith(0, 0);
    const main = screen.getByRole('main');
    expect(focus.mock.contexts).toContain(main);
    expect(focus.mock.calls[focus.mock.contexts.indexOf(main)]).toEqual([{ preventScroll: true }]);
  });

  it('moves focus to the main content and announces the new page after navigation', async () => {
    renderWithProviders(<AppRoutes />, { route: '/privacy' });
    await screen.findByRole('heading', { level: 1, name: 'Privacy' });
    expect(screen.getByRole('main')).not.toHaveFocus();

    await userEvent.click(navLink('About'));
    await screen.findByRole('heading', { level: 1, name: 'About the app' });

    expect(screen.getByRole('main')).toHaveFocus();
    await waitFor(() =>
      expect(screen.getByText('About · Skyhood', { selector: '[aria-live]' })).toBeInTheDocument()
    );
  });
});
