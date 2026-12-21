import type { Metadata } from 'next';
import { cookies } from 'next/headers';
import type { ReactElement, ReactNode } from 'react';
import { getLanguage, getMessages } from '@/i18n';
import { parseTheme, THEME_COOKIE } from '@/lib/theme';
import './globals.css';

export const metadata: Metadata = {
  title: { template: '%s · Skyhood Admin', default: 'Skyhood Admin' },
  robots: { index: false, follow: false }
};

interface RootLayoutProps {
  children: ReactNode;
}

export default async function RootLayout({ children }: RootLayoutProps): Promise<ReactElement> {
  const [language, text, cookieStore] = await Promise.all([
    getLanguage(),
    getMessages(),
    cookies()
  ]);
  const theme = parseTheme(cookieStore.get(THEME_COOKIE)?.value);
  return (
    <html lang={language} data-theme={theme === 'system' ? undefined : theme}>
      <body className="min-h-dvh font-sans antialiased">
        <a
          href="#main"
          className="sr-only z-30 rounded-full bg-primary px-6 py-3 text-sm font-medium text-on-primary focus:not-sr-only focus:absolute focus:top-2 focus:left-2">
          {text.skipToContent}
        </a>
        {children}
      </body>
    </html>
  );
}
