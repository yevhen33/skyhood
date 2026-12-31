import { lazy, Suspense, type ReactElement } from 'react';
import { ErrorBoundary } from 'react-error-boundary';
import type { SignedInProfileProps } from './SignedInProfile';

const SignedInProfile = lazy(() => import('./SignedInProfile'));

/** Without the profile the link still leads to the account. */
export function EntryLoader(props: SignedInProfileProps): ReactElement {
  return (
    <ErrorBoundary fallback={null}>
      <Suspense fallback={null}>
        <SignedInProfile {...props} />
      </Suspense>
    </ErrorBoundary>
  );
}
