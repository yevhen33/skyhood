import type { ReactElement } from 'react';
import { Card, classNames } from '@skyhood/ui';
import { useSpaceWeather } from '../../hooks/useSpaceWeather';
import { formatDayLabel } from '../../lib/format';
import { currentKp, dailyMaxKp, kpLevel, type KpLevel } from '../../lib/geomagnetic';
import type { KpPeriod } from '../../lib/spaceWeatherSchema';
import { useT, type Messages } from '../../i18n';
import { IndexBar, SeverityText } from './Severity';

const MAX_KP = 9;

function levelLabel(level: KpLevel, t: Messages): string {
  const text = t.geomagnetic;
  return level.type === 'storm' ? text.storm(level.scale) : text[level.type];
}

function levelAbout(level: KpLevel, t: Messages): string {
  const about = t.geomagnetic.about;
  return level.type === 'storm' ? about.storm[level.scale] : about[level.type];
}

interface GeomagneticDataProps {
  periods: KpPeriod[];
  now: Date;
  timeZone: string;
  today: string;
}

function GeomagneticData({ periods, now, timeZone, today }: GeomagneticDataProps): ReactElement {
  const t = useT();
  const current = currentKp(periods, now);
  const level = current && kpLevel(current.kp);
  const days = dailyMaxKp(periods, timeZone, today);

  return (
    <>
      <p className="mt-2 flex items-baseline gap-3">
        <span className="text-2xl">
          <span className="sr-only">Kp </span>
          {current ? Math.round(current.kp) : '—'}
        </span>
        {level && (
          <SeverityText severity={level.severity} className="text-sm font-medium">
            {levelLabel(level, t)}
          </SeverityText>
        )}
      </p>
      {current && level && (
        <>
          <IndexBar value={(current.kp / MAX_KP) * 100} severity={level.severity} />
          <p className="mt-3 text-sm text-text-secondary">{levelAbout(level, t)}</p>
        </>
      )}
      {days.length > 0 && (
        <div className="mt-4 border-t border-border pt-4">
          <h3 className="font-sans text-sm text-text-secondary">{t.geomagnetic.forecast}</h3>
          <dl className="mt-2 grid grid-cols-3 gap-2">
            {days.map(({ date, maxKp }) => {
              const dayLevel = kpLevel(maxKp);
              return (
                <div key={date} className="flex flex-col-reverse justify-end">
                  <dt className="text-xs text-text-muted">{formatDayLabel(date, today, t)}</dt>
                  <dd className="font-medium">
                    Kp {Math.round(maxKp)}
                    {dayLevel.type === 'storm' && (
                      <SeverityText severity={dayLevel.severity}> G{dayLevel.scale}</SeverityText>
                    )}
                  </dd>
                </div>
              );
            })}
          </dl>
        </div>
      )}
    </>
  );
}

interface GeomagneticCardProps {
  now: Date;
  /** IANA time zone of the place: its days are the ones shown. */
  timeZone: string;
  /** Local date of the place, YYYY-MM-DD. */
  today: string;
}

/** Planetary Kp index now and the next days. Fails quietly: it's secondary data. */
export function GeomagneticCard({ now, timeZone, today }: GeomagneticCardProps): ReactElement {
  const t = useT();
  const text = t.geomagnetic;
  const { data, isPending } = useSpaceWeather();

  return (
    <Card title={text.title} note={text.note}>
      {data ? (
        <GeomagneticData periods={data.kp} now={now} timeZone={timeZone} today={today} />
      ) : (
        // While it loads, as tall as the data, so the cards below don't move.
        <p className={classNames('mt-2 text-sm text-text-muted', isPending && 'min-h-44')}>
          {isPending ? text.loading : text.unavailable}
        </p>
      )}
    </Card>
  );
}
