import { ru } from './messages/ru';
import {
  describeTemperature,
  formatDayLabel,
  formatNumber,
  formatLongDate,
  formatTimeAgo,
  windDirectionLabel
} from '../lib/format';
import { formatPressure, formatVisibility, formatWindSpeed } from '../lib/units';
import { aqiLevel, formatDuration, pollenLevel, uvLevel } from '../lib/indices';
import { describeWeatherCode } from '../lib/weatherCode';
import { toUserMessage } from '../lib/errorMessages';
import { HttpError } from '../api/http';
import { METRIC_UNITS } from '../api/openMeteo';

describe('Russian formatting', () => {
  it('labels days and dates in Russian', () => {
    expect(formatDayLabel('2026-12-15', '2026-12-15', ru)).toBe('Сегодня');
    // 2026-12-17 is a Thursday; the label is capitalised.
    expect(formatDayLabel('2026-12-17', '2026-12-15', ru)).toBe('Чт, 17');
    expect(formatLongDate('2026-12-23', ru)).toBe('Среда, 23 декабря');
  });

  it('uses a decimal comma and Russian units', () => {
    expect(formatNumber(2.47, 1, ru)).toBe('2,5');
    expect(formatWindSpeed(4.25, METRIC_UNITS, ru)).toBe('4,3 м/с');
    expect(formatVisibility(12400, METRIC_UNITS, ru)).toBe('12,4 км');
    expect(formatPressure(1018.6, METRIC_UNITS, ru)).toBe('1019 гПа');
    expect(formatDuration(8 * 3600 + 180, ru)).toBe('8 ч 3 мин');
  });

  it('never groups thousands, in any language', () => {
    expect(formatNumber(12345.6, 0, ru)).toBe('12346');
    expect(formatNumber(12345.6, 0)).toBe('12346');
  });

  it('declines degrees in the spoken temperature', () => {
    expect(describeTemperature(1, 'celsius', ru)).toBe('1 градус по Цельсию');
    expect(describeTemperature(-3, 'celsius', ru)).toBe('минус 3 градуса по Цельсию');
    expect(describeTemperature(25, 'fahrenheit', ru)).toBe('25 градусов по Фаренгейту');
    expect(describeTemperature(null, 'celsius', ru)).toBe('нет данных');
  });

  it('translates relative times, compass points and levels', () => {
    const now = Date.parse('2026-12-16T12:00:00Z');
    expect(formatTimeAgo(now, now, ru)).toBe('только что');
    expect(formatTimeAgo(now - 5 * 60_000, now, ru)).toBe('5 мин назад');
    expect(windDirectionLabel(45, ru)).toBe('СВ');
    expect(windDirectionLabel(289, ru)).toBe('ЗСЗ');
    expect(uvLevel(6, ru)).toEqual({ label: 'Высокий', severity: 'poor' });
    expect(aqiLevel(19, 'european', ru).label).toBe('Хорошее');
    expect(pollenLevel('grass', 60, ru).label).toBe('Высокий');
  });

  it('translates weather codes and errors', () => {
    expect(describeWeatherCode(63, ru)).toEqual({ label: 'Дождь', icon: 'rain' });
    expect(describeWeatherCode(1234, ru).label).toBe('Нет данных');
    expect(toUserMessage(new HttpError(503, 'x'), ru)).toMatch(/временно недоступен/);
  });

  it('joins the parts of a day and names the weekday in the right case', () => {
    expect(ru.daily.wet('Дождь', 'утром')).toBe('Дождь утром');
    expect(ru.daily.wet('Дождь', 'утром', 'днём')).toBe('Дождь утром и днём');
    expect(ru.daily.wet('Дождь', 'ночью', 'утром', 'днём')).toBe('Дождь ночью, утром и днём');
    expect(ru.outlook.dryUntil(3)).toBe('Осадков не ждём до среды');
    expect(ru.daily.title(1)).toBe('1 день');
    expect(ru.daily.title(14)).toBe('14 дней');
  });
});
