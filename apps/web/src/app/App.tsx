import { lazy, Suspense, useState, type ReactElement } from 'react';
import { BrowserRouter } from 'react-router';
import { PersistQueryClientProvider } from '@tanstack/react-query-persist-client';
import { createPersistOptions, createQueryClient } from './queryClient';
import { refreshRestoredPlace } from './refreshRestoredPlace';
import { AppRoutes } from './AppRoutes';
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
      <BrowserRouter>
        <AppRoutes />
      </BrowserRouter>
      <Suspense fallback={null}>
        <UpdatePrompt />
        <InstallOffer />
      </Suspense>
    </PersistQueryClientProvider>
  );
}
