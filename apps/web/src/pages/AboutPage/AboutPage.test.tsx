import { screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { renderWithProviders } from '../../test/utils';
import AboutPage from './AboutPage';

afterEach(() => vi.unstubAllEnvs());

function stubAccounts(url: string): void {
  vi.stubEnv('VITE_SUPABASE_URL', url);
  vi.stubEnv('VITE_SUPABASE_PUBLISHABLE_KEY', 'sb_publishable_test');
}

describe('AboutPage', () => {
  it('tells about the account and the chat, with a link to the account', () => {
    stubAccounts('https://project.supabase.co');
    renderWithProviders(<AboutPage />);

    expect(screen.getByRole('heading', { name: 'Chat with friends' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Open the account' })).toHaveAttribute(
      'href',
      '/account'
    );
  });

  it('says nothing about them in a build without accounts', () => {
    stubAccounts('');
    renderWithProviders(<AboutPage />);

    expect(screen.queryByRole('heading', { name: 'Chat with friends' })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Open the account' })).not.toBeInTheDocument();
  });
});
