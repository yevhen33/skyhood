import { lazy, Suspense, useState, type ReactElement } from 'react';
import { ErrorBoundary } from 'react-error-boundary';
import { useLocation, useNavigate, useNavigationType } from 'react-router';
import { Button } from '@skyhood/ui';
import { lazyModules } from '../../app/routeModules';
import { SearchBox } from '../../components/SearchBox/SearchBox';
import { usePageMeta } from '../../hooks/usePageMeta';
import { useT } from '../../i18n';
import { reportError } from '../../lib/monitoring';

const loadCities = () => lazy(lazyModules.allCities);

/** Full-screen search on phones: the header's search button opens it. */
export default function SearchPage(): ReactElement {
  const t = useT();
  const navigate = useNavigate();
  const navigationType = useNavigationType();
  const { key, hash } = useLocation();
  // In the state, because a lazy component remembers a failure for good: a retry needs a new one.
  const [AllCities, setAllCities] = useState(loadCities);
  const hasHistory = key !== 'default';
  usePageMeta(t.search.meta.title, t.search.meta.description);

  return (
    <div className="mx-auto grid w-full max-w-160 grid-cols-1 gap-6 py-3 md:py-12">
      <h1 className="text-center text-2xl max-md:sr-only">{t.search.title}</h1>
      <SearchBox
        variant="page"
        // With a hash, the list of cities was asked for.
        focusOnMount={navigationType === 'PUSH' && hash === ''}
        onCancel={() => void (hasHistory ? navigate(-1) : navigate('/'))}
      />
      <ErrorBoundary
        onError={error => reportError('Failed to show all cities', error)}
        onReset={() => setAllCities(loadCities)}
        fallbackRender={({ resetErrorBoundary }) =>
          // An extra, unless someone came for it.
          hash && (
            <div role="alert" className="flex flex-col items-start gap-4">
              <p>{t.common.somethingWentWrong}</p>
              <Button variant="secondary" onClick={resetErrorBoundary}>
                {t.common.tryAgain}
              </Button>
            </div>
          )
        }>
        <Suspense fallback={null}>
          <AllCities />
        </Suspense>
      </ErrorBoundary>
    </div>
  );
}
