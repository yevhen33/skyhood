import { useState, type ReactElement } from 'react';
import { Card, classNames, FOCUS_RING, SegmentedControl } from '@skyhood/ui';
import type { CurrentWeather, HourlyForecast } from '../../api/types';
import {
  describeTemperature,
  formatNumber,
  formatPercent,
  formatTemperature,
  formatTime
} from '../../lib/format';
import { UPCOMING_HOURS } from '../../lib/hourly';
import { hasRainMissed, mainHour, SHOWN_PROBABILITY } from '../../lib/precipitation';
import { formatPrecipitation, formatWindSpeed, fromMetresPerSecond } from '../../lib/units';
import { useUnits } from '../../store/unitsStore';
import { useT } from '../../i18n';
import { WeatherIcon } from '../WeatherIcon/WeatherIcon';

/** One point every two hours. */
const STEP = 2;

const CHART_HEIGHT = 112;
const LINE_TOP = 36;
const LINE_BOTTOM = 92;
/** Label above its point. */
const LABEL_HEIGHT = 34;
/** Drops of rain are still a bar. */
const MIN_BAR = 3;

type Metric = 'temperature' | 'precipitation' | 'wind';

interface Point {
  hour: HourlyForecast;
  values: Record<Metric, number | null>;
  gusts: number | null;
  /** The higher chance of the hours up to the next point, so that no rain is lost. */
  chance: number;
  weatherCode: number | null;
}

const known = (values: (number | null)[]): number[] => values.filter(value => value !== null);
const highest = (values: (number | null)[]): number | null =>
  known(values).reduce<number | null>((max, value) => Math.max(max ?? value, value), null);

function toPoints(hourly: HourlyForecast[], current: CurrentWeather, localNow: string): Point[] {
  const isFirstHourDry = hasRainMissed(current.weatherCode, hourly, localNow);
  return hourly
    .filter((_, index) => index % STEP === 0)
    .map((hour, index) => {
      const isNow = index === 0;
      const covered = hourly.slice(index * STEP, (index + 1) * STEP);
      const ahead = isNow && isFirstHourDry ? covered.slice(1) : covered;
      const amounts = known(ahead.map(({ precipitation }) => precipitation));
      return {
        hour,
        values: {
          temperature: (isNow ? current.temperature : null) ?? hour.temperature,
          precipitation: amounts.length > 0 ? amounts.reduce((sum, amount) => sum + amount) : null,
          wind: (isNow ? current.windSpeed : null) ?? hour.windSpeed
        },
        gusts: highest([
          isNow ? current.windGusts : null,
          ...covered.map(({ windGusts }) => windGusts)
        ]),
        chance: highest(ahead.map(({ precipitationProbability }) => precipitationProbability)) ?? 0,
        weatherCode: (isNow ? current.weatherCode : null) ?? mainHour(hour, ...covered).weatherCode
      };
    });
}

/**
 * The height of every value in the chart, null where there is none. `minRange` isn't stretched to the
 * full height: one degree would look like a jump, and drizzle like a downpour.
 */
function toHeights(values: (number | null)[], minRange: number, isFromZero: boolean) {
  const max = Math.max(...known(values));
  const min = isFromZero ? 0 : Math.min(...known(values));
  const range = Math.max(max - min, minRange);
  // A flat line sits in the lower half, like a rise from the minimum would.
  const bottom = isFromZero ? 0 : min - (range - (max - min)) / 2;
  return values.map(value =>
    value === null ? null : LINE_BOTTOM - ((value - bottom) / range) * (LINE_BOTTOM - LINE_TOP)
  );
}

/** A smooth line through the points; x is a column, with the point in its middle. */
function linePath(heights: (number | null)[]): string {
  return heights
    .map((y, index) => {
      if (y === null) return '';
      const previous = heights[index - 1] ?? null;
      const x = index + 0.5;
      return previous === null ? `M${x} ${y}` : `C${index} ${previous} ${index} ${y} ${x} ${y}`;
    })
    .join('');
}

function barsPath(heights: (number | null)[]): string {
  return heights
    .map((y, index) =>
      y === null || y === LINE_BOTTOM
        ? ''
        : `M${index + 0.5} ${LINE_BOTTOM}V${Math.min(y, LINE_BOTTOM - MIN_BAR)}`
    )
    .join('');
}

const METRICS = ['temperature', 'precipitation', 'wind'] as const;

interface Chart {
  minRange: number;
  /** Next to the first value. A degree sign needs none. */
  unit?: string;
  show: (value: number | null) => string;
  describe: (value: number | null) => string;
}

interface HoursCardProps {
  /** Starts with the current hour. */
  hours: HourlyForecast[];
  /** The weather now, so that "Now" is the same as above. */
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
  const units = useUnits();
  const [metric, setMetric] = useState<Metric>('temperature');
  const title = t.hourly.title(UPCOMING_HOURS);
  const points = toPoints(hours, current, localNow);
  if (points.length === 0) return null;
  const isInches = units.precipitation === 'inch';
  const charts: Record<Metric, Chart> = {
    temperature: {
      minRange: 4,
      show: formatTemperature,
      describe: value => describeTemperature(value, units.temperature, t)
    },
    precipitation: {
      minRange: isInches ? 0.1 : 2,
      unit: t.units.precipitationLabels[units.precipitation],
      show: value => formatNumber(value, isInches ? 2 : 1, t),
      describe: value => formatPrecipitation(value, units, t)
    },
    wind: {
      minRange: fromMetresPerSecond(4, units.windSpeed),
      unit: t.units.windSpeedLabels[units.windSpeed],
      show: value => formatNumber(value, 0, t),
      describe: value => formatWindSpeed(value, units, t)
    }
  };
  const chart = charts[metric];
  const isBars = metric === 'precipitation';
  const heights = toHeights(
    points.map(({ values }) => values[metric]),
    chart.minRange,
    metric !== 'temperature'
  );
  const isRainPossible = points.some(({ chance }) => chance >= SHOWN_PROBABILITY);

  return (
    <Card title={title} note={note} className={className}>
      <div className="mt-4 md:max-w-100">
        <SegmentedControl
          legend={t.hourly.show}
          isLegendHidden
          options={METRICS.map(value => ({ value, label: t.hourly.metrics[value] }))}
          value={metric}
          onChange={setMetric}
        />
      </div>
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
            <path
              d={isBars ? barsPath(heights) : linePath(heights)}
              vectorEffect="non-scaling-stroke"
              strokeLinecap={isBars ? 'butt' : 'round'}
              strokeWidth={isBars ? 16 : undefined}
            />
          </svg>
          <ol className="grid auto-cols-fr grid-flow-col text-center">
            {points.map(({ hour, values, gusts, chance, weatherCode }, index) => {
              const y = heights[index] ?? null;
              return (
                <li key={hour.time} className="relative">
                  <p className="relative" style={{ height: CHART_HEIGHT }}>
                    <span
                      className="absolute inset-x-0 font-medium"
                      style={{ top: (y ?? LINE_BOTTOM) - LABEL_HEIGHT }}>
                      <span aria-hidden="true">
                        {chart.show(values[metric])}
                        {/* Once is enough: twelve times would be noise. */}
                        {index === 0 && chart.unit && (
                          <span className="text-xs font-normal text-text-muted"> {chart.unit}</span>
                        )}
                      </span>
                      <span className="sr-only">{chart.describe(values[metric])}</span>
                    </span>
                    {index === 0 && y !== null && !isBars && (
                      <span
                        className="absolute left-1/2 size-4 -translate-1/2 rounded-full border-2 border-card bg-accent"
                        style={{ top: y }}
                      />
                    )}
                  </p>
                  <div className="grid justify-items-center gap-1 pb-3">
                    {metric === 'wind' ? (
                      <p className="flex h-6 items-center text-xs whitespace-nowrap text-text-muted">
                        {gusts !== null && (
                          <>
                            {/* Only the first one in words: the columns are narrow. */}
                            <span aria-hidden="true">
                              {index === 0
                                ? t.current.gusts(formatNumber(gusts, 0, t))
                                : formatNumber(gusts, 0, t)}
                            </span>
                            <span className="sr-only">
                              {t.current.gusts(formatWindSpeed(gusts, units, t))}
                            </span>
                          </>
                        )}
                      </p>
                    ) : (
                      <WeatherIcon code={weatherCode} isDay={hour.isDay} size={24} />
                    )}
                    {isRainPossible && (
                      <p className="min-h-4.5 text-xs text-accent">
                        {metric !== 'wind' && chance >= SHOWN_PROBABILITY && (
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
              );
            })}
          </ol>
        </div>
      </div>
      <p className="mt-4 min-h-5 text-sm">{advice}</p>
    </Card>
  );
}
