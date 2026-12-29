import type { Messages } from './en';
import { plural } from './plural';

export const ru: Messages = {
  admin: 'Admin',
  skipToContent: 'Перейти к содержимому',
  sections: 'Разделы',
  nav: {
    overview: 'Обзор',
    reports: 'Жалобы',
    sections: 'Разделы форума',
    users: 'Пользователи',
    news: 'Новости',
    newsSections: 'Разделы новостей',
    messages: 'Сообщения',
    newsletter: 'Рассылка',
    log: 'Журнал действий'
  },
  roles: { moderator: 'Модератор', admin: 'Админ' },
  withSecondFactor: 'вход с 2FA',
  signOut: 'Выйти',
  accountMenu: 'Меню аккаунта',
  theme: { legend: 'Тема', light: 'Светлая', dark: 'Тёмная', system: 'Системная' },
  signIn: {
    title: 'Вход для команды',
    lead: 'Панель открывается только модераторам и админам. После Google понадобится код из приложения-аутентификатора.',
    google: 'Продолжить с Google',
    failed: 'Не удалось войти. Попробуйте ещё раз.'
  },
  mfa: {
    setupTitle: 'Настройте двухфакторный вход',
    setupLead:
      'Команда входит со вторым фактором. Установите приложение-аутентификатор, например Google Authenticator, 1Password или Aegis, и добавьте в него Skyhood.',
    start: 'Показать QR-код',
    qr: 'QR-код для приложения-аутентификатора',
    secret: 'Или введите этот ключ вручную',
    verifyTitle: 'Введите код',
    verifyLead: 'Откройте приложение-аутентификатор и введите 6-значный код для Skyhood.',
    code: 'Код',
    codeHint: '6 цифр',
    confirm: 'Подтвердить',
    wrongCode: 'Этот код не подошёл. Проверьте время на телефоне и попробуйте следующий код.',
    failed: 'Что-то пошло не так. Попробуйте ещё раз.'
  },
  noAccess: {
    title: 'Нет доступа',
    lead: 'Этот аккаунт не является активным модератором или админом. Выйдите и используйте аккаунт команды или попросите админа о роли.'
  },
  reports: {
    newBadge: (count: number) =>
      plural('ru', count, {
        one: `, ${count} новая`,
        few: `, ${count} новые`,
        many: `, ${count} новых`,
        other: `, ${count} новой`
      }),
    lead: 'Новые сверху. Вы видите причину, пояснение и только тот текст с форума, на который пожаловались. Чаты не хранятся.',
    tabsLabel: 'Состояние жалоб',
    tabs: { new: 'Новые', in_progress: 'В работе', closed: 'Закрытые' },
    columns: { person: 'На кого', reason: 'Причина', count: 'Жалоб', when: 'Когда' },
    empty: {
      new: 'Новых жалоб нет.',
      in_progress: 'Сейчас никто не работает с жалобами.',
      closed: 'Закрытых жалоб пока нет.'
    },
    choose: 'Выберите человека, чтобы увидеть жалобы и принять решение.',
    reasons: {
      spam: 'Спам или реклама',
      harassment: 'Оскорбления',
      impersonation: 'Выдаёт себя за другого',
      inappropriate: 'Оскорбительное имя или текст',
      other: 'Другое'
    },
    reportCount: (count: number) =>
      plural('ru', count, {
        one: `${count} жалоба`,
        few: `${count} жалобы`,
        many: `${count} жалоб`,
        other: `${count} жалобы`
      }),
    accountSince: (date: string) => `аккаунт с ${date}`,
    deletedAccount: 'Удалённый аккаунт',
    notesTitle: 'Пояснения авторов жалоб',
    noNote: 'Без пояснения.',
    noEvidence:
      'В жалобах на человека нет переписки: чаты никто не хранит. Решайте по профилю и пояснениям.',
    contentTitle: 'На что пожаловались, как оно было тогда',
    showAgain: 'Показать снова',
    shownAgain: 'Снова показано.',
    decisionTitle: 'Решение',
    decisions: {
      no_violation: 'Без нарушений',
      hide_content: 'Скрыть написанное',
      hide_name: 'Скрыть имя',
      suspend: 'Приостановить',
      ban: 'Заблокировать'
    },
    daysTitle: 'На сколько',
    days: (count: number) =>
      plural('ru', count, {
        one: `${count} день`,
        few: `${count} дня`,
        many: `${count} дней`,
        other: `${count} дня`
      }),
    reasonLabel: 'Причина для журнала',
    reasonHint: 'Человек её не видит. Другие сотрудники видят.',
    apply: 'Применить',
    take: 'Взять в работу',
    takenBy: (name: string) => `Этими жалобами занимается ${name}.`,
    takenByYou: 'Этими жалобами занимаетесь вы.',
    notYourRank:
      'Жалобы на модератора или админа рассматривает только админ, а жалобы на себя — никто.',
    closedBy: (decision: string, name: string, date: string) => `${decision} · ${name} · ${date}`,
    loadFailed: 'Жалобы не загрузились. Обновите страницу через минуту.'
  },
  users: {
    lead: 'Найдите человека по нику или имени и действуйте в отношении его аккаунта.',
    search: 'Ник или имя',
    searchButton: 'Найти',
    results: 'Найденные люди',
    noResults: (query: string) => `По запросу «${query}» никого не нашлось.`,
    roleNames: { user: 'Пользователь', moderator: 'Модератор', admin: 'Админ' },
    status: {
      active: 'Активен',
      suspendedUntil: (date: string) => `Приостановлен до ${date}`,
      banned: 'Заблокирован'
    },
    emailAdminsOnly: 'почту видят только админы',
    statusTitle: 'Статус',
    counters: { reportsAbout: 'Жалоб на него', reportsBy: 'Его жалоб', friends: 'Друзей' },
    actions: {
      lift: 'Снять ограничение',
      hide_name: 'Скрыть имя',
      ban: 'Заблокировать навсегда',
      delete: 'Удалить аккаунт'
    },
    confirm: {
      lift: (name: string) => `Снять ограничение с ${name}?`,
      hide_name: (name: string) => `Скрыть имя ${name}?`,
      ban: (name: string) => `Заблокировать ${name} навсегда?`,
      delete: (name: string) => `Удалить аккаунт ${name}?`
    },
    effects: {
      lift: 'Человек сразу снова сможет пользоваться аккаунтом.',
      hide_name: 'Имя будет удалено. Человек сможет выбрать новое.',
      ban: 'Человек больше не сможет пользоваться аккаунтом или удалить его. Команда сможет снять блокировку позже.',
      delete:
        'Профиль и всё, что с ним связано, будут удалены сразу. Это нельзя отменить. Журнал сохранит решение.'
    },
    cancel: 'Отмена',
    logTitle: 'Журнал',
    logLead: 'Записи нельзя изменить или удалить из панели.',
    accountCreated: 'Аккаунт создан',
    system: 'Система',
    deletedStaff: 'Удалённый аккаунт',
    longerStays: (label: string) => `${label} (осталась более долгая приостановка)`,
    logActions: {
      take_reports: (count: number) =>
        plural('ru', count, {
          one: `Взята ${count} жалоба`,
          few: `Взяты ${count} жалобы`,
          many: `Взято ${count} жалоб`,
          other: `Взято ${count} жалобы`
        }),
      close_reports: (decision: string) => `Жалобы закрыты: ${decision}`,
      suspend: (days: number) =>
        plural('ru', days, {
          one: `Приостановлен на ${days} день`,
          few: `Приостановлен на ${days} дня`,
          many: `Приостановлен на ${days} дней`,
          other: `Приостановлен на ${days} дня`
        }),
      ban: 'Заблокирован',
      lift: 'Ограничение снято',
      hide_name: 'Имя скрыто',
      set_role: (role: string) => `Роль изменена: ${role}`,
      delete_account: 'Аккаунт удалён',
      show_content: 'Скрытый текст форума показан снова',
      hide_news: (title: string) => `Новость скрыта: ${title}`,
      unhide_news: (title: string) => `Новость возвращена: ${title}`,
      pin_news: (title: string) => `Новость закреплена: ${title}`,
      unpin_news: (title: string) => `Новость откреплена: ${title}`,
      open_section: (title: string) => `Открыт раздел: ${title}`,
      rename_section: (title: string) => `Переименован раздел: ${title}`,
      close_section: (title: string) => `Закрыт раздел: ${title}`,
      reopen_section: (title: string) => `Снова открыт раздел: ${title}`,
      decline_section: (title: string) => `Отклонён раздел: ${title}`,
      open_news_section: (title: string) => `Открыт раздел новостей: ${title}`,
      rename_news_section: (title: string) => `Переименован раздел новостей: ${title}`,
      close_news_section: (title: string) => `Закрыт раздел новостей: ${title}`,
      reopen_news_section: (title: string) => `Снова открыт раздел новостей: ${title}`,
      publish_post: (title: string) => `Опубликована новость: ${title}`,
      edit_post: (title: string) => `Изменена новость: ${title}`,
      remove_post: (title: string) => `Удалена новость: ${title}`,
      add_feed: (title: string) => `Добавлена лента: ${title}`,
      remove_feed: (title: string) => `Удалена лента: ${title}`
    },
    roleTitle: 'Роль',
    roleLead: 'Роли меняют только админы. Модератор не может действовать против админа.',
    roleSave: 'Изменить роль',
    profileTitle: 'Профиль',
    nameLabel: 'Имя',
    noName: 'Без имени',
    visibilityLabel: 'Кто видит профиль',
    visibility: { everyone: 'Все', friends: 'Друзья', nobody: 'Никто' },
    lastSignIn: 'Последний вход',
    never: 'Ещё не было',
    emailLabel: 'Почта',
    notFound: 'Такого аккаунта нет или он удалён.',
    loadFailed: 'Данные человека не загрузились. Обновите страницу через минуту.',
    back: 'Все пользователи',
    openCard: 'Открыть карточку пользователя'
  },
  news: {
    lead: 'События, которые сейчас видят люди на странице новостей. Решение появится на сайте примерно через 15 минут, а когда посетителей мало, может понадобиться до 75 минут.',
    currentTitle: 'Сейчас на странице',
    currentLead: 'Сначала закреплённые, потом крупные и новые. Закрепить можно не больше 3.',
    oldPinsTitle: 'Закреплены, но их нет в списке выше',
    oldPinsLead: 'Они тоже занимают места: закрепить можно не больше 3.',
    hiddenTitle: 'Скрытые',
    hiddenLead: 'Их нет на сайте. Причину видят только сотрудники.',
    noHidden: 'Скрытых событий нет.',
    noEvents: 'Сейчас на странице новостей нет событий.',
    feedFailed: 'Новости с сайта не загрузились. Обновите страницу через минуту.',
    notConfigured: 'Задайте SKYHOOD_WEB_URL с адресом приложения погоды, чтобы видеть его новости.',
    decisionsFailed: 'Решения не загрузились. Обновите страницу через минуту.',
    types: {
      earthquake: 'Землетрясение',
      storm: 'Шторм',
      flood: 'Наводнение',
      wildfire: 'Лесной пожар',
      volcano: 'Вулкан'
    },
    major: 'Крупное',
    pinned: 'Закреплено',
    hiddenSoon: 'Скрыто, скоро пропадёт с сайта',
    source: 'Источник',
    decidedBy: (who: string, when: string) => `${who} · ${when}`,
    actions: { pin: 'Закрепить', hide: 'Скрыть', unpin: 'Открепить', unhide: 'Вернуть' },
    confirm: {
      pin: (title: string) => `Закрепить «${title}»?`,
      hide: (title: string) => `Скрыть «${title}»?`,
      unpin: (title: string) => `Открепить «${title}»?`,
      unhide: (title: string) => `Вернуть «${title}»?`
    },
    effects: {
      pin: 'Событие скоро поднимется наверх страницы новостей.',
      hide: 'Событие скоро пропадёт со страницы новостей. Его можно вернуть.',
      unpin: 'Событие скоро займёт своё обычное место.',
      unhide: 'Событие скоро вернётся на страницу новостей, если источник ещё его отдаёт.'
    }
  },
  overview: {
    lead: 'Только итоги, ничего об отдельных людях. Обновляется каждый раз, когда вы открываете страницу.',
    loadFailed: 'Обзор не загрузился. Обновите страницу через минуту.',
    accounts: 'Аккаунты',
    accountsNew: (week: string, month: string) => `+${week} за 7 дней · +${month} за 30`,
    active: 'Активные',
    activeSub: (week: string) => `входили за 30 дней · ${week} за 7`,
    reports: 'Жалобы',
    reportsSub: (fresh: string, taken: string) => `новых: ${fresh} · в работе: ${taken}`,
    restricted: 'Ограничены',
    restrictedSub: 'сейчас приостановлены или заблокированы',
    messages: 'Сообщения',
    messagesSub: 'новые, ждут прочтения',
    signupsTitle: 'Регистрации по дням',
    signupsLead: 'Последние 30 дней, UTC.',
    signupsDay: (day: string, count: string) => `${day}: ${count}`,
    open: 'Открыть'
  },
  forumSections: {
    lead: 'Люди предлагают разделы, а решает администратор. Раздел появляется на форуме после открытия.',
    adminsOnly: 'О разделах решают только администраторы.',
    tabsLabel: 'Разделы по состоянию',
    tabs: { new: 'Новые', open: 'На форуме', declined: 'Отклонённые' },
    newCount: (count: number) =>
      plural('ru', count, {
        one: `${count} новое предложение`,
        few: `${count} новых предложения`,
        other: `${count} новых предложений`
      }),
    empty: { new: 'Новых предложений нет.', declined: 'Отклонённых нет.' },
    loadFailed: 'Разделы не загрузились. Перезагрузите страницу через минуту.',
    same: (count: number) => `Просят о том же: ещё ${count}`,
    names: { en: 'Название по-английски', uk: 'Название по-украински', ru: 'Название по-русски' },
    answer: 'Ответ автору, если отклоняете',
    answerHint: 'Автор увидит его среди своих тем.',
    answered: 'Ответ',
    open: 'Открыть раздел',
    decline: 'Отклонить',
    threads: (count: number) => `Тем: ${count}`,
    closed: 'Закрыт',
    add: 'Новый раздел',
    rename: 'Переименовать',
    renameTitle: (name: string) => `Переименовать «${name}»`,
    save: 'Сохранить',
    actions: { close: 'Закрыть', reopen: 'Открыть снова' },
    confirm: {
      close: (name: string) => `Закрыть «${name}»?`,
      reopen: (name: string) => `Снова открыть «${name}»?`
    },
    effects: {
      close: 'Начать там новую тему будет нельзя. Те, что есть, можно будет читать.',
      reopen: 'Раздел снова будет на форуме, и в нём можно будет писать.'
    }
  },
  newsSections: {
    lead: 'Добавленное здесь появляется на странице новостей за 15 минут, для всех. Пустой раздел не показывается.',
    postTitle: 'Заголовок',
    postBody: 'Текст',
    postUrl: 'Ссылка, если есть',
    write: 'Написать новость',
    publish: 'Опубликовать',
    edit: 'Изменить',
    editTitle: 'Изменить новость',
    save: 'Сохранить',
    remove: 'Удалить',
    removePostEffect: 'Новость исчезнет с сайта, вернуть её нельзя.',
    removeFeedEffect: 'Заголовки этого сайта исчезнут со страницы новостей.',
    emptySection: 'Здесь пока ничего нет.',
    addFeed: 'Добавить сайт',
    feedLead: 'На странице новостей будут только заголовки со ссылками на сайт.',
    feedName: 'Название сайта',
    feedUrl: 'Адрес его ленты RSS или Atom',
    feedTerms: 'Страница с его условиями',
    feedTermsHint: 'Сначала прочитайте их: сайт должен разрешать показ своих заголовков.',
    terms: 'Условия',
    broken: 'Не отвечает',
    writeTitle: (name: string) => `Новость в разделе «${name}»`,
    removeTitle: (name: string) => `Удалить «${name}»?`,
    effects: {
      close: 'Раздел и его новости исчезнут со страницы новостей.',
      reopen: 'Раздел и его новости снова будут на странице новостей.'
    }
  },
  inbox: {
    lead: 'Отзывы и идеи из форм на сайте. Видят только админы. Сообщение удаляется через 90 дней после получения, если его не сохранить.',
    adminsOnly: 'Сообщения читают только админы: в них есть адреса почты.',
    tabsLabel: 'Сообщения по статусу',
    pagesLabel: 'Страницы сообщений',
    tabs: { new: 'Новые', read: 'Прочитанные', archived: 'Архив' },
    newCount: (count: number) =>
      plural('ru', count, {
        one: `${count} новое сообщение`,
        few: `${count} новых сообщения`,
        many: `${count} новых сообщений`,
        other: `${count} нового сообщения`
      }),
    empty: {
      new: 'Новых сообщений нет.',
      read: 'Прочитанных сообщений нет.',
      archived: 'Архив пуст.'
    },
    loadFailed: 'Сообщения не загрузились. Обновите страницу через минуту.',
    kinds: { feedback: 'Отзыв', idea: 'Идея' },
    ratings: {
      'very-good': 'Очень хорошо',
      good: 'Хорошо',
      bad: 'Плохо',
      'very-bad': 'Очень плохо'
    },
    kept: 'Сохранено',
    keptUntilDeleted: 'Хранится, пока вы не удалите',
    deletedOn: (date: string) => `Удалится ${date}`,
    noText: 'Без текста, только оценка.',
    reply: 'Ответить',
    intents: {
      read: 'Прочитано',
      unread: 'Непрочитанное',
      archive: 'В архив',
      restore: 'К прочитанным',
      keep: 'Сохранить',
      unkeep: 'Не сохранять',
      delete: 'Удалить'
    },
    deleteTitle: (name: string) => `Удалить сообщение от ${name}?`,
    deleteEffect: 'Оно удалится сразу, вернуть его нельзя. Уведомление в почте останется.'
  },
  log: {
    lead: 'Все решения модераторов и админов, новые сверху. Из панели записи нельзя изменить или удалить. Время и дни — по Киеву.',
    filters: 'Фильтры',
    staff: 'Сотрудник',
    person: 'Человек',
    personHint: 'Ник',
    action: 'Действие',
    from: 'С',
    to: 'По',
    all: 'Все',
    show: 'Показать',
    reset: 'Сбросить',
    actionNames: {
      close_reports: 'Жалобы закрыты',
      take_reports: 'Жалобы взяты',
      suspend: 'Приостановка',
      ban: 'Блокировка',
      lift: 'Ограничение снято',
      hide_name: 'Имя скрыто',
      set_role: 'Роль изменена',
      delete_account: 'Аккаунт удалён',
      show_content: 'Текст форума показан снова',
      hide_news: 'Новость скрыта',
      unhide_news: 'Новость возвращена',
      pin_news: 'Новость закреплена',
      unpin_news: 'Новость откреплена',
      open_section: 'Раздел открыт',
      rename_section: 'Раздел переименован',
      close_section: 'Раздел закрыт',
      reopen_section: 'Раздел снова открыт',
      decline_section: 'Раздел отклонён',
      open_news_section: 'Раздел новостей открыт',
      rename_news_section: 'Раздел новостей переименован',
      close_news_section: 'Раздел новостей закрыт',
      reopen_news_section: 'Раздел новостей снова открыт',
      publish_post: 'Новость опубликована',
      edit_post: 'Новость изменена',
      remove_post: 'Новость удалена',
      add_feed: 'Лента добавлена',
      remove_feed: 'Лента удалена'
    },
    columns: {
      when: 'Когда',
      action: 'Действие',
      staff: 'Сотрудник',
      person: 'Человек',
      reason: 'Причина'
    },
    noReason: 'Без причины',
    empty: 'По этим фильтрам записей нет.',
    personUnknown: (username: string) => `Ни у кого нет ника @${username}.`,
    older: 'Раньше',
    newest: 'Самые новые',
    allOfPerson: 'Весь журнал об этом человеке',
    loadFailed: 'Журнал не загрузился. Обновите страницу через минуту.'
  },
  newsletter: {
    lead: 'Новости по почте для тех, кто включил их на странице аккаунта. Пишется на трёх языках, каждый получает на своём.',
    adminsOnly: 'Писать рассылки могут только админы.',
    loadFailed: 'Рассылки не загрузились. Обновите страницу.',
    subscribers: count => `Подписчиков сейчас: ${count}`,
    startEffect: count =>
      `Письмо получат все, кто согласился (сейчас: ${count}), до 50 в день. Остановить или отменить это нельзя.`,
    sentTitle: 'Отправленные',
    progress: (sent, recipients) => `отправлено ${sent} из ${recipients}`,
    form: {
      title: 'Черновик',
      languages: { en: 'Английский', uk: 'Украинский', ru: 'Русский' },
      subject: 'Тема',
      body: 'Текст',
      bodyHint: 'Пустая строка начинает новый абзац. Адреса с https:// становятся ссылками.',
      intents: {
        save: 'Сохранить черновик',
        test: 'Сохранить и отправить мне пробное',
        start: 'Отправить всем'
      },
      done: {
        save: 'Черновик сохранён.',
        test: 'Три письма, по одному на каждом языке, уже в пути к вам.'
      },
      startTitle: 'Отправить всем?'
    }
  },
  actionErrors: {
    not_staff: 'У вашего сеанса больше нет доступа сотрудника. Войдите снова.',
    second_factor_required: 'Войдите снова с приложением аутентификации.',
    not_yourself: 'Нельзя действовать в отношении себя.',
    not_allowed:
      'В отношении модератора может действовать только админ, а в отношении другого админа — никто.',
    person_not_found: 'Этого аккаунта больше нет.',
    taken_by_someone_else:
      'Жалобами на этого человека уже занимается кто-то другой: смотрите «В работе».',
    already_banned:
      'Человек уже заблокирован навсегда. Чтобы приостановить аккаунт, сначала снимите блокировку.',
    no_reported_content: 'Нет текста, который можно скрыть. Обновите страницу.',
    not_found: 'Это уже не скрыто или удалено.',
    no_open_reports: 'Эти жалобы уже закрыты. Обновите страницу.',
    invalid_decision: 'Выберите решение.',
    invalid_days: 'Выберите, на сколько.',
    reason_required: 'Напишите причину для журнала.',
    reason_too_long: 'Причина слишком длинная: не больше 500 символов.',
    nothing_to_lift: 'Ограничения уже нет. Обновите страницу.',
    invalid_role: 'Выберите роль.',
    role_unchanged: 'У человека уже эта роль.',
    last_admin: 'Это последний админ. Сначала сделайте админом кого-то другого.',
    invalid_event: 'Это событие не удалось прочитать. Обновите страницу.',
    too_many_pinned: 'Закрепить можно не больше 3 событий. Сначала открепите одно.',
    no_decision: 'Этого решения уже нет. Обновите страницу.',
    message_not_found: 'Этого сообщения уже нет. Обновите страницу.',
    invalid_status: 'Не получилось. Обновите страницу.',
    invalid_newsletter: 'Заполните тему и текст на каждом языке.',
    test_first:
      'Сначала отправьте себе пробное письмо именно с этими текстами и дождитесь всех трёх.',
    no_subscribers: 'Новости ещё никто не включил.',
    invalid_section_names: 'Нужно название на каждом языке, от 2 до 40 символов.',
    section_exists: 'Раздел с одним из этих названий уже есть.',
    section_not_found: 'Этот раздел изменился. Перезагрузите страницу.',
    suggestion_not_found:
      'На это предложение уже ответили или его отозвали. Перезагрузите страницу.',
    invalid_post: 'Нужны заголовок и текст на каждом языке: до 120 и 600 символов.',
    invalid_link: 'Ссылка должна начинаться с https:// и вести на страницу.',
    invalid_feed: 'Название сайта должно быть от 2 до 40 символов.',
    post_not_found: 'Эта новость уже удалена. Перезагрузите страницу.',
    feed_not_found: 'Эта лента уже удалена. Перезагрузите страницу.',
    feed_exists: 'Эта лента уже добавлена.',
    too_many_feeds: 'Не больше 10 лент. Сначала удалите одну.',
    failed: 'Не получилось. Попробуйте через минуту.'
  }
};
