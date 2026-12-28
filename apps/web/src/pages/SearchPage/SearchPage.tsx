import { lazy, Suspense, type ReactElement } from 'react';
import { ErrorBoundary } from 'react-error-boundary';
import { useLocation, useNavigate, useNavigationType } from 'react-router';
import { lazyModules } from '../../app/routeModules';
import { SearchBox } from '../../components/SearchBox/SearchBox';
import { usePageMeta } from '../../hooks/usePageMeta';
import { useT } from '../../i18n';
import { reportError } from '../../lib/monitoring';

const AllCities = lazy(lazyModules.allCities);

/** Full-screen search on phones: the header's search button opens it. */
export default function SearchPage(): ReactElement {
  const t = useT();
  const navigate = useNavigate();
  const navigationType = useNavigationType();
  const { key, hash } = useLocation();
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
        fallback={null}
        onError={error => reportError('Failed to show all cities', error)}>
        <Suspense fallback={null}>
          <AllCities />
        </Suspense>
      </ErrorBoundary>
    </div>
  );
}
