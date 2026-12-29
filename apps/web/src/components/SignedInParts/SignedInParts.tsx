import { lazy, Suspense, type ComponentType, type ReactElement } from 'react';
import { ErrorBoundary } from 'react-error-boundary';
import { lazyModules } from '../../app/routeModules';
import { reportError } from '../../lib/monitoring';

/** `failure`: what to report. Offline, an online status that didn't load is nothing to report. */
const PARTS: readonly { Part: ComponentType; failure?: string }[] = [
  { Part: lazy(() => import('../PresenceTracker/PresenceTracker')) },
  { Part: lazy(() => import('../SyncTracker/SyncTracker')), failure: 'The sync failed' },
  { Part: lazy(lazyModules.chat), failure: 'The chat failed' }
];

/**
 * What runs on every page for a signed-in person: the online status (#143), the sync of cities (#73)
 * and the chat (#76). Each on its own, so that a failure of one doesn't stop the others.
 */
export default function SignedInParts(): ReactElement {
  return (
    <>
      {PARTS.map(({ Part, failure }, index) => (
        <ErrorBoundary
          key={index}
          fallback={null}
          onError={error => {
            if (failure) reportError(failure, error);
          }}>
          <Suspense fallback={null}>
            <Part />
          </Suspense>
        </ErrorBoundary>
      ))}
    </>
  );
}
