import { lazy, Suspense, useState, type ReactElement } from 'react';
import { ErrorBoundary } from 'react-error-boundary';
import { Button, Dialog } from '@skyhood/ui';
import type { Place } from '../../api/types';
import { lazyModules } from '../../app/routeModules';
import { useT } from '../../i18n';
import { reportError } from '../../lib/monitoring';
import type { UsualComparison } from '../../lib/usual';

const loadDetails = () => lazy(lazyModules.usualDetails);

interface UsualDialogProps {
  open: boolean;
  onClose: () => void;
  comparison: UsualComparison;
  place: Pick<Place, 'id' | 'name'>;
  /** Local day of the place, YYYY-MM-DD. */
  date: string;
  /** Address of the picture of the sky. */
  sky: string;
}

/** How unusual the day is. Its content loads with the first opening. */
export function UsualDialog({
  open,
  onClose,
  comparison,
  ...details
}: UsualDialogProps): ReactElement {
  const t = useT();
  // In the state, because a lazy component remembers a failure for good: a retry needs a new one.
  const [UsualDetails, setUsualDetails] = useState(loadDetails);
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={t.usual.difference(comparison.difference)}
      closeLabel={t.common.done}>
      <ErrorBoundary
        onError={error => reportError('Failed to show the usual temperature', error)}
        onReset={() => setUsualDetails(loadDetails)}
        fallbackRender={({ resetErrorBoundary }) => (
          <div role="alert" className="grid gap-4">
            <p>{t.common.somethingWentWrong}</p>
            <Button onClick={resetErrorBoundary}>{t.common.tryAgain}</Button>
          </div>
        )}>
        <Suspense
          fallback={
            <p role="status" className="min-h-44 text-text-muted">
              {t.common.loading}
            </p>
          }>
          <UsualDetails comparison={comparison} {...details} />
        </Suspense>
      </ErrorBoundary>
    </Dialog>
  );
}
