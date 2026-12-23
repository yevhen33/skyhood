import { lazy, Suspense, useState, type ReactElement } from 'react';
import { PersistQueryClientProvider } from '@tanstack/react-query-persist-client';
import { createPersistOptions, createQueryClient } from './queryClient';
import { refreshRestoredPlace } from './refreshRestoredPlace';
import { ErrorBoundary } from 'react-error-boundary';
import { AppRoutes } from './AppRoutes';
import { LanguageRouter } from './LanguageRouter';
import { useApplyTheme } from '../hooks/useApplyTheme';
import { useApplyLanguage } from '../hooks/useApplyLanguage';

// Registers the service worker too: both can wait until the first screen is there.
const UpdatePrompt = lazy(() => import('../pwa/UpdatePrompt'));
const InstallOffer = lazy(() => import('../pwa/InstallOffer'));

export function App(): ReactElement {
  const [queryClient] = useState(createQueryClient);
  const [persistOptions] = useState(() => createPersistOptions());
  useApplyTheme();
  useApplyLanguage();

  return (
    <PersistQueryClientProvider
      client={queryClient}
      persistOptions={persistOptions}
      onSuccess={() => void refreshRestoredPlace(queryClient)}>
      <LanguageRouter>
        <AppRoutes />
      </LanguageRouter>
      {/* Extras: if one fails to load, the weather stays. */}
      {[UpdatePrompt, InstallOffer].map((Extra, index) => (
        <ErrorBoundary key={index} fallback={null}>
          <Suspense fallback={null}>
            <Extra />
          </Suspense>
        </ErrorBoundary>
      ))}
    </PersistQueryClientProvider>
  );
}
