import { act, render } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { useLanguageStore } from '../store/languageStore';
import { useRouteAnnouncerStore } from '../store/routeAnnouncerStore';
import { resetPageTitleState, usePageMeta } from './usePageMeta';

interface PageProps {
  title: string;
  description: string;
  noIndex?: boolean;
}

function Page({ title, description, noIndex }: PageProps) {
  usePageMeta(title, description, { noIndex });
  return null;
}

const describedBy = () =>
  document.head.querySelector<HTMLMetaElement>('meta[name="description"]')?.content;
const robots = () => document.head.querySelector<HTMLMetaElement>('meta[name="robots"]')?.content;
const canonical = () => document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]')?.href;

describe('usePageMeta', () => {
  afterEach(() => {
    document.head
      .querySelectorAll(
        'meta[name="description"], meta[name="robots"], link[rel="canonical"], link[hreflang]'
      )
      .forEach(el => el.remove());
  });

  it('sets the title, one description and a canonical URL per route', async () => {
    const router = createMemoryRouter(
      [
        { path: '/about/', element: <Page title="About" description="About the app." /> },
        { path: '/news', element: <Page title="News" description="World news." /> }
      ],
      { initialEntries: ['/about/?ref=x'] }
    );
    render(<RouterProvider router={router} />);

    expect(document.title).toBe('About · Skyhood');
    expect(describedBy()).toBe('About the app.');
    // No trailing slash or query string, so variants of one page don't compete.
    expect(canonical()).toBe(`${window.location.origin}/about`);

    await act(() => router.navigate('/news'));

    expect(describedBy()).toBe('World news.');
    expect(canonical()).toBe(`${window.location.origin}/news`);
    expect(document.head.querySelectorAll('meta[name="description"]')).toHaveLength(1);
    expect(document.head.querySelectorAll('link[rel="canonical"]')).toHaveLength(1);
  });

  it('announces the first navigation from a page that came with its title', async () => {
    resetPageTitleState();
    document.title = 'About · Skyhood';
    const announce = vi.fn();
    useRouteAnnouncerStore.setState({ announce });
    const router = createMemoryRouter(
      [
        { path: '/about', element: <Page title="About" description="About the app." /> },
        { path: '/news', element: <Page title="News" description="World news." /> }
      ],
      { initialEntries: ['/about'] }
    );
    render(<RouterProvider router={router} />);
    expect(announce).not.toHaveBeenCalled();

    await act(() => router.navigate('/news'));

    expect(announce).toHaveBeenCalledExactlyOnceWith('News · Skyhood');
  });

  it('names the address of the page in its language, and its translations', () => {
    useLanguageStore.setState({ language: 'uk' });
    const router = createMemoryRouter(
      [{ path: '/news', element: <Page title="Новини" description="Новини світу." /> }],
      { initialEntries: ['/news'] }
    );
    render(<RouterProvider router={router} />);
    const { origin } = window.location;
    expect(canonical()).toBe(`${origin}/uk/news`);
    const links = [...document.head.querySelectorAll<HTMLLinkElement>('link[rel="alternate"]')];
    expect(links.map(link => [link.hreflang, link.href])).toEqual([
      ['en', `${origin}/news`],
      ['uk', `${origin}/uk/news`],
      ['ru', `${origin}/ru/news`],
      ['x-default', `${origin}/news`]
    ]);
  });

  it('keeps a page out of search engines, and only that page', async () => {
    const router = createMemoryRouter(
      [
        { path: '/news', element: <Page title="News" description="World news." /> },
        { path: '*', element: <Page title="Not found" description="No such page." noIndex /> }
      ],
      { initialEntries: ['/news'] }
    );
    render(<RouterProvider router={router} />);
    expect(robots()).toBeUndefined();

    await act(() => router.navigate('/nope'));
    expect(robots()).toBe('noindex');
    expect(canonical()).toBeUndefined();
    expect(document.head.querySelector('link[hreflang]')).toBeNull();

    await act(() => router.navigate('/news'));
    expect(robots()).toBeUndefined();
    expect(canonical()).toBe(`${window.location.origin}/news`);
  });
});
