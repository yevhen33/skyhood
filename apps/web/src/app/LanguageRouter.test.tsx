import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState, type ReactElement } from 'react';
import { Link, useLocation } from 'react-router';
import { useLanguageStore } from '../store/languageStore';
import { LanguageRouter } from './LanguageRouter';

function Page(): ReactElement {
  const { pathname, search } = useLocation();
  const [clicks, setClicks] = useState(0);
  return (
    <>
      <p>{`Page ${pathname}${search}`}</p>
      <Link to="/news">News</Link>
      <button onClick={() => setClicks(clicks + 1)}>{`Clicked ${clicks}`}</button>
    </>
  );
}

const address = () => window.location.pathname + window.location.search + window.location.hash;

function open(path: string, language: 'en' | 'uk' | 'ru'): void {
  window.history.pushState(null, '', path);
  useLanguageStore.setState({ language });
  render(
    <LanguageRouter>
      <Page />
    </LanguageRouter>
  );
}

const switchTo = (language: 'en' | 'uk' | 'ru') =>
  act(() => useLanguageStore.setState({ language }));

afterEach(() => window.history.pushState(null, '', '/'));

describe('LanguageRouter', () => {
  it('shows the language in the address, and hides it from the pages', () => {
    open('/search/702550?from=x#days', 'uk');
    expect(address()).toBe('/uk/search/702550?from=x#days');
    expect(screen.getByText('Page /search/702550?from=x')).toBeInTheDocument();
    expect(screen.getByRole('link')).toHaveAttribute('href', '/uk/news');
  });

  it('leaves English without a prefix', () => {
    open('/about', 'en');
    expect(address()).toBe('/about');
    expect(screen.getByRole('link')).toHaveAttribute('href', '/news');
  });

  it('replaces the language of old links', () => {
    open('/search/702550?lang=uk', 'uk');
    expect(address()).toBe('/uk/search/702550');
  });

  it('survives an address with a double slash', () => {
    window.history.pushState(null, '', `${window.location.origin}/uk//nope`);
    open(window.location.href, 'uk');
    switchTo('en');
    expect(address()).toBe('//nope');
  });

  it('changes the address with the language and keeps the page as it is', async () => {
    open('/', 'en');
    await userEvent.click(screen.getByRole('button'));
    const entries = window.history.length;

    switchTo('uk');
    expect(address()).toBe('/uk');
    switchTo('ru');
    expect(address()).toBe('/ru');
    switchTo('en');
    expect(address()).toBe('/');

    expect(screen.getByText('Clicked 1')).toBeInTheDocument();
    expect(window.history.length).toBe(entries);
  });

  it('goes back to a page in the language chosen since', async () => {
    open('/about', 'en');
    await userEvent.click(screen.getByRole('link'));
    expect(address()).toBe('/news');
    switchTo('uk');
    expect(address()).toBe('/uk/news');

    act(() => window.history.back());
    expect(await screen.findByText('Page /about')).toBeInTheDocument();
    expect(address()).toBe('/uk/about');
  });
});
