import type { TemperatureUnit } from '../../store/unitsStore';
import { plural } from '../languages.ts';
import type { Messages } from './en';

const LOCALE = 'uk-UA';

const days = (count: number) =>
  `${count} ${plural(LOCALE, count, { one: 'день', few: 'дні', other: 'днів' })}`;

const TEMPERATURE_UNIT_NAMES: Record<TemperatureUnit, string> = {
  celsius: 'Цельсієм',
  fahrenheit: 'Фаренгейтом'
};

const WEEKDAYS_GENITIVE = [
  'неділі',
  'понеділка',
  'вівторка',
  'середи',
  'четверга',
  'п’ятниці',
  'суботи'
];

const joinAnd = (items: string[]) =>
  [items.slice(0, -1).join(', '), ...items.slice(-1)].filter(Boolean).join(' і ');

export const uk: Messages = {
  locale: LOCALE,

  common: {
    loading: 'Завантаження…',
    somethingWentWrong: 'Щось пішло не так',
    tryAgain: 'Спробувати ще раз',
    goBack: 'Назад',
    goHome: 'На головну',
    done: 'Готово',
    offlineTitle: 'Немає підключення до інтернету',
    opensInNewTab: ' (відкриється в новій вкладці)'
  },

  layout: {
    skipToContent: 'Перейти до вмісту',
    mainNav: 'Основна навігація',
    footerNav: 'Навігація внизу сторінки',
    nav: { news: 'Новини', about: 'Про проєкт' },
    copyright: (year: number) => `Skyhood © ${year}`,
    privacy: 'Конфіденційність',
    terms: 'Умови',
    weatherDataBy: 'Дані про погоду:',
    placesDataBy: 'місця:'
  },

  language: {
    groupLabel: 'Мова',
    names: { en: 'English', uk: 'Українська', ru: 'Русский' },
    short: { en: 'EN', uk: 'UA', ru: 'RU' }
  },

  accountEntry: {
    title: 'Акаунт',
    signIn: 'Увійти в акаунт',
    open: (name: string) => `Акаунт: ${name}`
  },

  chat: {
    someone: 'Друг',
    request: {
      title: (name: string) => `${name} хоче поспілкуватися`,
      text: 'Цей чат бачите лише ви двоє, і нічого не зберігається.',
      address: 'З’єднання пряме, тож друг може дізнатися вашу IP-адресу.',
      accept: 'Прийняти',
      decline: 'Відхилити'
    },
    outgoing: {
      waiting: (name: string) => `Очікуємо на відповідь ${name}…`,
      cancel: 'Скасувати',
      declined: (name: string) => `${name} відхилив запит.`,
      timeout: (name: string) => `${name} не відповів.`,
      unavailable: (name: string) => `${name} зараз недоступний.`,
      tooMany: 'Забагато запитів. Спробуйте за хвилину.'
    },
    connected: {
      title: (name: string) => `Чат з ${name}`,
      connecting: 'З’єднуємо…',
      connected: 'Вас з’єднано. Надсилання повідомлень скоро з’явиться.',
      reconnecting: 'З’єднання втрачено. Намагаємося відновити…',
      failed: 'Не вдалося з’єднатися. Спробуйте пізніше.',
      unverified:
        'Чат зупинено: не вдалося перевірити, що посередині нікого немає. Оновіть Skyhood на обох пристроях і спробуйте ще раз.',
      closed: 'З’єднання завершено.',
      close: 'Закрити'
    },
    safety: {
      label: 'Код безпеки',
      hint: 'Назвіть картинки одне одному телефоном або при зустрічі, не в цьому чаті. Якщо вони однакові й у тому самому порядку, посередині нікого немає.',
      // In the order of SAFETY_EMOJI (lib/safetyCode.ts).
      pictures:
        'собака кіт миша кролик лисиця ведмідь панда лев свиня жаба мавпа курка пінгвін сова кінь бджола метелик равлик черепаха змія восьминіг краб риба слон верблюд кактус ялинка соняшник гриб місяць зірка вогонь сніговик веселка яблуко банан лимон виноград кавун вишня полуниця морква кукурудза піца сир торт машина велосипед поїзд ракета вітрильник якір замок ключ дзвоник лампочка фотоапарат годинник книга подарунок кулька м’яч гітара корона'.split(
          ' '
        )
    },
    relay: {
      label: 'Приховати мою IP-адресу',
      missing:
        'Щоб приховати IP-адресу, потрібен ретранслятор, а зараз його немає. Вимкніть це, щоб з’єднатися напряму.',
      hint: 'З’єднуватися лише через ретранслятор, щоб співрозмовник не бачив вашу адресу. Діє для наступного чату.'
    },
    window: {
      log: (name: string) => `Чат з ${name}`,
      empty: 'Привітайтеся. Повідомлення ніде не зберігаються.',
      typing: (name: string) => `${name} пише…`,
      placeholder: 'Напишіть повідомлення',
      send: 'Надіслати',
      end: 'Завершити',
      photo: 'Фото',
      you: 'Ви',
      seen: 'Переглянуто',
      minimize: 'Згорнути'
    },
    bubble: {
      open: (name: string) => `Відкрити чат з ${name}`
    },
    photo: {
      attach: 'Надіслати фото',
      errors: {
        type: 'Цей файл не є зображенням.',
        too_big: 'Це фото завелике для надсилання.',
        failed: 'Не вдалося підготувати це фото.'
      }
    }
  },

  settings: {
    title: 'Налаштування',
    open: (summary: string) => `Налаштування: ${summary}`
  },

  theme: {
    groupLabel: 'Тема',
    light: 'Світла',
    system: 'Як у системі',
    dark: 'Темна'
  },

  units: {
    temperature: 'Температура',
    windSpeed: 'Швидкість вітру',
    precipitation: 'Опади',
    pressure: 'Тиск',
    windSpeedLabels: { ms: 'м/с', kmh: 'км/год', mph: 'миль/год' },
    precipitationLabels: { mm: 'мм', inch: 'дюйм' },
    metres: 'м',
    kilometres: 'км',
    miles: 'миль',
    pressureLabels: { hpa: 'гПа', mmhg: 'мм рт. ст.', inhg: 'дюйм рт. ст.' },
    hours: 'год',
    minutes: 'хв',
    micrograms: 'мкг/м³',
    grains: 'зерен/м³'
  },

  time: {
    today: 'Сьогодні',
    justNow: 'щойно',
    minutesAgo: (minutes: number) => `${minutes} хв тому`,
    hoursAgo: (hours: number) => `${hours} год тому`
  },

  temperature: {
    notAvailable: 'немає даних',
    spoken: (value: number, unit: TemperatureUnit) => {
      const amount = Math.abs(value);
      const degrees = plural(LOCALE, amount, { one: 'градус', few: 'градуси', other: 'градусів' });
      return `${value < 0 ? 'мінус ' : ''}${amount} ${degrees} за ${TEMPERATURE_UNIT_NAMES[unit]}`;
    }
  },

  compass: [
    'Пн',
    'ПнПнСх',
    'ПнСх',
    'СхПнСх',
    'Сх',
    'СхПдСх',
    'ПдСх',
    'ПдПдСх',
    'Пд',
    'ПдПдЗх',
    'ПдЗх',
    'ЗхПдЗх',
    'Зх',
    'ЗхПнЗх',
    'ПнЗх',
    'ПнПнЗх'
  ],

  weatherCodes: {
    0: 'Ясно',
    1: 'Переважно ясно',
    2: 'Мінлива хмарність',
    3: 'Хмарно',
    45: 'Туман',
    48: 'Туман із памороззю',
    51: 'Слабка мряка',
    53: 'Мряка',
    55: 'Сильна мряка',
    56: 'Слабка крижана мряка',
    57: 'Крижана мряка',
    61: 'Невеликий дощ',
    63: 'Дощ',
    65: 'Сильний дощ',
    66: 'Невеликий крижаний дощ',
    67: 'Крижаний дощ',
    71: 'Невеликий сніг',
    73: 'Сніг',
    75: 'Сильний сніг',
    77: 'Снігова крупа',
    80: 'Невелика злива',
    81: 'Злива',
    82: 'Сильна злива',
    85: 'Невеликий снігопад',
    86: 'Сильний снігопад',
    95: 'Гроза',
    96: 'Гроза з невеликим градом',
    99: 'Гроза із сильним градом'
  },
  unknownWeather: 'Немає даних',

  levels: {
    uv: {
      low: 'Низький',
      moderate: 'Помірний',
      high: 'Високий',
      veryHigh: 'Дуже високий',
      extreme: 'Екстремальний'
    },
    aqi: {
      good: 'Добра якість',
      fair: 'Прийнятна якість',
      moderate: 'Помірна якість',
      poor: 'Погана якість',
      veryPoor: 'Дуже погана якість',
      extremelyPoor: 'Украй погана якість',
      unhealthyForSensitive: 'Шкідливо для чутливих груп',
      unhealthy: 'Шкідливо',
      veryUnhealthy: 'Дуже шкідливо',
      hazardous: 'Небезпечно'
    },
    pollen: { low: 'Низький', moderate: 'Помірний', high: 'Високий' }
  },

  pollenTypes: {
    alder: 'Вільха',
    birch: 'Береза',
    olive: 'Олива',
    grass: 'Злаки',
    mugwort: 'Полин',
    ragweed: 'Амброзія'
  },

  pressureTrend: { steady: 'не змінюється', rising: 'зростає', falling: 'падає' },

  outlook: {
    kinds: { rain: 'Дощ', snow: 'Сніг', storm: 'Гроза' },
    until: (kind: string, time: string) => `${kind} до ${time}`,
    allDay: (kind: string) => `${kind} найближчу добу`,
    soon: (kind: string) => `${kind} невдовзі почнеться`,
    starts: (kind: string, time: string) => `${kind} з ${time}`,
    dryToday: 'Сьогодні без опадів',
    dryUntil: (weekday: number) => `Опадів не чекаємо до ${WEEKDAYS_GENITIVE[weekday] ?? ''}`,
    dryWeek: 'Опадів не чекаємо весь тиждень',
    dryHours: 'Без опадів',
    possibleHours: 'Можливі опади'
  },

  advice: {
    title: 'Порада',
    clothing: {
      freezing: 'Одягніться дуже тепло',
      cold: 'Одягніть теплу куртку',
      cool: 'Одягніть куртку',
      mild: 'Візьміть легку кофту',
      warm: 'Можна одягнутися легко',
      hot: 'Одягніться легко і пийте воду'
    },
    hints: {
      storm: 'Сьогодні гроза, краще побути вдома',
      ice: 'Крижаний дощ, надворі слизько',
      wind: 'Сильний вітер, обережніше надворі',
      umbrella: 'Візьміть парасолю',
      snow: 'Сьогодні чекаємо на сніг',
      uv: 'Сильне сонце, потрібен сонцезахисний крем',
      sunnyCold: 'Сонячно, але холодно',
      sunny: 'Сонячно, парасоля не знадобиться',
      noUmbrella: 'Парасоля сьогодні не знадобиться'
    }
  },

  outside: {
    today: (time: string) => `Найкращий час для прогулянки: ${time}`,
    tomorrow: (time: string) => `Краще погуляти завтра: ${time}`,
    now: (until: string) => `Найкращий час для прогулянки: зараз, до ${until}`,
    none: {
      today: 'Сьогодні не найкращий день для прогулянки',
      tomorrow: 'Завтра не найкращий день для прогулянки'
    }
  },

  current: {
    yourLocation: 'Ваше місцезнаходження',
    localTime: 'місцевий час',
    conditionsAsOf: (time: string) => `Дані на ${time}`,
    forecastFor: (time: string) => `Прогноз на ${time}`,
    updated: (ago: string) => `оновлено ${ago}`,
    offline: (ago: string) => `офлайн, остання перевірка ${ago}`,
    updating: 'оновлення…',
    refreshFailed: (ago: string) => `не вдалося оновити, остання перевірка ${ago}`,
    refresh: 'Оновити',
    details: 'Подробиці',
    feelsLike: (temperature: string) => `Відчувається як ${temperature}`,
    wind: 'Вітер',
    gusts: (speed: string) => `пориви ${speed}`,
    humidity: 'Вологість',
    dewPoint: (temperature: string) => `точка роси ${temperature}`,
    pressure: 'Тиск',
    visibility: 'Видимість',
    cloudCover: (percent: string) => `хмарність ${percent}`,
    uvIndex: 'УФ-індекс'
  },

  hourly: {
    title: (hours: number) =>
      `${hours} ${plural(LOCALE, hours, { one: 'година', few: 'години', other: 'годин' })}`,
    scrollHint: (title: string) => `${title}, прокрутіть по горизонталі, щоб побачити більше`,
    now: 'Зараз'
  },

  daily: {
    title: days,
    showDays: (count: number) => `Показати ${days(count)}`,
    summaryTomorrow: (city: string | undefined, text: string, low: string, high: string) =>
      `${city ? `${city}, завтра` : 'Завтра'}: ${text}, від ${low} до ${high}.`,
    summaryWarmest: (count: number, date: string, high: string) =>
      `Найближчі ${days(count)}: найтепліше ${date}, до ${high}`,
    summaryWet: (count: number) =>
      count === 0 ? 'опадів не чекаємо' : `днів з імовірними опадами: ${count}`,
    high: (temperature: string) => `Вдень до ${temperature},`,
    low: (temperature: string) => `вночі до ${temperature}`,
    precipitationChance: (percent: string) => `імовірність опадів ${percent}`,
    hours: 'Кожні 3 години',
    dry: (label: string) => `${label}, без опадів`,
    parts: { night: 'вночі', morning: 'вранці', afternoon: 'вдень', evening: 'ввечері' },
    wet: (kind: string, ...parts: string[]) => `${kind} ${joinAnd(parts)}`,
    wetAllDay: (kind: string) => `${kind} увесь день`,
    dryByEvening: (text: string) => `${text}, під вечір сухо`,
    nightLow: (label: string, temperature: string) => `${label}, вночі ${temperature}`,
    feelsLike: 'Відчувається',
    range: (low: string, high: string) => `від ${low} до ${high}`,
    humidity: 'Вологість',
    precipitation: 'Опади',
    wind: 'Вітер',
    gusts: 'Пориви',
    upTo: (value: string) => `до ${value}`,
    uvIndex: 'УФ-індекс',
    sunrise: 'Схід',
    sunset: 'Захід'
  },

  airQuality: {
    title: 'Повітря',
    loading: 'Завантаження даних про якість повітря…',
    unavailable: 'Дані про якість повітря зараз недоступні.',
    usScale: 'Індекс США',
    europeanScale: 'Європейський індекс',
    ozone: 'Озон',
    pollen: 'Пилок',
    noPollen: 'Зараз немає',
    advice: {
      fine: 'Можна гуляти й займатися спортом',
      sensitive: 'При астмі та алергії бережіть себе',
      less: 'Менше займайтеся спортом надворі',
      stayIn: 'Краще побути вдома й зачинити вікна'
    }
  },

  sun: {
    title: 'Сонце',
    sunrise: 'Схід',
    sunset: 'Захід'
  },

  usual: {
    difference: degrees =>
      `На ${Math.abs(degrees)}° ${degrees > 0 ? 'тепліше' : 'холодніше'} за норму`
  },

  rainMap: {
    title: 'Карта опадів',
    unavailable: 'Карта зараз недоступна.'
  },

  geomagnetic: {
    title: 'Магнітні бурі',
    note: 'Індекс Kp, NOAA',
    loading: 'Завантаження даних про магнітне поле…',
    unavailable: 'Дані про магнітне поле зараз недоступні.',
    quiet: 'Спокійно',
    active: 'Неспокійно',
    storm: (scale: number) => `Буря G${scale}`,
    about: {
      quiet: 'Магнітної бурі немає',
      active: 'Активність підвищена, але бурі немає',
      storm: {
        1: 'Слабка буря, можливі полярні сяйва у високих широтах',
        2: 'Помірна буря, можливі полярні сяйва у високих широтах',
        3: 'Сильна буря, полярні сяйва можливі й у середніх широтах',
        4: 'Дуже сильна буря, полярні сяйва можливі й у середніх широтах',
        5: 'Екстремальна буря, полярні сяйва можливі далеко від полюсів'
      }
    },
    forecast: 'Максимум по днях'
  },

  forecast: {
    loading: 'Завантаження прогнозу…',
    offline: 'Прогноз завантажиться, щойно з’явиться підключення до інтернету.',
    loadFailed: 'Не вдалося завантажити прогноз',
    otherCity: 'Знайти інше місто'
  },

  errors: {
    generic: 'Сталася неочікувана помилка. Спробуйте ще раз.',
    busy: 'Сервіс погоди зараз перевантажений. Зачекайте хвилину і спробуйте знову.',
    serverDown: 'Сервіс погоди тимчасово недоступний. Спробуйте пізніше.',
    badRequest: 'Сервіс погоди не зміг обробити цей запит.',
    network:
      'Не вдалося зв’язатися із сервісом погоди. Перевірте підключення до інтернету і спробуйте знову.',
    invalidResponse: 'Сервіс погоди повернув неочікувані дані. Спробуйте пізніше.',
    moduleLoad:
      'Не вдалося завантажити цю сторінку. Перевірте підключення до інтернету і спробуйте знову.'
  },

  geolocation: {
    denied: 'Доступ до місцезнаходження заборонено',
    unavailable: 'Не вдалося визначити ваше місцезнаходження',
    timeout: 'Визначення місцезнаходження тривало надто довго',
    unsupported: 'Цей браузер не підтримує геолокацію'
  },

  home: {
    meta: {
      title: 'Погода там, де ви зараз',
      description:
        'Поточна погода, погодинний прогноз і прогноз на 14 днів, якість повітря та пилок там, де ви зараз.'
    },
    heading: 'Погода там, де ви зараз',
    detecting: 'Визначаємо ваше місцезнаходження…',
    fallback: (city: string) => `Показуємо погоду для міста ${city}.`,
    chosenBy: {
      timeZone: (city: string) => `${city}: місто вибрано за вашим часовим поясом`,
      favorite: (city: string) => `${city}: перше з ваших обраних міст`,
      default: (city: string) => `Показуємо погоду для міста ${city}`
    },
    whyLocation:
      'Місцезнаходження потрібне лише для прогнозу: округлюємо його приблизно до 1 км і не зберігаємо в себе.',
    findMyLocation: 'Визначити моє місце',
    locating: 'Визначаємо…',
    locationHelp: {
      open: 'Як увімкнути',
      browser: {
        iosSafari:
          'Натисніть кнопку меню сторінки в адресному рядку, відкрийте «Параметри вебсайту» і для геопозиції виберіть «Дозволити».',
        ios: 'Відкрийте Параметри iPhone або iPad, знайдіть свій браузер у списку програм і дозвольте геопозицію.',
        android:
          'Натисніть значок ліворуч від адреси сайту, відкрийте «Дозволи» і дозвольте доступ до місцезнаходження.',
        macSafari:
          'У меню Safari виберіть параметри для цього вебсайту і для геопозиції встановіть «Дозволити».',
        firefox:
          'Натисніть перекреслений значок місцезнаходження ліворуч від адреси сайту і приберіть заборону.',
        desktop: 'Натисніть значок ліворуч від адреси сайту й увімкніть доступ до місцезнаходження.'
      },
      device:
        'Якщо не допомогло, перевірте в налаштуваннях пристрою, чи дозволено браузеру визначати місцезнаходження.',
      after: 'Ваше місто з’явиться саме. Якщо ні, перезавантажте сторінку.'
    },
    searchForCity: 'Знайти своє місто'
  },

  search: {
    meta: {
      title: 'Пошук міст',
      description:
        'Знайдіть будь-яке місто світу й подивіться поточну погоду, погодинний прогноз і прогноз на 14 днів.'
    },
    title: 'Погода в будь-якому місті світу',
    inputLabel: 'Пошук міста',
    placeholder: 'Знайти місто',
    open: 'Пошук',
    clear: 'Очистити текст',
    cancel: 'Скасувати',
    myLocation: 'Моє місцезнаходження',
    results: 'Міста',
    offline: { title: 'Немає інтернету', text: 'Для пошуку міст потрібен інтернет.' },
    unavailable: { title: 'Пошук недоступний', text: 'Спробуйте ще раз.' },
    searching: 'Пошук…',
    noResultsTitle: 'Місто не знайдено',
    noResults: (query: string) => `За запитом «${query}» міст не знайдено.`
  },

  city: {
    metaTitle: 'Прогноз для міста',
    metaDescription:
      'Поточна погода, погодинний прогноз і прогноз на 14 днів для будь-якого міста світу.',
    weatherIn: (city: string) => `Погода: ${city}`,
    pageTitle: (city: string) => `${city}: погода на завтра і 14 днів`,
    placeDescription: (count: number, place: string) =>
      `${place}: погода зараз, на завтра і на ${days(count)}, прогноз по годинах, якість повітря й пилок.`,
    heading: 'Прогноз погоди',
    notFound: 'Місто не знайдено',
    unknown: 'Невідоме місто',
    invalidLink: 'Це посилання не веде до жодного міста.',
    backToSearch: 'Повернутися до пошуку',
    offline: 'Місто завантажиться, щойно з’явиться підключення до інтернету.',
    loading: 'Завантаження міста…',
    loadFailed: 'Не вдалося завантажити місто',
    notFoundMessage: 'Ми не знайшли це місто. Перевірте посилання або пошукайте знову.'
  },

  places: {
    share: 'Поділитися',
    linkCopied: 'Посилання скопійовано',
    linkCopyFailed: 'Не вдалося скопіювати посилання',
    popular: 'Популярні міста',
    favoriteCities: 'Обрані міста',
    recent: 'Нещодавно переглянуті',
    clear: 'Очистити',
    edit: 'Змінити',
    undo: 'Повернути',
    removed: (city: string) => `Місто видалено з обраного: ${city}`,
    full: (count: number) =>
      `У вас уже є максимум обраних міст: ${count}. Щоб додати нове, видаліть одне з них у пошуку.`,
    moveUp: (city: string) => `Перемістити ${city} вище`,
    moveDown: (city: string) => `Перемістити ${city} нижче`,
    remove: (city: string) => `Видалити ${city} з обраного`,
    favorite: 'Обране'
  },

  offlineNotice: {
    title: 'Немає підключення до інтернету',
    text: 'Показано останні завантажені дані. Вони оновляться, коли зв’язок відновиться.'
  },

  install: {
    action: 'Встановити застосунок',
    title: 'Встановіть Skyhood',
    text: 'Відкривається одним дотиком, навіть без інтернету.',
    confirm: 'Встановити',
    close: 'Закрити',
    steps: [
      'Натисніть «Поділитися» в меню браузера',
      'Виберіть «На початковий екран»',
      'Натисніть «Додати»'
    ]
  },

  updatePrompt: {
    text: 'Доступна нова версія застосунку.',
    reload: 'Оновити',
    later: 'Пізніше'
  }
};
