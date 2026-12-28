import { lazy, Suspense, useEffect, useRef, useState, type ReactElement } from 'react';
import { ErrorBoundary } from 'react-error-boundary';
import { Button, Card } from '@skyhood/ui';
import type { HourlyForecast, Place } from '../../api/types';
import { lazyModules } from '../../app/routeModules';
import { useT } from '../../i18n';
import { reportError } from '../../lib/monitoring';

const CARD_HEIGHT = 296;

const loadMap = () => lazy(lazyModules.rainMap);

export interface RainMapProps {
  place: Place;
  hourly: HourlyForecast[];
  now: Date;
  timeZone: string;
  /** Local day of the place, YYYY-MM-DD. */
  today: string;
}

interface RainMapCardProps extends RainMapProps {
  className?: string;
}

/**
 * Precipitation around the place. The map is several times larger than the app, so it loads only
 * for people who scroll down to it.
 */
export function RainMapCard({ className, ...props }: RainMapCardProps): ReactElement {
  const t = useT();
  const ref = useRef<HTMLDivElement>(null);
  const [isSeen, setIsSeen] = useState(false);
  // In the state, because a lazy component remembers a failure for good: a retry needs a new one.
  const [RainMap, setRainMap] = useState(loadMap);

  useEffect(() => {
    const element = ref.current;
    if (!element || isSeen) return;
    const observer = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting)) setIsSeen(true);
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, [isSeen]);

  const loading = (
    <p role="status" className="text-text-muted">
      {t.common.loading}
    </p>
  );
  return (
    <Card title={t.rainMap.title} className={className}>
      {/* One height in every state, so nothing under it moves. */}
      <div ref={ref} className="mt-4" style={{ height: CARD_HEIGHT }}>
        {isSeen && (
          <ErrorBoundary
            onError={error => reportError('Failed to show the precipitation map', error)}
            onReset={() => setRainMap(loadMap)}
            fallbackRender={({ resetErrorBoundary }) => (
              <div role="alert" className="flex flex-col items-start gap-4">
                <p>{t.rainMap.unavailable}</p>
                <Button variant="secondary" onClick={resetErrorBoundary}>
                  {t.common.tryAgain}
                </Button>
              </div>
            )}>
            <Suspense fallback={loading}>
              <RainMap {...props} />
            </Suspense>
          </ErrorBoundary>
        )}
      </div>
    </Card>
  );
}
