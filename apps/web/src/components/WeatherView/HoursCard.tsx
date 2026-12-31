import { useState, type ReactElement, type ReactNode } from 'react';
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

/** One column every two hours. */
const STEP = 2;

const CHART_HEIGHT = 112;
const CHART_TOP = 36;
const CHART_BOTTOM = 104;
/** From the label to its point. */
const LABEL_HEIGHT = 34;
/** The highest wind in m/s that isn't drawn as high as the chart: a light one mustn't look strong. */
const CALM_WIND = 4;

type Metric = 'temperature' | 'precipitation' | 'wind';

interface Point {
  hour: HourlyForecast;
  temperature: number | null;
  windSpeed: number | null;
  gusts: number | null;
  /** Rain and snow until the next point. */
  amount: number | null;
  /** The higher chance of the hours up to the next point, so that no rain is lost. */
  chance: number | null;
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
        temperature: (isNow ? current.temperature : null) ?? hour.temperature,
        windSpeed: (isNow ? current.windSpeed : null) ?? hour.windSpeed,
        amount: amounts.length > 0 ? amounts.reduce((sum, amount) => sum + amount) : null,
        gusts: highest([
          isNow ? current.windGusts : null,
          ...covered.map(({ windGusts }) => windGusts)
        ]),
        chance: highest(ahead.map(({ precipitationProbability }) => precipitationProbability)),
        weatherCode: (isNow ? current.weatherCode : null) ?? mainHour(hour, ...covered).weatherCode
      };
    });
}

/** Where a value is in a chart that ends at `max`; null without a value. */
const toY = (value: number | null, max: number): number | null =>
  value === null ? null : CHART_BOTTOM - (value / max) * (CHART_BOTTOM - CHART_TOP);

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
    .map((y, index) => (y === null ? '' : `M${index + 0.5} ${CHART_BOTTOM}V${y}`))
    .join('');
}

const METRICS = ['temperature', 'precipitation', 'wind'] as const;

interface ChartLabelProps {
  y: number | null | undefined;
  children: ReactNode;
}

/** The value above its point in the chart. */
function ChartLabel({ y, children }: ChartLabelProps): ReactElement {
  return (
    <p className="relative" style={{ height: CHART_HEIGHT }}>
      <span
        className="absolute inset-x-0 font-medium"
        style={{ top: (y ?? CHART_BOTTOM) - LABEL_HEIGHT }}>
        {children}
      </span>
    </p>
  );
}

interface ColumnProps {
  point: Point;
}

interface TemperatureColumnProps extends ColumnProps {
  /** Some hour has a chance worth telling: the others keep a line for it. */
  isRainPossible: boolean;
}

function TemperatureColumn({ point, isRainPossible }: TemperatureColumnProps): ReactElement {
  const t = useT();
  const unit = useUnits().temperature;
  const { hour, temperature, weatherCode, chance } = point;
  return (
    <div className="grid justify-items-center gap-1 pt-3 pb-3">
      <p className="text-lg font-medium">
        <span aria-hidden="true">{formatTemperature(temperature)}</span>
        <span className="sr-only">{describeTemperature(temperature, unit, t)}</span>
      </p>
      <WeatherIcon code={weatherCode} isDay={hour.isDay} size={24} />
      {isRainPossible && (
        <p className="min-h-4.5 text-xs text-accent">
          {chance !== null && chance >= SHOWN_PROBABILITY && (
            <>
              <span aria-hidden="true">{formatPercent(chance)}</span>
              <span className="sr-only">{t.daily.precipitationChance(formatPercent(chance))}</span>
            </>
          )}
        </p>
      )}
    </div>
  );
}

interface ChartColumnProps extends ColumnProps {
  y: number | null | undefined;
}

interface RainColumnProps extends ChartColumnProps {
  hasAmounts: boolean;
}

function RainColumn({ point, y, hasAmounts }: RainColumnProps): ReactElement {
  const t = useT();
  const units = useUnits();
  const { hour, chance, amount, weatherCode } = point;
  return (
    <>
      <ChartLabel y={y}>
        <span aria-hidden="true">{formatPercent(chance)}</span>
        <span className="sr-only">{t.daily.precipitationChance(formatPercent(chance))}</span>
      </ChartLabel>
      <div className="grid justify-items-center gap-1 pb-3">
        <WeatherIcon code={weatherCode} isDay={hour.isDay} size={24} />
        {hasAmounts && (
          <p className="min-h-4.5 text-xs whitespace-nowrap text-text-muted">
            {(amount ?? 0) > 0 && formatPrecipitation(amount, units, t)}
          </p>
        )}
      </div>
    </>
  );
}

interface WindColumnProps extends ChartColumnProps {
  isNow: boolean;
}

function WindColumn({ point: { windSpeed, gusts }, y, isNow }: WindColumnProps): ReactElement {
  const t = useT();
  const units = useUnits();
  return (
    <>
      <ChartLabel y={y}>
        <span aria-hidden="true">
          {formatNumber(windSpeed, 0, t)}
          {/* Once is enough: twelve times would be noise. */}
          {isNow && (
            <span className="text-xs font-normal text-text-muted">
              {' '}
              {t.units.windSpeedLabels[units.windSpeed]}
            </span>
          )}
        </span>
        <span className="sr-only">{formatWindSpeed(windSpeed, units, t)}</span>
      </ChartLabel>
      <p className="pb-3 text-xs whitespace-nowrap text-text-muted">
        {gusts !== null && (
          <>
            {/* Only the first one in words: the columns are narrow. */}
            <span aria-hidden="true">
              {isNow ? t.current.gusts(formatNumber(gusts, 0, t)) : formatNumber(gusts, 0, t)}
            </span>
            <span className="sr-only">{t.current.gusts(formatWindSpeed(gusts, units, t))}</span>
          </>
        )}
      </p>
    </>
  );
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
  const isWind = metric === 'wind';
  const windMax = Math.max(
    fromMetresPerSecond(CALM_WIND, units.windSpeed),
    ...known(points.map(({ windSpeed }) => windSpeed))
  );
  const heights = points.map(({ windSpeed, chance }) =>
    isWind ? toY(windSpeed, windMax) : toY(chance, 100)
  );
  const isRainPossible = points.some(({ chance }) => (chance ?? 0) >= SHOWN_PROBABILITY);
  const hasAmounts = points.some(({ amount }) => (amount ?? 0) > 0);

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
          {/* Degrees speak for themselves. */}
          {metric !== 'temperature' && (
            <svg
              viewBox={`0 0 ${points.length} ${CHART_HEIGHT}`}
              height={CHART_HEIGHT}
              preserveAspectRatio="none"
              aria-hidden="true"
              focusable="false"
              className="absolute inset-x-0 top-0 w-full fill-none stroke-accent stroke-2">
              <path
                d={isWind ? linePath(heights) : barsPath(heights)}
                vectorEffect="non-scaling-stroke"
                strokeLinecap={isWind ? 'round' : 'butt'}
                strokeWidth={isWind ? undefined : 24}
              />
            </svg>
          )}
          <ol className="grid auto-cols-fr grid-flow-col text-center">
            {points.map((point, index) => (
              <li key={point.hour.time} className="relative">
                {metric === 'temperature' && (
                  <TemperatureColumn point={point} isRainPossible={isRainPossible} />
                )}
                {metric === 'precipitation' && (
                  <RainColumn point={point} y={heights[index]} hasAmounts={hasAmounts} />
                )}
                {isWind && <WindColumn point={point} y={heights[index]} isNow={index === 0} />}
                <p
                  className={classNames(
                    'border-t border-border pt-3 text-xs',
                    index === 0 ? 'font-medium' : 'text-text-muted'
                  )}>
                  {index === 0 ? t.hourly.now : formatTime(point.hour.time)}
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
