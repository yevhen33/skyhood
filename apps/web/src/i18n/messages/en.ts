import { STATIC_PAGES } from '../../config/pageHead';
import { plural } from '../languages';
import { page } from './page';
import type { TemperatureUnit } from '../../store/unitsStore';

const LOCALE = 'en-US';

const TEMPERATURE_UNIT_NAMES: Record<TemperatureUnit, string> = {
  celsius: 'Celsius',
  fahrenheit: 'Fahrenheit'
};

const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

/** "a", "a and b", "a, b and c" */
const joinAnd = (items: string[]) =>
  [items.slice(0, -1).join(', '), ...items.slice(-1)].filter(Boolean).join(' and ');

export const en = {
  locale: LOCALE,

  common: {
    loading: 'Loading…',
    somethingWentWrong: 'Something went wrong',
    tryAgain: 'Try again',
    goBack: 'Go back',
    goHome: 'Go home',
    done: 'Done',
    offlineTitle: "You're offline",
    opensInNewTab: ' (opens in a new tab)'
  },

  layout: {
    skipToContent: 'Skip to content',
    mainNav: 'Main',
    footerNav: 'Footer',
    nav: { news: 'News', about: 'About' },
    copyright: (year: number) => `Skyhood © ${year}`,
    privacy: 'Privacy',
    terms: 'Terms',
    weatherDataBy: 'Weather data by',
    placesDataBy: 'places by'
  },

  language: {
    groupLabel: 'Language',
    names: { en: 'English', uk: 'Українська', ru: 'Русский' },
    short: { en: 'EN', uk: 'UA', ru: 'RU' }
  },

  accountEntry: {
    title: 'Account',
    signIn: 'Sign in',
    open: (name: string) => `Account: ${name}`
  },

  chat: {
    someone: 'A friend',
    request: {
      title: (name: string) => `${name} wants to chat`,
      text: 'Only the two of you see this chat, and nothing is saved.',
      address: 'You connect directly, so your friend can learn your IP address.',
      accept: 'Accept',
      decline: 'Decline'
    },
    outgoing: {
      waiting: (name: string) => `Waiting for ${name} to answer…`,
      cancel: 'Cancel',
      declined: (name: string) => `${name} declined.`,
      timeout: (name: string) => `${name} did not answer.`,
      unavailable: (name: string) => `${name} is not available right now.`,
      tooMany: 'Too many requests. Try again in a minute.'
    },
    connected: {
      title: (name: string) => `Chat with ${name}`,
      connecting: 'Connecting…',
      connected: 'You are connected. Sending messages is coming soon.',
      reconnecting: 'Connection lost. Trying to reconnect…',
      failed: 'Could not connect. Try again later.',
      unverified:
        'The chat was stopped: we could not check that no one is in the middle. Update Skyhood on both devices and try again.',
      closed: 'The connection ended.',
      close: 'Close'
    },
    safety: {
      label: 'Safety code',
      hint: 'Name the pictures to each other by phone or in person, not in this chat. If they are the same, in the same order, no one is in the middle.',
      // In the order of SAFETY_EMOJI (lib/safetyCode.ts).
      pictures:
        'dog cat mouse rabbit fox bear panda lion pig frog monkey chicken penguin owl horse bee butterfly snail turtle snake octopus crab fish elephant camel cactus tree sunflower mushroom moon star fire snowman rainbow apple banana lemon grapes watermelon cherries strawberry carrot corn pizza cheese cake car bicycle train rocket sailboat anchor castle key bell lamp camera clock book gift balloon ball guitar crown'.split(
          ' '
        )
    },
    relay: {
      label: 'Hide my IP address',
      missing:
        'Hiding your IP address needs a relay, and there is none right now. Turn this off to connect directly.',
      hint: 'Connect only through a relay, so the other person never sees your address. Applies to your next chat.'
    },
    window: {
      log: (name: string) => `Chat with ${name}`,
      empty: 'Say hello. Messages are not saved anywhere.',
      typing: (name: string) => `${name} is typing…`,
      placeholder: 'Write a message',
      send: 'Send',
      end: 'End',
      photo: 'Photo',
      you: 'You',
      seen: 'Seen',
      minimize: 'Minimize'
    },
    bubble: {
      open: (name: string) => `Open the chat with ${name}`
    },
    photo: {
      attach: 'Send a photo',
      errors: {
        type: 'That file is not an image.',
        too_big: 'That photo is too large to send.',
        failed: 'Could not prepare that photo.'
      }
    }
  },

  settings: {
    title: 'Settings',
    open: (summary: string) => `Settings: ${summary}`
  },

  theme: {
    groupLabel: 'Theme',
    light: 'Light',
    system: 'System',
    dark: 'Dark'
  },

  units: {
    temperature: 'Temperature',
    windSpeed: 'Wind speed',
    precipitation: 'Precipitation',
    pressure: 'Pressure',
    windSpeedLabels: { ms: 'm/s', kmh: 'km/h', mph: 'mph' },
    precipitationLabels: { mm: 'mm', inch: 'in' },
    metres: 'm',
    kilometres: 'km',
    miles: 'mi',
    pressureLabels: { hpa: 'hPa', mmhg: 'mmHg', inhg: 'inHg' },
    hours: 'h',
    minutes: 'min',
    micrograms: 'μg/m³',
    grains: 'grains/m³'
  },

  time: {
    today: 'Today',
    justNow: 'just now',
    minutesAgo: (minutes: number) => `${minutes} min ago`,
    hoursAgo: (hours: number) => `${hours} h ago`
  },

  temperature: {
    notAvailable: 'not available',
    /** Spoken form, e.g. "minus 3 degrees Celsius". */
    spoken: (value: number, unit: TemperatureUnit) => {
      const amount = Math.abs(value);
      const degrees = plural(LOCALE, amount, { one: 'degree', other: 'degrees' });
      return `${value < 0 ? 'minus ' : ''}${amount} ${degrees} ${TEMPERATURE_UNIT_NAMES[unit]}`;
    }
  },

  compass: [
    'N',
    'NNE',
    'NE',
    'ENE',
    'E',
    'ESE',
    'SE',
    'SSE',
    'S',
    'SSW',
    'SW',
    'WSW',
    'W',
    'WNW',
    'NW',
    'NNW'
  ],

  // WMO weather interpretation codes, as documented at https://open-meteo.com/en/docs
  weatherCodes: {
    0: 'Clear sky',
    1: 'Mainly clear',
    2: 'Partly cloudy',
    3: 'Overcast',
    45: 'Fog',
    48: 'Depositing rime fog',
    51: 'Light drizzle',
    53: 'Drizzle',
    55: 'Dense drizzle',
    56: 'Light freezing drizzle',
    57: 'Freezing drizzle',
    61: 'Slight rain',
    63: 'Rain',
    65: 'Heavy rain',
    66: 'Light freezing rain',
    67: 'Freezing rain',
    71: 'Slight snowfall',
    73: 'Snowfall',
    75: 'Heavy snowfall',
    77: 'Snow grains',
    80: 'Slight rain showers',
    81: 'Rain showers',
    82: 'Violent rain showers',
    85: 'Slight snow showers',
    86: 'Heavy snow showers',
    95: 'Thunderstorm',
    96: 'Thunderstorm with slight hail',
    99: 'Thunderstorm with heavy hail'
  },
  unknownWeather: 'Unknown',

  levels: {
    uv: {
      low: 'Low',
      moderate: 'Moderate',
      high: 'High',
      veryHigh: 'Very high',
      extreme: 'Extreme'
    },
    aqi: {
      good: 'Good',
      fair: 'Fair',
      moderate: 'Moderate',
      poor: 'Poor',
      veryPoor: 'Very poor',
      extremelyPoor: 'Extremely poor',
      unhealthyForSensitive: 'Unhealthy for sensitive groups',
      unhealthy: 'Unhealthy',
      veryUnhealthy: 'Very unhealthy',
      hazardous: 'Hazardous'
    },
    pollen: { low: 'Low', moderate: 'Moderate', high: 'High' }
  },

  pollenTypes: {
    alder: 'Alder',
    birch: 'Birch',
    olive: 'Olive',
    grass: 'Grass',
    mugwort: 'Mugwort',
    ragweed: 'Ragweed'
  },

  pressureTrend: { steady: 'steady', rising: 'rising', falling: 'falling' },

  outlook: {
    kinds: { rain: 'Rain', snow: 'Snow', storm: 'Thunderstorm' },
    until: (kind: string, time: string) => `${kind} until ${time}`,
    allDay: (kind: string) => `${kind} for the next 24 hours`,
    soon: (kind: string) => `${kind} soon`,
    starts: (kind: string, time: string) => `${kind} from ${time}`,
    dryToday: 'No rain or snow today',
    /** `weekday`: 0 is Sunday. */
    dryUntil: (weekday: number) => `No rain or snow until ${WEEKDAYS[weekday] ?? ''}`,
    dryWeek: 'No rain or snow all week',
    dryHours: 'No precipitation',
    possibleHours: 'Precipitation possible'
  },

  advice: {
    title: 'Advice',
    clothing: {
      freezing: 'Dress very warmly',
      cold: 'Wear a warm coat',
      cool: 'Wear a jacket',
      mild: 'Take a light sweater',
      warm: 'Dress lightly',
      hot: 'Dress lightly and drink water'
    },
    hints: {
      storm: 'Thunderstorm today, stay inside if you can',
      ice: 'Freezing rain, watch your step',
      wind: 'Strong wind, be careful outside',
      umbrella: 'Take an umbrella',
      snow: 'Expect snow today',
      uv: 'High UV, use sunscreen',
      sunnyCold: 'Sunny but cold',
      sunny: 'Sunny, no umbrella needed',
      noUmbrella: "You won't need an umbrella today"
    }
  },

  /** The best time for a walk or a run. */
  outside: {
    today: (time: string) => `Best time to go out: ${time}`,
    tomorrow: (time: string) => `Best time tomorrow: ${time}`,
    now: (until: string) => `Best time to go out: now, until ${until}`,
    none: {
      today: 'No good time for a walk today',
      tomorrow: 'No good time for a walk tomorrow'
    }
  },

  current: {
    yourLocation: 'Your location',
    localTime: 'local time',
    conditionsAsOf: (time: string) => `Conditions as of ${time}`,
    forecastFor: (time: string) => `Forecast for ${time}`,
    updated: (ago: string) => `updated ${ago}`,
    offline: (ago: string) => `offline, last checked ${ago}`,
    updating: 'updating…',
    refreshFailed: (ago: string) => `couldn't update, last checked ${ago}`,
    refresh: 'Refresh',
    details: 'Details',
    feelsLike: (temperature: string) => `Feels like ${temperature}`,
    wind: 'Wind',
    gusts: (speed: string) => `gusts ${speed}`,
    humidity: 'Humidity',
    dewPoint: (temperature: string) => `dew point ${temperature}`,
    pressure: 'Pressure',
    visibility: 'Visibility',
    cloudCover: (percent: string) => `cloud cover ${percent}`,
    uvIndex: 'UV index'
  },

  hourly: {
    title: (hours: number) => `${hours} hours`,
    scrollHint: (title: string) => `${title}, scroll horizontally for more hours`,
    now: 'Now'
  },

  daily: {
    title: (days: number) => `${days} days`,
    showDays: (days: number) => `Show ${days} days`,
    /** Under the list of days: "Lviv tomorrow: rain in the morning, -1° to 5°." */
    summaryTomorrow: (city: string | undefined, text: string, low: string, high: string) =>
      `${city ? `${city} tomorrow` : 'Tomorrow'}: ${text}, ${low} to ${high}.`,
    summaryWarmest: (count: number, date: string, high: string) =>
      `Next ${count} days: warmest on ${date}, up to ${high}`,
    summaryWet: (count: number) =>
      count === 0
        ? 'no rain or snow expected'
        : `rain or snow likely on ${count} ${count === 1 ? 'day' : 'days'}`,
    high: (temperature: string) => `High ${temperature},`,
    low: (temperature: string) => `low ${temperature}`,
    precipitationChance: (percent: string) => `${percent} chance of precipitation`,
    hours: 'Every 3 hours',
    dry: (label: string) => `${label}, no precipitation`,
    parts: {
      night: 'at night',
      morning: 'in the morning',
      afternoon: 'in the afternoon',
      evening: 'in the evening'
    },
    wet: (kind: string, ...parts: string[]) => `${kind} ${joinAnd(parts)}`,
    wetAllDay: (kind: string) => `${kind} all day`,
    dryByEvening: (text: string) => `${text}, dry by the evening`,
    nightLow: (label: string, temperature: string) => `${label}, ${temperature} at night`,
    feelsLike: 'Feels like',
    range: (low: string, high: string) => `${low} to ${high}`,
    humidity: 'Humidity',
    precipitation: 'Precipitation',
    wind: 'Wind',
    gusts: 'Gusts',
    upTo: (value: string) => `up to ${value}`,
    uvIndex: 'UV index',
    sunrise: 'Sunrise',
    sunset: 'Sunset'
  },

  airQuality: {
    title: 'Air',
    loading: 'Loading air quality…',
    unavailable: 'Air quality data is unavailable right now.',
    usScale: 'US index',
    europeanScale: 'European index',
    ozone: 'Ozone',
    pollen: 'Pollen',
    noPollen: 'None now',
    advice: {
      fine: 'Good for walks and sports outside',
      sensitive: 'With asthma or allergies, take it easy',
      less: 'Exercise less outside',
      stayIn: 'Better stay inside, windows closed'
    }
  },

  sun: {
    title: 'Sun',
    sunrise: 'Sunrise',
    sunset: 'Sunset'
  },

  usual: {
    difference: (degrees: number) =>
      `${Math.abs(degrees)}° ${degrees > 0 ? 'warmer' : 'colder'} than usual`
  },

  rainMap: {
    title: 'Precipitation map',
    unavailable: 'The map is not available right now.'
  },

  geomagnetic: {
    title: 'Magnetic storms',
    note: 'Kp index, NOAA',
    loading: 'Loading geomagnetic data…',
    unavailable: 'Geomagnetic data is unavailable right now.',
    quiet: 'Calm',
    active: 'Unsettled',
    storm: (scale: number) => `G${scale} storm`,
    about: {
      quiet: 'No magnetic storm',
      active: 'Raised activity, but no storm',
      storm: {
        1: 'Minor storm, auroras possible at high latitudes',
        2: 'Moderate storm, auroras possible at high latitudes',
        3: 'Strong storm, auroras possible at mid latitudes too',
        4: 'Severe storm, auroras possible at mid latitudes too',
        5: 'Extreme storm, auroras possible far from the poles'
      }
    },
    forecast: 'Highest by day'
  },

  forecast: {
    loading: 'Loading forecast…',
    offline: "The forecast will load as soon as you're back online.",
    loadFailed: 'Could not load the forecast',
    otherCity: 'Find another city'
  },

  errors: {
    generic: 'Something unexpected happened. Please try again.',
    busy: 'The weather service is busy right now. Please wait a minute and try again.',
    serverDown: 'The weather service is temporarily unavailable. Please try again later.',
    badRequest: 'The weather service could not handle this request.',
    network: 'Could not reach the weather service. Check your internet connection and try again.',
    invalidResponse: 'The weather service returned unexpected data. Please try again later.',
    moduleLoad: 'This page could not be loaded. Check your internet connection and try again.'
  },

  geolocation: {
    denied: 'Location access was denied',
    unavailable: 'Your location could not be determined',
    timeout: 'Getting your location took too long',
    unsupported: 'Geolocation is not supported by this browser'
  },

  home: {
    meta: page(STATIC_PAGES['/']),
    heading: 'Weather for your location',
    detecting: 'Detecting your location…',
    fallback: (city: string) => `Showing weather for ${city}.`,
    chosenBy: {
      timeZone: (city: string) => `${city}: chosen by your time zone`,
      favorite: (city: string) => `${city}: the first of your favorite cities`,
      default: (city: string) => `Showing weather for ${city}`
    },
    whyLocation:
      'Your location is used only for the forecast: we round it to about 1 km and never store it on our side.',
    findMyLocation: 'Find my location',
    locating: 'Finding…',
    locationHelp: {
      open: 'How to turn it on',
      browser: {
        iosSafari:
          'Tap the page menu button in the address bar, open Website Settings and set Location to Allow.',
        ios: 'Open the iPhone or iPad Settings, find your browser in the list of apps and allow Location.',
        android: 'Tap the icon to the left of the address, open Permissions and allow Location.',
        macSafari: 'In the Safari menu choose Settings for this website and set Location to Allow.',
        firefox:
          'Click the crossed-out location icon to the left of the address and remove the block.',
        desktop: 'Click the icon to the left of the address and turn on Location.'
      },
      device:
        "If that doesn't help, check in the settings of your device that the browser may use your location.",
      after: 'Your city will appear by itself. If it does not, reload the page.'
    },
    searchForCity: 'Find your city'
  },

  search: {
    meta: page(STATIC_PAGES['/search']),
    title: 'See the weather in any city in the world',
    inputLabel: 'Search for a city',
    placeholder: 'Find a city',
    open: 'Search',
    clear: 'Clear the text',
    cancel: 'Cancel',
    myLocation: 'My location',
    results: 'Cities',
    offline: { title: "You're offline", text: 'City search needs an internet connection.' },
    unavailable: { title: 'Search is unavailable', text: 'Please try again.' },
    searching: 'Searching…',
    noResultsTitle: 'City not found',
    noResults: (query: string) => `No cities found for “${query}”.`
  },

  city: {
    metaTitle: 'City forecast',
    metaDescription: 'Current weather, hourly and 14-day forecast for any city in the world.',
    weatherIn: (city: string) => `Weather in ${city}`,
    pageTitle: (city: string) => `${city} weather: tomorrow and 14-day forecast`,
    placeDescription: (days: number, place: string) =>
      `Weather in ${place} now, tomorrow and for ${days} days: hourly forecast, air quality and pollen.`,
    heading: 'Weather forecast',
    notFound: 'City not found',
    unknown: 'Unknown city',
    invalidLink: 'This link does not point to a valid city.',
    backToSearch: 'Back to search',
    offline: "This city will load as soon as you're back online.",
    loading: 'Loading city…',
    loadFailed: 'Could not load this city',
    notFoundMessage: "We couldn't find this city. Check the link or search again."
  },

  places: {
    share: 'Share',
    linkCopied: 'Link copied',
    linkCopyFailed: "Couldn't copy the link",
    popular: 'Popular cities',
    favoriteCities: 'Favorite cities',
    recent: 'Recently viewed',
    clear: 'Clear',
    edit: 'Edit',
    undo: 'Undo',
    removed: (city: string) => `${city} removed from favorites`,
    full: (count: number) =>
      `You already have ${count} favorite cities. To add another, remove one of them in the search.`,
    moveUp: (city: string) => `Move ${city} up`,
    moveDown: (city: string) => `Move ${city} down`,
    remove: (city: string) => `Remove ${city} from favorites`,
    favorite: 'Favorite'
  },

  offlineNotice: {
    title: "You're offline",
    text: "Showing the last loaded data. It will update when you're back online."
  },

  install: {
    action: 'Install the app',
    title: 'Install Skyhood',
    text: 'Opens with one tap, even offline.',
    confirm: 'Install',
    close: 'Close',
    steps: ['Tap Share in the browser menu', 'Choose Add to Home Screen', 'Tap Add']
  },

  updatePrompt: {
    text: 'A new version of the app is available.',
    reload: 'Reload',
    later: 'Later'
  }
};

export type Messages = typeof en;
