import { useEffect, type ReactElement } from 'react';
import { Card, CARD, classNames } from '@skyhood/ui';
import { lazyModules, prefetch } from '../../app/routeModules';
import { UPCOMING_HOURS } from '../../lib/hourly';
import { useT } from '../../i18n';

const times = (count: number) => Array.from({ length: count }, (_, index) => index);

function Bone({ className }: { className: string }): ReactElement {
  return <span className={classNames('block rounded-full bg-track', className)} />;
}

/** As tall as the list of days. */
function DaysSkeleton({ className }: { className?: string }): ReactElement {
  const t = useT();
  return (
    <Card title={t.daily.title(7)} className={className} aria-busy="true">
      <div aria-hidden="true" className="mt-2">
        {times(7).map(index => (
          <div key={index} className="flex h-14 items-center justify-between gap-6">
            <Bone className="h-4 w-18" />
            <Bone className="h-2 max-w-100 flex-1" />
            <Bone className="h-4 w-10" />
          </div>
        ))}
      </div>
      <div className="mt-2 h-11.5" />
    </Card>
  );
}

/** The shape of the weather screen while the forecast loads. */
export function WeatherSkeleton({ label }: { label: string }): ReactElement {
  const t = useT();

  // The screen it stands in for loads together with the data, not after it.
  useEffect(() => prefetch('weather screen', lazyModules.loadedWeather), []);

  return (
    <div className="grid grid-cols-1 gap-4 md:gap-6 lg:grid-cols-[minmax(0,1fr)_20rem] xl:grid-cols-[minmax(0,1fr)_25rem]">
      <p role="status" className="sr-only">
        {label}
      </p>
      <div
        aria-hidden="true"
        className={classNames(CARD, 'flex min-h-74 flex-col gap-4 p-5 md:min-h-70.5 md:p-6')}>
        <Bone className="h-8 w-40 rounded-sm" />
        <Bone className="h-4 w-40" />
        <Bone className="mt-auto h-15 w-30 rounded-sm" />
        <Bone className="h-4 w-40" />
      </div>
      <div aria-hidden="true" className="grid grid-cols-2 gap-3 max-lg:hidden">
        {times(6).map(index => (
          <div key={index} className={classNames(CARD, 'grid content-start gap-2 p-3')}>
            <Bone className="h-4 w-18" />
            <Bone className="h-4 w-10" />
          </div>
        ))}
      </div>
      <Card title={t.hourly.title(UPCOMING_HOURS)} className="lg:col-span-2" aria-busy="true">
        <div aria-hidden="true" className="mt-4 flex h-67.5 justify-between overflow-hidden">
          {times(12).map(index => (
            <div
              key={index}
              className={classNames(
                'flex w-10 flex-col items-center gap-4',
                index > 4 && 'max-md:hidden'
              )}>
              <Bone className="h-4 w-7" />
              <Bone className="h-15 w-full rounded-sm" />
              <Bone className="h-3.5 w-full" />
            </div>
          ))}
        </div>
      </Card>
      <DaysSkeleton className="lg:col-span-2" />
    </div>
  );
}
