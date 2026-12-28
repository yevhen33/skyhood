import { useId, useState, type ReactElement } from 'react';
import { Button, Card, classNames, Dialog, FOCUS_RING } from '@skyhood/ui';
import type { DailyForecast, HourlyForecast } from '../../api/types';
import { DESKTOP_QUERY, useMediaQuery } from '../../hooks/useMediaQuery';
import { describeDay, summarizeDays } from '../../lib/daySummary';
import {
  describeTemperature,
  formatDayLabel,
  formatLongDate,
  formatPercent,
  formatTemperature
} from '../../lib/format';
import { hoursForDate } from '../../lib/hourly';
import { SHOWN_PROBABILITY } from '../../lib/precipitation';
import { describeWeatherCode } from '../../lib/weatherCode';
import { useUnits } from '../../store/unitsStore';
import { useT } from '../../i18n';
import { Icon } from '../Icon/Icon';
import { WeatherIcon } from '../WeatherIcon/WeatherIcon';
import { DayDetails } from './DayDetails';

const SHORT_LIST = 7;

interface Scale {
  min: number;
  max: number;
}

function temperatureScale(days: DailyForecast[]): Scale {
  const known = (value: number | null) => (value === null ? [] : [value]);
  return {
    min: Math.min(...days.flatMap(day => known(day.tempMin))),
    max: Math.max(...days.flatMap(day => known(day.tempMax)))
  };
}

/** Where the day lies between the coldest and the warmest temperature of the list. */
function RangeBar({ day, scale }: { day: DailyForecast; scale: Scale }): ReactElement {
  const range = scale.max - scale.min || 1;
  const hasRange = day.tempMin !== null && day.tempMax !== null;
  const left = (((day.tempMin ?? 0) - scale.min) / range) * 100;
  const width = (((day.tempMax ?? 0) - (day.tempMin ?? 0)) / range) * 100;
  return (
    <span aria-hidden="true" className="relative h-1.5 overflow-hidden rounded-full bg-track">
      {hasRange && (
        <span
          className="absolute inset-y-0 min-w-1.5 rounded-full bg-accent"
          style={{ left: `${Math.min(left, 97)}%`, width: `${width}%` }}
        />
      )}
    </span>
  );
}

interface DayRowProps {
  day: DailyForecast;
  today: string;
  scale: Scale;
  isOpen: boolean;
  /** The id of the details below the row; without it they open in a dialog. */
  detailsId?: string;
  onToggle: () => void;
}

function DayRow({ day, today, scale, isOpen, detailsId, onToggle }: DayRowProps): ReactElement {
  const t = useT();
  const unit = useUnits().temperature;
  const { label } = describeWeatherCode(day.weatherCode, t);
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-expanded={detailsId ? isOpen : undefined}
      aria-controls={detailsId && isOpen ? detailsId : undefined}
      aria-haspopup={detailsId ? undefined : 'dialog'}
      className={classNames(
        'grid min-h-14 w-full cursor-pointer grid-cols-[4.25rem_1.375rem_2.125rem_1.75rem_minmax(0,1fr)_2rem] items-center gap-x-1.5 border-0 bg-transparent text-left transition-colors hover:text-accent md:grid-cols-[5.5rem_1.375rem_minmax(7.5rem,1fr)_2.5rem_2rem_minmax(4rem,14.25rem)_2.5rem_1.25rem] md:gap-x-4',
        FOCUS_RING
      )}>
      <span className={day.date === today ? 'font-medium' : undefined}>
        {formatDayLabel(day.date, today, t)}
      </span>
      <WeatherIcon code={day.weatherCode} decorative />
      <span className="text-sm text-text-secondary max-md:sr-only">{label}</span>
      <span className="text-right text-sm text-accent">
        {(day.precipitationProbability ?? 0) >= SHOWN_PROBABILITY && (
          <>
            <span aria-hidden="true">{formatPercent(day.precipitationProbability)}</span>
            <span className="sr-only">
              {t.daily.precipitationChance(formatPercent(day.precipitationProbability))}
            </span>
          </>
        )}
      </span>
      <span className="text-right text-text-muted">
        <span aria-hidden="true">{formatTemperature(day.tempMin)}</span>
        <span className="sr-only">
          {t.daily.high(describeTemperature(day.tempMax, unit, t))}{' '}
          {t.daily.low(describeTemperature(day.tempMin, unit, t))}
        </span>
      </span>
      <RangeBar day={day} scale={scale} />
      <span aria-hidden="true" className="text-right font-medium">
        {formatTemperature(day.tempMax)}
      </span>
      <Icon
        name={isOpen ? 'chevron-down' : 'chevron'}
        size={20}
        className="justify-self-end text-text-secondary max-md:hidden"
      />
    </button>
  );
}

interface DaysCardProps {
  days: DailyForecast[];
  hourly: HourlyForecast[];
  /** Not given for the current location. */
  cityName?: string;
  /** The place's current local date ("2026-12-17"). */
  today: string;
  className?: string;
}

export function DaysCard({
  days,
  hourly,
  cityName,
  today,
  className
}: DaysCardProps): ReactElement {
  const t = useT();
  const unit = useUnits().temperature;
  const isDesktop = useMediaQuery(DESKTOP_QUERY);
  const baseId = useId();
  const [showAll, setShowAll] = useState(false);
  const [openDate, setOpenDate] = useState<string | null>(null);

  const shownDays = showAll ? days : days.slice(0, SHORT_LIST);
  const scale = temperatureScale(shownDays);
  const openDay = shownDays.find(day => day.date === openDate);
  const openHours = openDay ? hoursForDate(hourly, openDay.date) : [];
  const close = () => setOpenDate(null);
  const summary = summarizeDays({ days, hourly, today, cityName }, t);

  return (
    <Card title={t.daily.title(shownDays.length)} className={className}>
      {summary && <p className="mt-2 text-sm text-text-secondary">{summary}</p>}
      <ol className="mt-2 divide-y divide-border">
        {shownDays.map(day => {
          const isOpen = day === openDay;
          const detailsId = `${baseId}-${day.date}`;
          return (
            <li key={day.date} data-testid="daily-item">
              <DayRow
                day={day}
                today={today}
                scale={scale}
                isOpen={isOpen && isDesktop}
                detailsId={isDesktop ? detailsId : undefined}
                onToggle={() => setOpenDate(isOpen ? null : day.date)}
              />
              {isOpen && isDesktop && (
                <div id={detailsId} className="mb-3 rounded-md bg-sunken px-5 pt-5 pb-2">
                  <p className="mb-4">{describeDay(day, openHours, t)}</p>
                  <DayDetails day={day} hours={openHours} />
                </div>
              )}
            </li>
          );
        })}
      </ol>
      {days.length > SHORT_LIST && (
        <Button
          variant="secondary"
          className="mt-2 w-full border-border"
          onClick={() => setShowAll(!showAll)}>
          {t.daily.showDays(showAll ? SHORT_LIST : days.length)}
        </Button>
      )}

      {!isDesktop && (
        <Dialog
          open={openDay !== undefined}
          onClose={close}
          title={openDay ? formatLongDate(openDay.date, t) : ''}
          closeLabel={t.common.done}>
          {openDay && (
            <>
              <div className="flex items-center gap-4">
                <WeatherIcon code={openDay.weatherCode} size={40} decorative />
                <p className="text-2xl">
                  <span aria-hidden="true">{formatTemperature(openDay.tempMax)}</span>
                  <span className="sr-only">{describeTemperature(openDay.tempMax, unit, t)}</span>
                </p>
                <div>
                  <p className="font-medium">
                    {t.daily.nightLow(
                      describeWeatherCode(openDay.weatherCode, t).label,
                      formatTemperature(openDay.tempMin)
                    )}
                  </p>
                  <p className="text-sm text-text-secondary">
                    {describeDay(openDay, openHours, t)}
                  </p>
                </div>
              </div>
              <DayDetails day={openDay} hours={openHours} />
            </>
          )}
        </Dialog>
      )}
    </Card>
  );
}
