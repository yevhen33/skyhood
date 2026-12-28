import { chooseAlerts, findAlerts, type AlertForecast } from './weatherAlerts';

const HOUR = 3600;
const START = 1_800_000_000;
const PAST_HOURS = 12 * 24;
const NOW = START + PAST_HOURS * HOUR + 600;

type Values = Partial<Omit<AlertForecast, 'time'>>;

/** Quiet mild weather; `ahead` replaces the hours from the current one on, `past` the ones before. */
function forecast(ahead: Values, past: Partial<Record<keyof Values, number>> = {}): AlertForecast {
  const usual = {
    temperature: 15,
    weatherCode: 1,
    precipitationProbability: 0,
    precipitation: 0,
    gusts: 5
  };
  const series = (key: keyof Values) => {
    const later = Array.from({ length: 48 }, (_, hour) => ahead[key]?.[hour] ?? usual[key]);
    // Open-Meteo gives all but the temperature with the end of the hour.
    const shift = key === 'temperature' ? 0 : 1;
    const before = Array.from({ length: PAST_HOURS + shift }, () => past[key] ?? usual[key]);
    return [...before, ...later].slice(0, PAST_HOURS + 48);
  };
  return {
    time: Array.from({ length: PAST_HOURS + 48 }, (_, hour) => START + hour * HOUR),
    temperature: series('temperature'),
    weatherCode: series('weatherCode'),
    precipitationProbability: series('precipitationProbability'),
    precipitation: series('precipitation'),
    gusts: series('gusts')
  };
}

const at = (hour: number, value: number) => [...Array.from({ length: hour }, () => null), value];
const inHours = (hours: number) => START + (PAST_HOURS + hours) * HOUR;
const kinds = (...input: Parameters<typeof forecast>) =>
  findAlerts(forecast(...input), NOW).map(alert => alert.kind);

it('says nothing about quiet weather', () => {
  expect(kinds({})).toEqual([]);
});

it('says nothing about a forecast that has ended', () => {
  expect(findAlerts(forecast({ gusts: at(0, 30) }), NOW + 72 * HOUR)).toEqual([]);
});

it('copes with missing values', () => {
  const { time } = forecast({});
  const none = time.map(() => null);
  const empty = {
    time,
    temperature: none,
    weatherCode: none,
    precipitationProbability: none,
    precipitation: none,
    gusts: none
  };
  expect(findAlerts(empty, NOW)).toEqual([]);
});

describe('storm', () => {
  it('warns when it is likely', () => {
    const storm = forecast({ weatherCode: at(5, 95), precipitationProbability: at(5, 60) });
    expect(findAlerts(storm, NOW)).toEqual([
      { kind: 'storm', startsAt: inHours(5), value: null, isFirst: false }
    ]);
  });

  it('has no hour when it is already here', () => {
    const storm = forecast({ weatherCode: at(0, 99), precipitationProbability: at(0, 90) });
    expect(findAlerts(storm, NOW)[0]?.startsAt).toBeNull();
  });

  it('waits when it is unlikely or far away', () => {
    expect(kinds({ weatherCode: at(5, 95), precipitationProbability: at(5, 40) })).toEqual([]);
    expect(kinds({ weatherCode: at(12, 95), precipitationProbability: at(12, 90) })).toEqual([]);
  });
});

describe('wind', () => {
  it('names the start and the strongest gust', () => {
    const wind = forecast({ gusts: [8, 16, 21, 17] });
    expect(findAlerts(wind, NOW)).toEqual([
      { kind: 'wind', startsAt: inHours(1), value: 21, isFirst: false }
    ]);
  });

  it('says nothing where such wind is usual', () => {
    expect(kinds({ gusts: at(3, 18) }, { gusts: 16 })).toEqual([]);
    expect(kinds({ gusts: at(3, 14) })).toEqual([]);
  });
});

describe('heat', () => {
  it('warns when it is clearly hotter than usual', () => {
    expect(kinds({ temperature: at(4, 33) }, { temperature: 27 })).toEqual(['heat']);
  });

  it('says nothing where such heat is usual, or below 32°', () => {
    expect(kinds({ temperature: at(4, 41) }, { temperature: 40 })).toEqual([]);
    expect(kinds({ temperature: at(4, 31) })).toEqual([]);
  });
});

describe('frost', () => {
  it('warns about the first one', () => {
    expect(findAlerts(forecast({ temperature: at(6, -1.2) }, { temperature: 4 }), NOW)).toEqual([
      { kind: 'frost', startsAt: inHours(6), value: -1.2, isFirst: true }
    ]);
  });

  /** Frost since `hours` ago, until three hours from now. */
  const begun = (hours: number) => {
    const weather = forecast({ temperature: [-2, -2, -2] }, { temperature: 4 });
    return {
      ...weather,
      temperature: weather.temperature.map((value, hour) =>
        hour >= PAST_HOURS - hours && hour < PAST_HOURS ? -2 : value
      )
    };
  };

  it('warns about the first one after it has begun, for some hours', () => {
    expect(findAlerts(begun(3), NOW)).toEqual([
      { kind: 'frost', startsAt: null, value: -2, isFirst: true }
    ]);
    // Told before it began, it would be sent again.
    expect(findAlerts(begun(8), NOW)).toEqual([]);
  });

  it('does not call the next night of a cold spell the first', () => {
    const weather = begun(3);
    const nextNight = weather.temperature.map((value, hour) =>
      hour >= PAST_HOURS && hour < PAST_HOURS + 8 ? 5 : hour === PAST_HOURS + 9 ? -2 : value
    );
    expect(findAlerts({ ...weather, temperature: nextNight }, NOW)).toEqual([]);
  });

  it('says nothing about an ordinary winter night', () => {
    expect(kinds({ temperature: at(6, -8) }, { temperature: -4 })).toEqual([]);
  });

  it('warns about a hard one, unless it is usual', () => {
    const [frost] = findAlerts(forecast({ temperature: at(6, -17) }, { temperature: -5 }), NOW);
    expect(frost).toMatchObject({ kind: 'frost', isFirst: false });
    expect(kinds({ temperature: Array(48).fill(-22) }, { temperature: -20 })).toEqual([]);
  });
});

describe('rain', () => {
  const rain = (hour: number, amount = 1) => ({
    weatherCode: at(hour, 61),
    precipitationProbability: at(hour, 80),
    precipitation: at(hour, amount)
  });

  it('warns before it starts', () => {
    expect(kinds(rain(2))).toEqual(['rain']);
  });

  it('says nothing when it already rains, or about a few drops', () => {
    expect(kinds(rain(0))).toEqual([]);
    expect(kinds(rain(2, 0.1))).toEqual([]);
  });

  it('leaves it to the storm, unless the person chose only rain', () => {
    const alerts = findAlerts(
      forecast({
        weatherCode: [1, 1, 63, 95],
        precipitationProbability: [0, 0, 80, 80],
        precipitation: [0, 0, 2, 5]
      }),
      NOW
    );
    expect(chooseAlerts(alerts, ['storm', 'rain']).map(({ kind }) => kind)).toEqual(['storm']);
    expect(chooseAlerts(alerts, ['rain'])).toMatchObject([{ kind: 'rain', startsAt: inHours(2) }]);
  });
});

it('puts the most dangerous first', () => {
  expect(
    kinds({
      weatherCode: at(3, 95),
      precipitationProbability: at(3, 90),
      gusts: at(3, 25),
      temperature: at(1, 36)
    })
  ).toEqual(['storm', 'wind', 'heat']);
});

it('tells about rain hours before a storm, not about the rain of the storm', () => {
  const rainAndStorm = (rain: number, storm: number) => {
    const wet = (values: [number, number]) =>
      Array.from({ length: 12 }, (_, hour) =>
        hour === rain ? values[0] : hour === storm ? values[1] : null
      );
    const weather = forecast({
      weatherCode: wet([61, 95]),
      precipitationProbability: wet([80, 80]),
      precipitation: wet([1, 1])
    });
    return chooseAlerts(findAlerts(weather, NOW), ['storm', 'rain']).map(({ kind }) => kind);
  };
  expect(rainAndStorm(2, 11)).toEqual(['storm', 'rain']);
  expect(rainAndStorm(9, 11)).toEqual(['storm']);
});
