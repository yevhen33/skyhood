import { lazy, Suspense, useEffect, useRef, type ReactElement } from 'react';
import { Outlet, useLocation } from 'react-router';
import { reportError } from '../../lib/monitoring';
import { QueryErrorResetBoundary } from '@tanstack/react-query';
import { ErrorBoundary } from 'react-error-boundary';
import { useT } from '../../i18n';
import { Spinner } from '../Spinner/Spinner';
import { ErrorState } from '../ErrorState/ErrorState';
import { OfflineNotice } from '../OfflineNotice/OfflineNotice';
import { useSavedPlaceNames } from '../../hooks/queries';
import { DESKTOP_QUERY, useMediaQuery } from '../../hooks/useMediaQuery';
import { useSignedInWhenIdle } from '../../hooks/useSignedInWhenIdle';
import { lazyModule, needsReload, resetFailedModules } from '../../lib/lazyModule';
import { dropLeftoverPush } from '../../lib/leftoverPush';
import { toUserMessage } from '../../lib/errorMessages';
import { useRouteAnnouncerStore } from '../../store/routeAnnouncerStore';
import { isFromTheTop } from './fromTheTop';
import { Header } from './Header';
import { TabBar } from './TabBar';

// Always below the first screen, and the largest part of the frame.
const Footer = lazyModule(() => import('./Footer'));
const UndoToast = lazy(() => import('../UndoToast/UndoToast'));
const SignedInParts = lazy(() => import('../SignedInParts/SignedInParts'));

export function Layout(): ReactElement {
  const t = useT();
  useSavedPlaceNames();
  const location = useLocation();
  const isSearchPage = location.pathname === '/search';
  // The weather screen shows the notice itself: on phones its sky starts right under the header.
  const isWeatherPage = location.pathname === '/' || /^\/search\/./.test(location.pathname);
  const mainRef = useRef<HTMLElement>(null);
  const previousPathRef = useRef(location.pathname);
  const previousKeyRef = useRef(location.key);
  const announcement = useRouteAnnouncerStore(state => state.message);
  const isSignedInReady = useSignedInWhenIdle();
  // The search takes the whole screen of a phone and has its own way back.
  const hasTabBar = !useMediaQuery(DESKTOP_QUERY) && !isSearchPage;

  // Again at every start, in case it failed when the session ended.
  useEffect(() => {
    dropLeftoverPush().catch((error: unknown) =>
      reportError('Failed to stop the weather warnings', error)
    );
  }, []);

  // After client-side navigation, the new page starts at the top, and focus moves to its content
  // so keyboard and screen reader users start there instead of on the link they clicked
  // (WCAG 2.4.3). Focusing without preventScroll would scroll the header out of view.
  useEffect(() => {
    const isSameEntry = previousKeyRef.current === location.key;
    const isSamePage = previousPathRef.current === location.pathname;
    previousKeyRef.current = location.key;
    previousPathRef.current = location.pathname;
    if (isSameEntry || (isSamePage && !isFromTheTop(location.state))) return;
    // A link to a part of the page (e.g. /about#feedback) scrolls to that part itself.
    if (!location.hash) window.scrollTo(0, 0);
    // The search page focuses its own field, unless the link was to its list of cities.
    if (isSearchPage && !location.hash) return;
    const focusMain = () => mainRef.current?.focus({ preventScroll: true });
    // A link in a modal (the settings on phones): the page takes no focus until the modal has slid
    // away and given the focus back to its button.
    const modal = document.querySelector('dialog[open]');
    if (!modal) {
      focusMain();
      return;
    }
    modal.addEventListener('close', focusMain, { once: true });
    return () => modal.removeEventListener('close', focusMain);
  }, [location.key, location.pathname, location.hash, location.state, isSearchPage]);

  return (
    // The tab bar, fixed at the bottom, would cover the end of the footer.
    <div className="group/layout flex min-h-dvh flex-col has-data-tab-bar:pb-[calc(3.5rem+env(safe-area-inset-bottom))]">
      <a
        href="#main"
        className="sr-only z-30 rounded-full bg-primary px-6 py-3 font-sans text-sm font-medium text-on-primary focus:not-sr-only focus:absolute focus:top-2 focus:left-2">
        {t.layout.skipToContent}
      </a>
      <Header />

      <p className="sr-only" aria-live="polite" aria-atomic="true">
        {announcement}
      </p>
      <main
        id="main"
        ref={mainRef}
        // While a page loads, the footer waits below the screen, so the content doesn't push it away.
        // An error that replaces the content keeps that height: a short page would pull it up.
        className="mx-auto w-full max-w-308 flex-1 px-4 outline-none has-data-error:min-h-dvh has-data-loading:min-h-dvh"
        tabIndex={-1}>
        {!isWeatherPage && <OfflineNotice className="pt-4" />}
        <QueryErrorResetBoundary>
          {({ reset }) => (
            <ErrorBoundary
              onReset={() => {
                resetFailedModules();
                reset();
              }}
              resetKeys={[location.pathname]}
              onError={(error, info) =>
                reportError('Unhandled error in page', error, {
                  componentStack: info.componentStack
                })
              }
              fallbackRender={({ error, resetErrorBoundary }) => (
                <div className="py-4 md:py-6">
                  <ErrorState
                    message={toUserMessage(error, t)}
                    onRetry={
                      needsReload(error) ? () => window.location.reload() : resetErrorBoundary
                    }
                  />
                </div>
              )}>
              <Suspense fallback={<Spinner />}>
                <Outlet />
              </Suspense>
            </ErrorBoundary>
          )}
        </QueryErrorResetBoundary>
      </main>

      <ErrorBoundary
        fallback={null}
        // The next page tries again.
        resetKeys={[location.pathname]}
        onReset={resetFailedModules}
        onError={error => reportError('Failed to show the footer', error)}>
        <Suspense fallback={null}>
          <Footer
            isShort={/^\/account(\/|$)/.test(location.pathname)}
            className={isSearchPage ? 'max-md:hidden' : undefined}
          />
        </Suspense>
      </ErrorBoundary>
      {hasTabBar && <TabBar />}
      <Suspense fallback={null}>
        <UndoToast />
      </Suspense>
      {/* The online status, sync and chat: supabase-js comes after the weather, and only then. */}
      {isSignedInReady && (
        // Offline or a failed download: then they are missing, and nothing else changes.
        <ErrorBoundary fallback={null}>
          <Suspense fallback={null}>
            <SignedInParts />
          </Suspense>
        </ErrorBoundary>
      )}
    </div>
  );
}
