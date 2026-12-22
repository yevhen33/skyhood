import type { ReactElement } from 'react';
import { Card, classNames, FOCUS_RING } from '@skyhood/ui';
import type { CurrentWeather, HourlyForecast } from '../../api/types';
import {
  describeTemperature,
  formatPercent,
  formatTemperature,
  formatTime
} from '../../lib/format';
import { UPCOMING_HOURS } from '../../lib/hourly';
import { hasRainMissed, mainHour, SHOWN_PROBABILITY } from '../../lib/precipitation';
import { useUnits } from '../../store/unitsStore';
import { useT } from '../../i18n';
import { WeatherIcon } from '../WeatherIcon/WeatherIcon';

/** One point every two hours. */
const STEP = 2;

const CHART_HEIGHT = 112;
const LINE_TOP = 36;
const LINE_BOTTOM = 92;
/** A smaller range isn't stretched to the full height: one degree would look like a jump. */
const MIN_RANGE = 4;

interface Point {
  hour: HourlyForecast;
  /** Null without a temperature: the line has a gap there. */
  y: number | null;
  /** The higher chance of the hours up to the next point, so that no rain is lost. */
  chance: number;
  weatherCode: number | null;
}

function toPoints(hourly: HourlyForecast[], current: CurrentWeather, localNow: string): Point[] {
  const isFirstHourDry = hasRainMissed(current.weatherCode, hourly, localNow);
  const hours = hourly
    .filter((_, index) => index % STEP === 0)
    .map((hour, index) =>
      index === 0 && current.temperature !== null
        ? { ...hour, temperature: current.temperature }
        : hour
    );
  const values = hours.flatMap(hour => (hour.temperature === null ? [] : [hour.temperature]));
  const max = Math.max(...values);
  const range = Math.max(max - Math.min(...values), MIN_RANGE);
  // A flat line sits in the lower half, like a rise from the minimum would.
  const offset = range === MIN_RANGE ? (MIN_RANGE - (max - Math.min(...values))) / 2 : 0;
  return hours.map((hour, index) => {
    const covered = hourly.slice(index * STEP, (index + 1) * STEP);
    const ahead = index === 0 && isFirstHourDry ? covered.slice(1) : covered;
    return {
      hour,
      y:
        hour.temperature === null
          ? null
          : LINE_TOP + ((max - hour.temperature + offset) / range) * (LINE_BOTTOM - LINE_TOP),
      chance: Math.max(
        0,
        ...ahead.map(({ precipitationProbability }) => precipitationProbability ?? 0)
      ),
      weatherCode:
        (index === 0 ? current.weatherCode : null) ?? mainHour(hour, ...covered).weatherCode
    };
  });
}

/** A smooth line through the points; x is a column, with the point in its middle. */
function linePath(points: Point[]): string {
  return points
    .map(({ y }, index) => {
      if (y === null) return '';
      const previous = points[index - 1]?.y ?? null;
      const x = index + 0.5;
      return previous === null ? `M${x} ${y}` : `C${index} ${previous} ${index} ${y} ${x} ${y}`;
    })
    .join('');
}

interface HoursCardProps {
  /** Starts with the current hour. */
  hours: HourlyForecast[];
  /** The measured weather, so that "Now" is the same as above. */
  current: CurrentWeather;
  /** Local date and time of the place. */
  localNow: string;
  note: string;
  /** When to go outside. Null while it's unknown: its line stays empty, so nothing moves. */
  advice: string | null;
  className?: string;
}

export function HoursCard({
  hours,
  current,
  localNow,
  note,
  advice,
  className
}: HoursCardProps): ReactElement | null {
  const t = useT();
  const unit = useUnits().temperature;
  const title = t.hourly.title(UPCOMING_HOURS);
  const points = toPoints(hours, current, localNow);
  if (points.length === 0) return null;
  const isRainPossible = points.some(({ chance }) => chance >= SHOWN_PROBABILITY);

  return (
    <Card title={title} note={note} className={className}>
      <div
        className={classNames('-mx-5 mt-2 overflow-x-auto px-5 md:-mx-6 md:px-6', FOCUS_RING)}
        // A scrollable region must be focusable so keyboard users can scroll it (WCAG 2.1.1).
        // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex
        tabIndex={0}
        role="region"
        aria-label={t.hourly.scrollHint(title)}>
        <div className="relative min-w-174">
          <svg
            viewBox={`0 0 ${points.length} ${CHART_HEIGHT}`}
            height={CHART_HEIGHT}
            preserveAspectRatio="none"
            aria-hidden="true"
            focusable="false"
            className="absolute inset-x-0 top-0 w-full fill-none stroke-accent stroke-2">
            <path d={linePath(points)} vectorEffect="non-scaling-stroke" strokeLinecap="round" />
          </svg>
          <ol className="grid auto-cols-fr grid-flow-col text-center">
            {points.map(({ hour, y, chance, weatherCode }, index) => (
              <li key={hour.time} className="relative">
                <p className="relative" style={{ height: CHART_HEIGHT }}>
                  <span
                    className="absolute inset-x-0 font-medium"
                    style={{ top: (y ?? LINE_BOTTOM) - 34 }}>
                    <span aria-hidden="true">{formatTemperature(hour.temperature)}</span>
                    <span className="sr-only">
                      {describeTemperature(hour.temperature, unit, t)}
                    </span>
                  </span>
                  {index === 0 && y !== null && (
                    <span
                      className="absolute left-1/2 size-4 -translate-1/2 rounded-full border-2 border-card bg-accent"
                      style={{ top: y }}
                    />
                  )}
                </p>
                <div className="grid justify-items-center gap-1 pb-3">
                  <WeatherIcon code={weatherCode} isDay={hour.isDay} size={24} />
                  {isRainPossible && (
                    <p className="min-h-4.5 text-xs text-accent">
                      {chance >= SHOWN_PROBABILITY && (
                        <>
                          <span aria-hidden="true">{formatPercent(chance)}</span>
                          <span className="sr-only">
                            {t.daily.precipitationChance(formatPercent(chance))}
                          </span>
                        </>
                      )}
                    </p>
                  )}
                </div>
                <p
                  className={classNames(
                    'border-t border-border pt-3 text-xs',
                    index === 0 ? 'font-medium' : 'text-text-muted'
                  )}>
                  {index === 0 ? t.hourly.now : formatTime(hour.time)}
                </p>
              </li>
            ))}
          </ol>
        </div>
      </div>
      <p className="mt-4 min-h-5 text-sm">{advice}</p>
    </Card>
  );
}
