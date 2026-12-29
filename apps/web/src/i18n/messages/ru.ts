import type { TemperatureUnit } from '../../store/unitsStore';
import { plural } from '../languages.ts';
import type { Messages } from './en';

const LOCALE = 'ru-RU';

const days = (count: number) =>
  `${count} ${plural(LOCALE, count, { one: 'день', few: 'дня', other: 'дней' })}`;

const TEMPERATURE_UNIT_NAMES: Record<TemperatureUnit, string> = {
  celsius: 'Цельсию',
  fahrenheit: 'Фаренгейту'
};

const WEEKDAYS_GENITIVE = [
  'воскресенья',
  'понедельника',
  'вторника',
  'среды',
  'четверга',
  'пятницы',
  'субботы'
];

const joinAnd = (items: string[]) =>
  [items.slice(0, -1).join(', '), ...items.slice(-1)].filter(Boolean).join(' и ');

export const ru: Messages = {
  locale: LOCALE,

  common: {
    loading: 'Загрузка…',
    somethingWentWrong: 'Что-то пошло не так',
    tryAgain: 'Попробовать снова',
    goBack: 'Назад',
    goHome: 'На главную',
    done: 'Готово',
    offlineTitle: 'Нет подключения к интернету',
    opensInNewTab: ' (откроется в новой вкладке)'
  },

  layout: {
    skipToContent: 'Перейти к содержимому',
    mainNav: 'Основная навигация',
    footerNav: 'Навигация внизу страницы',
    nav: { news: 'Новости', about: 'О проекте' },
    copyright: (year: number) => `Skyhood © ${year}`,
    privacy: 'Конфиденциальность',
    terms: 'Условия',
    weatherDataBy: 'Данные о погоде:',
    placesDataBy: 'места:'
  },

  language: {
    groupLabel: 'Язык',
    names: { en: 'English', uk: 'Українська', ru: 'Русский' },
    short: { en: 'EN', uk: 'UA', ru: 'RU' }
  },

  accountEntry: {
    title: 'Аккаунт',
    signIn: 'Войти в аккаунт',
    open: (name: string) => `Аккаунт: ${name}`
  },

  chat: {
    someone: 'Друг',
    request: {
      title: (name: string) => `${name} хочет пообщаться`,
      text: 'Этот чат видите только вы двое, и ничего не сохраняется.',
      address: 'Соединение прямое, поэтому друг может узнать ваш IP-адрес.',
      accept: 'Принять',
      decline: 'Отклонить'
    },
    outgoing: {
      waiting: (name: string) => `Ждём ответа от ${name}…`,
      cancel: 'Отменить',
      declined: (name: string) => `${name} отклонил запрос.`,
      timeout: (name: string) => `${name} не ответил.`,
      unavailable: (name: string) => `${name} сейчас недоступен.`,
      tooMany: 'Слишком много запросов. Попробуйте через минуту.'
    },
    connected: {
      title: (name: string) => `Чат с ${name}`,
      connecting: 'Соединяем…',
      connected: 'Вы на связи. Отправка сообщений скоро появится.',
      reconnecting: 'Соединение потеряно. Пробуем восстановить…',
      failed: 'Не удалось соединиться. Попробуйте позже.',
      unverified:
        'Чат остановлен: не удалось проверить, что посередине никого нет. Обновите Skyhood на обоих устройствах и попробуйте ещё раз.',
      closed: 'Соединение завершено.',
      close: 'Закрыть'
    },
    safety: {
      label: 'Код безопасности',
      hint: 'Назовите картинки друг другу по телефону или при встрече, не в этом чате. Если они одинаковые и в том же порядке, посередине никого нет.',
      // In the order of SAFETY_EMOJI (lib/safetyCode.ts).
      pictures:
        'собака кот мышь кролик лиса медведь панда лев свинья лягушка обезьяна курица пингвин сова лошадь пчела бабочка улитка черепаха змея осьминог краб рыба слон верблюд кактус ёлка подсолнух гриб луна звезда огонь снеговик радуга яблоко банан лимон виноград арбуз вишня клубника морковь кукуруза пицца сыр торт машина велосипед поезд ракета парусник якорь замок ключ колокольчик лампочка фотоаппарат часы книга подарок шарик мяч гитара корона'.split(
          ' '
        )
    },
    relay: {
      label: 'Скрыть мой IP-адрес',
      missing:
        'Чтобы скрыть IP-адрес, нужен ретранслятор, а сейчас его нет. Выключите это, чтобы соединиться напрямую.',
      hint: 'Соединяться только через ретранслятор, чтобы собеседник не видел ваш адрес. Действует для следующего чата.'
    },
    window: {
      log: (name: string) => `Чат с ${name}`,
      empty: 'Поздоровайтесь. Сообщения нигде не сохраняются.',
      typing: (name: string) => `${name} печатает…`,
      placeholder: 'Напишите сообщение',
      send: 'Отправить',
      end: 'Завершить',
      photo: 'Фото',
      you: 'Вы',
      seen: 'Просмотрено',
      minimize: 'Свернуть'
    },
    bubble: {
      open: (name: string) => `Открыть чат с ${name}`
    },
    photo: {
      attach: 'Отправить фото',
      errors: {
        type: 'Этот файл не изображение.',
        too_big: 'Это фото слишком большое для отправки.',
        failed: 'Не удалось подготовить это фото.'
      }
    }
  },

  settings: {
    title: 'Настройки',
    open: (summary: string) => `Настройки: ${summary}`
  },

  theme: {
    groupLabel: 'Тема',
    light: 'Светлая',
    system: 'Как в системе',
    dark: 'Тёмная'
  },

  units: {
    temperature: 'Температура',
    windSpeed: 'Скорость ветра',
    precipitation: 'Осадки',
    pressure: 'Давление',
    windSpeedLabels: { ms: 'м/с', kmh: 'км/ч', mph: 'миль/ч' },
    precipitationLabels: { mm: 'мм', inch: 'дюйм' },
    metres: 'м',
    kilometres: 'км',
    miles: 'миль',
    pressureLabels: { hpa: 'гПа', mmhg: 'мм рт. ст.', inhg: 'дюйм рт. ст.' },
    hours: 'ч',
    minutes: 'мин',
    micrograms: 'мкг/м³',
    grains: 'зёрен/м³'
  },

  time: {
    today: 'Сегодня',
    justNow: 'только что',
    minutesAgo: (minutes: number) => `${minutes} мин назад`,
    hoursAgo: (hours: number) => `${hours} ч назад`
  },

  temperature: {
    notAvailable: 'нет данных',
    spoken: (value: number, unit: TemperatureUnit) => {
      const amount = Math.abs(value);
      const degrees = plural(LOCALE, amount, { one: 'градус', few: 'градуса', other: 'градусов' });
      return `${value < 0 ? 'минус ' : ''}${amount} ${degrees} по ${TEMPERATURE_UNIT_NAMES[unit]}`;
    }
  },

  compass: [
    'С',
    'ССВ',
    'СВ',
    'ВСВ',
    'В',
    'ВЮВ',
    'ЮВ',
    'ЮЮВ',
    'Ю',
    'ЮЮЗ',
    'ЮЗ',
    'ЗЮЗ',
    'З',
    'ЗСЗ',
    'СЗ',
    'ССЗ'
  ],

  weatherCodes: {
    0: 'Ясно',
    1: 'Преимущественно ясно',
    2: 'Переменная облачность',
    3: 'Пасмурно',
    45: 'Туман',
    48: 'Туман с изморозью',
    51: 'Слабая морось',
    53: 'Морось',
    55: 'Сильная морось',
    56: 'Слабая ледяная морось',
    57: 'Ледяная морось',
    61: 'Небольшой дождь',
    63: 'Дождь',
    65: 'Сильный дождь',
    66: 'Небольшой ледяной дождь',
    67: 'Ледяной дождь',
    71: 'Небольшой снег',
    73: 'Снег',
    75: 'Сильный снег',
    77: 'Снежная крупа',
    80: 'Небольшой ливень',
    81: 'Ливень',
    82: 'Сильный ливень',
    85: 'Небольшой снегопад',
    86: 'Сильный снегопад',
    95: 'Гроза',
    96: 'Гроза с небольшим градом',
    99: 'Гроза с сильным градом'
  },
  unknownWeather: 'Нет данных',

  levels: {
    uv: {
      low: 'Низкий',
      moderate: 'Умеренный',
      high: 'Высокий',
      veryHigh: 'Очень высокий',
      extreme: 'Экстремальный'
    },
    aqi: {
      good: 'Хорошее',
      fair: 'Приемлемое',
      moderate: 'Умеренное',
      poor: 'Плохое',
      veryPoor: 'Очень плохое',
      extremelyPoor: 'Крайне плохое',
      unhealthyForSensitive: 'Вредно для чувствительных групп',
      unhealthy: 'Вредное',
      veryUnhealthy: 'Очень вредное',
      hazardous: 'Опасное'
    },
    pollen: { low: 'Низкий', moderate: 'Умеренный', high: 'Высокий' }
  },

  pollenTypes: {
    alder: 'Ольха',
    birch: 'Берёза',
    olive: 'Олива',
    grass: 'Злаки',
    mugwort: 'Полынь',
    ragweed: 'Амброзия'
  },

  pressureTrend: { steady: 'не меняется', rising: 'растёт', falling: 'падает' },

  outlook: {
    kinds: { rain: 'Дождь', snow: 'Снег', storm: 'Гроза' },
    until: (kind: string, time: string) => `${kind} до ${time}`,
    allDay: (kind: string) => `${kind} ближайшие сутки`,
    soon: (kind: string) => `${kind} скоро начнётся`,
    starts: (kind: string, time: string) => `${kind} с ${time}`,
    dryToday: 'Сегодня без осадков',
    dryUntil: (weekday: number) => `Осадков не ждём до ${WEEKDAYS_GENITIVE[weekday] ?? ''}`,
    dryWeek: 'Осадков не ждём всю неделю',
    dryHours: 'Без осадков',
    possibleHours: 'Возможны осадки'
  },

  advice: {
    title: 'Совет',
    clothing: {
      freezing: 'Оденьтесь очень тепло',
      cold: 'Наденьте тёплую куртку',
      cool: 'Наденьте куртку',
      mild: 'Возьмите лёгкую кофту',
      warm: 'Можно одеться легко',
      hot: 'Оденьтесь легко и пейте воду'
    },
    hints: {
      storm: 'Сегодня гроза, лучше побыть дома',
      ice: 'Ледяной дождь, на улице скользко',
      wind: 'Сильный ветер, осторожнее на улице',
      umbrella: 'Возьмите зонт',
      snow: 'Сегодня ждём снег',
      uv: 'Сильное солнце, нужен крем от загара',
      sunnyCold: 'Солнечно, но холодно',
      sunny: 'Солнечно, зонт не понадобится',
      noUmbrella: 'Зонт сегодня не понадобится'
    }
  },

  outside: {
    today: (time: string) => `Лучшее время для прогулки: ${time}`,
    tomorrow: (time: string) => `Лучше погулять завтра: ${time}`,
    now: (until: string) => `Лучшее время для прогулки: сейчас, до ${until}`,
    none: {
      today: 'Сегодня не лучший день для прогулки',
      tomorrow: 'Завтра не лучший день для прогулки'
    }
  },

  current: {
    yourLocation: 'Ваше местоположение',
    localTime: 'местное время',
    conditionsAsOf: (time: string) => `Данные на ${time}`,
    forecastFor: (time: string) => `Прогноз на ${time}`,
    updated: (ago: string) => `обновлено ${ago}`,
    offline: (ago: string) => `офлайн, последняя проверка ${ago}`,
    updating: 'обновление…',
    refreshFailed: (ago: string) => `не удалось обновить, последняя проверка ${ago}`,
    refresh: 'Обновить',
    details: 'Подробности',
    feelsLike: (temperature: string) => `Ощущается как ${temperature}`,
    wind: 'Ветер',
    gusts: (speed: string) => `порывы ${speed}`,
    humidity: 'Влажность',
    dewPoint: (temperature: string) => `точка росы ${temperature}`,
    pressure: 'Давление',
    visibility: 'Видимость',
    cloudCover: (percent: string) => `облачность ${percent}`,
    uvIndex: 'УФ-индекс'
  },

  hourly: {
    title: (hours: number) =>
      `${hours} ${plural(LOCALE, hours, { one: 'час', few: 'часа', other: 'часов' })}`,
    scrollHint: (title: string) => `${title}, прокрутите по горизонтали, чтобы увидеть больше`,
    now: 'Сейчас'
  },

  daily: {
    title: days,
    showDays: (count: number) => `Показать ${days(count)}`,
    summaryTomorrow: (city: string | undefined, text: string, low: string, high: string) =>
      `${city ? `${city}, завтра` : 'Завтра'}: ${text}, от ${low} до ${high}.`,
    summaryWarmest: (count: number, date: string, high: string) =>
      `Ближайшие ${days(count)}: теплее всего ${date}, до ${high}`,
    summaryWet: (count: number) =>
      count === 0 ? 'осадков не ждём' : `дней с вероятными осадками: ${count}`,
    high: (temperature: string) => `Днём до ${temperature},`,
    low: (temperature: string) => `ночью до ${temperature}`,
    precipitationChance: (percent: string) => `вероятность осадков ${percent}`,
    hours: 'Каждые 3 часа',
    dry: (label: string) => `${label}, без осадков`,
    parts: { night: 'ночью', morning: 'утром', afternoon: 'днём', evening: 'вечером' },
    wet: (kind: string, ...parts: string[]) => `${kind} ${joinAnd(parts)}`,
    wetAllDay: (kind: string) => `${kind} весь день`,
    dryByEvening: (text: string) => `${text}, к вечеру сухо`,
    nightLow: (label: string, temperature: string) => `${label}, ночью ${temperature}`,
    feelsLike: 'Ощущается',
    range: (low: string, high: string) => `от ${low} до ${high}`,
    humidity: 'Влажность',
    precipitation: 'Осадки',
    wind: 'Ветер',
    gusts: 'Порывы',
    upTo: (value: string) => `до ${value}`,
    uvIndex: 'УФ-индекс',
    sunrise: 'Восход',
    sunset: 'Закат'
  },

  airQuality: {
    title: 'Воздух',
    loading: 'Загрузка данных о качестве воздуха…',
    unavailable: 'Данные о качестве воздуха сейчас недоступны.',
    usScale: 'Индекс США',
    europeanScale: 'Европейский индекс',
    ozone: 'Озон',
    pollen: 'Пыльца',
    noPollen: 'Сейчас нет',
    advice: {
      fine: 'Можно гулять и заниматься спортом',
      sensitive: 'При астме и аллергии берегите себя',
      less: 'Сократите занятия спортом на улице',
      stayIn: 'Лучше побыть дома и закрыть окна'
    }
  },

  sun: {
    title: 'Солнце',
    sunrise: 'Восход',
    sunset: 'Закат'
  },

  usual: {
    difference: degrees =>
      `На ${Math.abs(degrees)}° ${degrees > 0 ? 'теплее' : 'холоднее'} обычного`
  },

  rainMap: {
    title: 'Карта осадков',
    unavailable: 'Карта сейчас недоступна.'
  },

  geomagnetic: {
    title: 'Магнитные бури',
    note: 'Индекс Kp, NOAA',
    loading: 'Загрузка данных о магнитном поле…',
    unavailable: 'Данные о магнитном поле сейчас недоступны.',
    quiet: 'Спокойно',
    active: 'Неспокойно',
    storm: (scale: number) => `Буря G${scale}`,
    about: {
      quiet: 'Магнитной бури нет',
      active: 'Активность повышена, но бури нет',
      storm: {
        1: 'Слабая буря, возможны полярные сияния в высоких широтах',
        2: 'Умеренная буря, возможны полярные сияния в высоких широтах',
        3: 'Сильная буря, полярные сияния возможны и в средних широтах',
        4: 'Очень сильная буря, полярные сияния возможны и в средних широтах',
        5: 'Экстремальная буря, полярные сияния возможны далеко от полюсов'
      }
    },
    forecast: 'Максимум по дням'
  },

  forecast: {
    loading: 'Загрузка прогноза…',
    offline: 'Прогноз загрузится, как только появится подключение к интернету.',
    loadFailed: 'Не удалось загрузить прогноз',
    otherCity: 'Найти другой город'
  },

  errors: {
    generic: 'Произошла непредвиденная ошибка. Попробуйте ещё раз.',
    busy: 'Сервис погоды сейчас перегружен. Подождите минуту и попробуйте снова.',
    serverDown: 'Сервис погоды временно недоступен. Попробуйте позже.',
    badRequest: 'Сервис погоды не смог обработать этот запрос.',
    network:
      'Не удалось связаться с сервисом погоды. Проверьте подключение к интернету и попробуйте снова.',
    invalidResponse: 'Сервис погоды вернул неожиданные данные. Попробуйте позже.',
    moduleLoad:
      'Не удалось загрузить эту страницу. Проверьте подключение к интернету и попробуйте снова.'
  },

  geolocation: {
    denied: 'Доступ к местоположению запрещён',
    unavailable: 'Не удалось определить ваше местоположение',
    timeout: 'Определение местоположения заняло слишком много времени',
    unsupported: 'Этот браузер не поддерживает геолокацию'
  },

  home: {
    meta: {
      title: 'Погода в вашем местоположении',
      description:
        'Текущая погода, почасовой прогноз и прогноз на 14 дней, качество воздуха и пыльца там, где вы находитесь.'
    },
    heading: 'Погода в вашем местоположении',
    detecting: 'Определяем ваше местоположение…',
    fallback: (city: string) => `Показываем погоду для города ${city}.`,
    chosenBy: {
      timeZone: (city: string) => `${city}: город выбран по вашему часовому поясу`,
      favorite: (city: string) => `${city}: первый из ваших избранных городов`,
      default: (city: string) => `Показываем погоду для города ${city}`
    },
    whyLocation:
      'Местоположение нужно только для прогноза: округляем его примерно до 1 км и не храним у себя.',
    findMyLocation: 'Определить моё место',
    locating: 'Определяем…',
    locationHelp: {
      open: 'Как включить',
      browser: {
        iosSafari:
          'Нажмите кнопку меню страницы в адресной строке, откройте «Настройки веб-сайта» и для геопозиции выберите «Разрешить».',
        ios: 'Откройте Настройки iPhone или iPad, найдите свой браузер в списке приложений и разрешите геопозицию.',
        android:
          'Нажмите значок слева от адреса сайта, откройте «Разрешения» и разрешите доступ к местоположению.',
        macSafari:
          'В меню Safari выберите настройки для этого веб-сайта и для геопозиции установите «Разрешить».',
        firefox:
          'Нажмите перечёркнутый значок местоположения слева от адреса сайта и уберите запрет.',
        desktop: 'Нажмите значок слева от адреса сайта и включите доступ к местоположению.'
      },
      device:
        'Если не помогло, проверьте в настройках устройства, разрешено ли браузеру определять местоположение.',
      after: 'Ваш город появится сам. Если нет, перезагрузите страницу.'
    },
    searchForCity: 'Найти свой город'
  },

  search: {
    meta: {
      title: 'Поиск городов',
      description:
        'Найдите любой город мира и посмотрите текущую погоду, почасовой прогноз и прогноз на 14 дней.'
    },
    title: 'Погода в любом городе мира',
    inputLabel: 'Поиск города',
    placeholder: 'Найти город',
    open: 'Поиск',
    clear: 'Очистить текст',
    cancel: 'Отмена',
    myLocation: 'Моё местоположение',
    results: 'Города',
    offline: { title: 'Нет интернета', text: 'Для поиска городов нужен интернет.' },
    unavailable: { title: 'Поиск недоступен', text: 'Попробуйте ещё раз.' },
    searching: 'Поиск…',
    noResultsTitle: 'Город не найден',
    noResults: (query: string) => `По запросу «${query}» города не найдены.`
  },

  city: {
    metaTitle: 'Прогноз для города',
    metaDescription:
      'Текущая погода, почасовой прогноз и прогноз на 14 дней для любого города мира.',
    weatherIn: (city: string) => `Погода: ${city}`,
    pageTitle: (city: string) => `${city}: погода на завтра и 14 дней`,
    placeDescription: (count: number, place: string) =>
      `${place}: погода сейчас, на завтра и на ${days(count)}, прогноз по часам, качество воздуха и пыльца.`,
    heading: 'Прогноз погоды',
    notFound: 'Город не найден',
    unknown: 'Неизвестный город',
    invalidLink: 'Эта ссылка не ведёт ни на один город.',
    backToSearch: 'Вернуться к поиску',
    offline: 'Город загрузится, как только появится подключение к интернету.',
    loading: 'Загрузка города…',
    loadFailed: 'Не удалось загрузить город',
    notFoundMessage: 'Мы не нашли этот город. Проверьте ссылку или поищите снова.'
  },

  places: {
    share: 'Поделиться',
    linkCopied: 'Ссылка скопирована',
    linkCopyFailed: 'Не удалось скопировать ссылку',
    popular: 'Популярные города',
    favoriteCities: 'Избранные города',
    recent: 'Недавно просмотренные',
    clear: 'Очистить',
    edit: 'Изменить',
    undo: 'Вернуть',
    removed: (city: string) => `Город удалён из избранного: ${city}`,
    full: (count: number) =>
      `У вас уже максимум избранных городов: ${count}. Чтобы добавить новый, удалите один из них в поиске.`,
    moveUp: (city: string) => `Переместить ${city} выше`,
    moveDown: (city: string) => `Переместить ${city} ниже`,
    remove: (city: string) => `Удалить ${city} из избранного`,
    favorite: 'Избранное'
  },

  offlineNotice: {
    title: 'Нет подключения к интернету',
    text: 'Показаны последние загруженные данные. Они обновятся, когда связь восстановится.'
  },

  install: {
    action: 'Установить приложение',
    title: 'Установите Skyhood',
    text: 'Открывается в одно касание, даже без интернета.',
    confirm: 'Установить',
    close: 'Закрыть',
    steps: [
      'Нажмите «Поделиться» в меню браузера',
      'Выберите «На экран „Домой“»',
      'Нажмите «Добавить»'
    ]
  },

  updatePrompt: {
    text: 'Доступна новая версия приложения.',
    reload: 'Обновить',
    later: 'Позже'
  }
};
