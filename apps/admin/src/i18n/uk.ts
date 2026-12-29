import type { Messages } from './en';
import { plural } from './plural';

export const uk: Messages = {
  admin: 'Admin',
  skipToContent: 'Перейти до вмісту',
  sections: 'Розділи',
  nav: {
    overview: 'Огляд',
    reports: 'Скарги',
    sections: 'Розділи форуму',
    users: 'Користувачі',
    news: 'Новини',
    newsSections: 'Розділи новин',
    messages: 'Повідомлення',
    newsletter: 'Розсилка',
    log: 'Журнал дій'
  },
  roles: { moderator: 'Модератор', admin: 'Адмін' },
  withSecondFactor: 'вхід з 2FA',
  signOut: 'Вийти',
  accountMenu: 'Меню акаунта',
  theme: { legend: 'Тема', light: 'Світла', dark: 'Темна', system: 'Системна' },
  signIn: {
    title: 'Вхід для команди',
    lead: 'Панель відкривається лише модераторам і адмінам. Після Google знадобиться код із застосунку-автентифікатора.',
    google: 'Продовжити з Google',
    failed: 'Не вдалося увійти. Спробуйте ще раз.'
  },
  mfa: {
    setupTitle: 'Налаштуйте двофакторний вхід',
    setupLead:
      'Команда входить із другим фактором. Встановіть застосунок-автентифікатор, наприклад Google Authenticator, 1Password або Aegis, і додайте до нього Skyhood.',
    start: 'Показати QR-код',
    qr: 'QR-код для застосунку-автентифікатора',
    secret: 'Або введіть цей ключ вручну',
    verifyTitle: 'Введіть код',
    verifyLead: 'Відкрийте застосунок-автентифікатор і введіть 6-значний код для Skyhood.',
    code: 'Код',
    codeHint: '6 цифр',
    confirm: 'Підтвердити',
    wrongCode: 'Цей код не підійшов. Перевірте час на телефоні й спробуйте наступний код.',
    failed: 'Щось пішло не так. Спробуйте ще раз.'
  },
  noAccess: {
    title: 'Немає доступу',
    lead: 'Цей акаунт не є активним модератором чи адміном. Вийдіть і скористайтеся акаунтом команди або попросіть адміна про роль.'
  },
  reports: {
    newBadge: (count: number) =>
      plural('uk', count, {
        one: `, ${count} нова`,
        few: `, ${count} нові`,
        many: `, ${count} нових`,
        other: `, ${count} нової`
      }),
    lead: 'Нові згори. Ви бачите причину, пояснення й лише той текст із форуму, на який поскаржилися. Чати не зберігаються.',
    tabsLabel: 'Стан скарг',
    tabs: { new: 'Нові', in_progress: 'У роботі', closed: 'Закриті' },
    columns: { person: 'На кого', reason: 'Причина', count: 'Скарг', when: 'Коли' },
    empty: {
      new: 'Нових скарг немає.',
      in_progress: 'Зараз ніхто не працює зі скаргами.',
      closed: 'Закритих скарг ще немає.'
    },
    choose: 'Виберіть людину, щоб побачити скарги й ухвалити рішення.',
    reasons: {
      spam: 'Спам або реклама',
      harassment: 'Образи',
      impersonation: 'Видає себе за іншого',
      inappropriate: 'Образливе ім’я або текст',
      other: 'Інше'
    },
    reportCount: (count: number) =>
      plural('uk', count, {
        one: `${count} скарга`,
        few: `${count} скарги`,
        many: `${count} скарг`,
        other: `${count} скарги`
      }),
    accountSince: (date: string) => `акаунт з ${date}`,
    deletedAccount: 'Видалений акаунт',
    notesTitle: 'Пояснення авторів скарг',
    noNote: 'Без пояснення.',
    noEvidence:
      'У скаргах на людину немає листування: чати ніхто не зберігає. Вирішуйте за профілем і поясненнями.',
    contentTitle: 'На що поскаржилися, як воно було тоді',
    showAgain: 'Показати знову',
    shownAgain: 'Знову показано.',
    decisionTitle: 'Рішення',
    decisions: {
      no_violation: 'Без порушень',
      hide_content: 'Приховати написане',
      hide_name: 'Сховати ім’я',
      suspend: 'Призупинити',
      ban: 'Заблокувати'
    },
    daysTitle: 'На скільки',
    days: (count: number) =>
      plural('uk', count, {
        one: `${count} день`,
        few: `${count} дні`,
        many: `${count} днів`,
        other: `${count} дня`
      }),
    reasonLabel: 'Причина для журналу',
    reasonHint: 'Людина її не бачить. Інші співробітники бачать.',
    apply: 'Застосувати',
    take: 'Взяти в роботу',
    takenBy: (name: string) => `Цими скаргами займається ${name}.`,
    takenByYou: 'Цими скаргами займаєтеся ви.',
    notYourRank: 'Скарги на модератора чи адміна розглядає лише адмін, а скарги на себе — ніхто.',
    closedBy: (decision: string, name: string, date: string) => `${decision} · ${name} · ${date}`,
    loadFailed: 'Скарги не завантажилися. Оновіть сторінку за хвилину.'
  },
  users: {
    lead: 'Знайдіть людину за ніком чи ім’ям і дійте щодо її акаунта.',
    search: 'Нік або ім’я',
    searchButton: 'Шукати',
    results: 'Знайдені люди',
    noResults: (query: string) => `За запитом «${query}» нікого не знайдено.`,
    roleNames: { user: 'Користувач', moderator: 'Модератор', admin: 'Адмін' },
    status: {
      active: 'Активний',
      suspendedUntil: (date: string) => `Призупинено до ${date}`,
      banned: 'Заблоковано'
    },
    emailAdminsOnly: 'пошту бачать лише адміни',
    statusTitle: 'Статус',
    counters: { reportsAbout: 'Скарг на нього', reportsBy: 'Його скарг', friends: 'Друзів' },
    actions: {
      lift: 'Зняти обмеження',
      hide_name: 'Сховати ім’я',
      ban: 'Заблокувати назавжди',
      delete: 'Видалити акаунт'
    },
    confirm: {
      lift: (name: string) => `Зняти обмеження з ${name}?`,
      hide_name: (name: string) => `Сховати ім’я ${name}?`,
      ban: (name: string) => `Заблокувати ${name} назавжди?`,
      delete: (name: string) => `Видалити акаунт ${name}?`
    },
    effects: {
      lift: 'Людина знову зможе користуватися акаунтом одразу.',
      hide_name: 'Ім’я буде видалено. Людина зможе вибрати нове.',
      ban: 'Людина більше не зможе користуватися акаунтом чи видалити його. Команда зможе зняти блокування пізніше.',
      delete:
        'Профіль і все, що з ним пов’язано, буде видалено одразу. Це не можна скасувати. Журнал збереже рішення.'
    },
    cancel: 'Скасувати',
    logTitle: 'Журнал',
    logLead: 'Записи не можна змінити чи видалити з панелі.',
    accountCreated: 'Акаунт створено',
    system: 'Система',
    deletedStaff: 'Видалений акаунт',
    longerStays: (label: string) => `${label} (залишилося довше призупинення)`,
    logActions: {
      take_reports: (count: number) =>
        plural('uk', count, {
          one: `Взято ${count} скаргу`,
          few: `Взято ${count} скарги`,
          many: `Взято ${count} скарг`,
          other: `Взято ${count} скарги`
        }),
      close_reports: (decision: string) => `Скарги закрито: ${decision}`,
      suspend: (days: number) =>
        plural('uk', days, {
          one: `Призупинено на ${days} день`,
          few: `Призупинено на ${days} дні`,
          many: `Призупинено на ${days} днів`,
          other: `Призупинено на ${days} дня`
        }),
      ban: 'Заблоковано',
      lift: 'Обмеження знято',
      hide_name: 'Ім’я сховано',
      set_role: (role: string) => `Роль змінено: ${role}`,
      delete_account: 'Акаунт видалено',
      show_content: 'Прихований текст форуму показано знову',
      hide_news: (title: string) => `Новину сховано: ${title}`,
      unhide_news: (title: string) => `Новину повернуто: ${title}`,
      pin_news: (title: string) => `Новину закріплено: ${title}`,
      unpin_news: (title: string) => `Новину відкріплено: ${title}`,
      open_section: (title: string) => `Відкрито розділ: ${title}`,
      rename_section: (title: string) => `Перейменовано розділ: ${title}`,
      close_section: (title: string) => `Закрито розділ: ${title}`,
      reopen_section: (title: string) => `Знову відкрито розділ: ${title}`,
      decline_section: (title: string) => `Відхилено розділ: ${title}`,
      open_news_section: (title: string) => `Відкрито розділ новин: ${title}`,
      rename_news_section: (title: string) => `Перейменовано розділ новин: ${title}`,
      close_news_section: (title: string) => `Закрито розділ новин: ${title}`,
      reopen_news_section: (title: string) => `Знову відкрито розділ новин: ${title}`,
      publish_post: (title: string) => `Опубліковано новину: ${title}`,
      edit_post: (title: string) => `Змінено новину: ${title}`,
      remove_post: (title: string) => `Видалено новину: ${title}`,
      add_feed: (title: string) => `Додано стрічку: ${title}`,
      remove_feed: (title: string) => `Видалено стрічку: ${title}`
    },
    roleTitle: 'Роль',
    roleLead: 'Ролі змінюють лише адміни. Модератор не може діяти щодо адміна.',
    roleSave: 'Змінити роль',
    profileTitle: 'Профіль',
    nameLabel: 'Ім’я',
    noName: 'Без імені',
    visibilityLabel: 'Хто бачить профіль',
    visibility: { everyone: 'Усі', friends: 'Друзі', nobody: 'Ніхто' },
    lastSignIn: 'Останній вхід',
    never: 'Ще не було',
    emailLabel: 'Пошта',
    notFound: 'Такого акаунта немає або його видалено.',
    loadFailed: 'Дані людини не завантажилися. Оновіть сторінку за хвилину.',
    back: 'Усі користувачі',
    openCard: 'Відкрити картку користувача'
  },
  news: {
    lead: 'Події, які зараз бачать люди на сторінці новин. Рішення з’явиться на сайті приблизно за 15 хвилин, а коли відвідувачів мало, може знадобитися до 75 хвилин.',
    currentTitle: 'Зараз на сторінці',
    currentLead: 'Спершу закріплені, далі великі й нові. Закріпити можна не більше 3.',
    oldPinsTitle: 'Закріплені, але їх немає у списку вище',
    oldPinsLead: 'Вони теж займають місця: закріпити можна не більше 3.',
    hiddenTitle: 'Сховані',
    hiddenLead: 'Їх немає на сайті. Причину бачать лише співробітники.',
    noHidden: 'Схованих подій немає.',
    noEvents: 'Зараз на сторінці новин немає подій.',
    feedFailed: 'Новини із сайту не завантажилися. Оновіть сторінку за хвилину.',
    notConfigured: 'Задайте SKYHOOD_WEB_URL з адресою застосунку погоди, щоб бачити його новини.',
    decisionsFailed: 'Рішення не завантажилися. Оновіть сторінку за хвилину.',
    types: {
      earthquake: 'Землетрус',
      storm: 'Шторм',
      flood: 'Повінь',
      wildfire: 'Лісова пожежа',
      volcano: 'Вулкан'
    },
    major: 'Велика',
    pinned: 'Закріплено',
    hiddenSoon: 'Сховано, невдовзі зникне із сайту',
    source: 'Джерело',
    decidedBy: (who: string, when: string) => `${who} · ${when}`,
    actions: { pin: 'Закріпити', hide: 'Сховати', unpin: 'Відкріпити', unhide: 'Повернути' },
    confirm: {
      pin: (title: string) => `Закріпити «${title}»?`,
      hide: (title: string) => `Сховати «${title}»?`,
      unpin: (title: string) => `Відкріпити «${title}»?`,
      unhide: (title: string) => `Повернути «${title}»?`
    },
    effects: {
      pin: 'Подія невдовзі підніметься нагору сторінки новин.',
      hide: 'Подія невдовзі зникне зі сторінки новин. Її можна повернути.',
      unpin: 'Подія невдовзі займе своє звичайне місце.',
      unhide: 'Подія невдовзі повернеться на сторінку новин, якщо джерело ще її має.'
    }
  },
  overview: {
    lead: 'Лише підсумки, нічого про окремих людей. Оновлюється щоразу, коли ви відкриваєте сторінку.',
    loadFailed: 'Огляд не завантажився. Оновіть сторінку за хвилину.',
    accounts: 'Акаунти',
    accountsNew: (week: string, month: string) => `+${week} за 7 днів · +${month} за 30`,
    active: 'Активні',
    activeSub: (week: string) => `входили за 30 днів · ${week} за 7`,
    reports: 'Скарги',
    reportsSub: (fresh: string, taken: string) => `нових: ${fresh} · у роботі: ${taken}`,
    restricted: 'Обмежені',
    restrictedSub: 'зараз призупинені або заблоковані',
    messages: 'Повідомлення',
    messagesSub: 'нові, чекають на прочитання',
    signupsTitle: 'Реєстрації за днями',
    signupsLead: 'Останні 30 днів, UTC.',
    signupsDay: (day: string, count: string) => `${day}: ${count}`,
    open: 'Відкрити'
  },
  forumSections: {
    lead: 'Люди пропонують розділи, а вирішує адміністратор. Розділ з’являється на форумі після відкриття.',
    adminsOnly: 'Про розділи вирішують лише адміністратори.',
    tabsLabel: 'Розділи за станом',
    tabs: { new: 'Нові', open: 'На форумі', declined: 'Відхилені' },
    newCount: (count: number) =>
      plural('uk', count, {
        one: `${count} нова пропозиція`,
        few: `${count} нові пропозиції`,
        other: `${count} нових пропозицій`
      }),
    empty: { new: 'Нових пропозицій немає.', declined: 'Відхилених немає.' },
    loadFailed: 'Розділи не завантажилися. Перезавантажте сторінку за хвилину.',
    same: (count: number) => `Просять про те саме: ще ${count}`,
    names: { en: 'Назва англійською', uk: 'Назва українською', ru: 'Назва російською' },
    answer: 'Відповідь автору, якщо відхиляєте',
    answerHint: 'Автор побачить її серед своїх тем.',
    answered: 'Відповідь',
    open: 'Відкрити розділ',
    decline: 'Відхилити',
    threads: (count: number) => `Тем: ${count}`,
    closed: 'Закрито',
    add: 'Новий розділ',
    rename: 'Перейменувати',
    renameTitle: (name: string) => `Перейменувати «${name}»`,
    save: 'Зберегти',
    actions: { close: 'Закрити', reopen: 'Відкрити знову' },
    confirm: {
      close: (name: string) => `Закрити «${name}»?`,
      reopen: (name: string) => `Знову відкрити «${name}»?`
    },
    effects: {
      close: 'Почати там нову тему буде не можна. Наявні теми можна буде читати.',
      reopen: 'Розділ знову буде на форумі, і в ньому можна буде писати.'
    }
  },
  newsSections: {
    lead: 'Додане тут з’являється на сторінці новин за 15 хвилин, для всіх. Порожній розділ не показується.',
    postTitle: 'Заголовок',
    postBody: 'Текст',
    postUrl: 'Посилання, якщо є',
    write: 'Написати новину',
    publish: 'Опублікувати',
    edit: 'Змінити',
    editTitle: 'Змінити новину',
    save: 'Зберегти',
    remove: 'Видалити',
    removePostEffect: 'Новина зникне із сайту, повернути її не можна.',
    removeFeedEffect: 'Заголовки цього сайту зникнуть зі сторінки новин.',
    emptySection: 'Тут ще нічого немає.',
    addFeed: 'Додати сайт',
    feedLead: 'На сторінці новин будуть лише заголовки з посиланнями на сайт.',
    feedName: 'Назва сайту',
    feedUrl: 'Адреса його стрічки RSS або Atom',
    feedTerms: 'Сторінка з його умовами',
    feedTermsHint: 'Спочатку прочитайте їх: сайт має дозволяти показ своїх заголовків.',
    terms: 'Умови',
    broken: 'Не відповідає',
    writeTitle: (name: string) => `Новина в розділі «${name}»`,
    removeTitle: (name: string) => `Видалити «${name}»?`,
    effects: {
      close: 'Розділ і його новини зникнуть зі сторінки новин.',
      reopen: 'Розділ і його новини знову будуть на сторінці новин.'
    }
  },
  inbox: {
    lead: 'Відгуки й ідеї з форм на сайті. Їх бачать лише адміни. Повідомлення видаляється через 90 днів після надходження, якщо його не зберегти.',
    adminsOnly: 'Повідомлення читають лише адміни: у них є адреси пошти.',
    tabsLabel: 'Повідомлення за статусом',
    pagesLabel: 'Сторінки повідомлень',
    tabs: { new: 'Нові', read: 'Прочитані', archived: 'Архів' },
    newCount: (count: number) =>
      plural('uk', count, {
        one: `${count} нове повідомлення`,
        few: `${count} нові повідомлення`,
        many: `${count} нових повідомлень`,
        other: `${count} нового повідомлення`
      }),
    empty: {
      new: 'Нових повідомлень немає.',
      read: 'Прочитаних повідомлень немає.',
      archived: 'Архів порожній.'
    },
    loadFailed: 'Повідомлення не завантажилися. Оновіть сторінку за хвилину.',
    kinds: { feedback: 'Відгук', idea: 'Ідея' },
    ratings: { 'very-good': 'Дуже добре', good: 'Добре', bad: 'Погано', 'very-bad': 'Дуже погано' },
    kept: 'Збережено',
    keptUntilDeleted: 'Зберігається, доки ви не видалите',
    deletedOn: (date: string) => `Видалиться ${date}`,
    noText: 'Без тексту, лише оцінка.',
    reply: 'Відповісти',
    intents: {
      read: 'Прочитано',
      unread: 'Непрочитане',
      archive: 'В архів',
      restore: 'До прочитаних',
      keep: 'Зберегти',
      unkeep: 'Не зберігати',
      delete: 'Видалити'
    },
    deleteTitle: (name: string) => `Видалити повідомлення від ${name}?`,
    deleteEffect:
      'Його буде видалено одразу без можливості повернути. Сповіщення в пошті залишиться.'
  },
  log: {
    lead: 'Усі рішення модераторів і адмінів, нові вгорі. Записи не можна змінити чи видалити з панелі. Час і дні — за Києвом.',
    filters: 'Фільтри',
    staff: 'Співробітник',
    person: 'Людина',
    personHint: 'Нік',
    action: 'Дія',
    from: 'З',
    to: 'По',
    all: 'Усі',
    show: 'Показати',
    reset: 'Скинути',
    actionNames: {
      close_reports: 'Скарги закрито',
      take_reports: 'Скарги взято',
      suspend: 'Призупинення',
      ban: 'Блокування',
      lift: 'Обмеження знято',
      hide_name: 'Ім’я сховано',
      set_role: 'Роль змінено',
      delete_account: 'Акаунт видалено',
      show_content: 'Текст форуму показано знову',
      hide_news: 'Новину сховано',
      unhide_news: 'Новину повернуто',
      pin_news: 'Новину закріплено',
      unpin_news: 'Новину відкріплено',
      open_section: 'Розділ відкрито',
      rename_section: 'Розділ перейменовано',
      close_section: 'Розділ закрито',
      reopen_section: 'Розділ знову відкрито',
      decline_section: 'Розділ відхилено',
      open_news_section: 'Розділ новин відкрито',
      rename_news_section: 'Розділ новин перейменовано',
      close_news_section: 'Розділ новин закрито',
      reopen_news_section: 'Розділ новин знову відкрито',
      publish_post: 'Новину опубліковано',
      edit_post: 'Новину змінено',
      remove_post: 'Новину видалено',
      add_feed: 'Стрічку додано',
      remove_feed: 'Стрічку видалено'
    },
    columns: {
      when: 'Коли',
      action: 'Дія',
      staff: 'Співробітник',
      person: 'Людина',
      reason: 'Причина'
    },
    noReason: 'Без причини',
    empty: 'Немає записів за цими фільтрами.',
    personUnknown: (username: string) => `Ніхто не має ніка @${username}.`,
    older: 'Раніше',
    newest: 'Найновіші',
    allOfPerson: 'Увесь журнал про цю людину',
    loadFailed: 'Журнал не завантажився. Оновіть сторінку за хвилину.'
  },
  newsletter: {
    lead: 'Новини поштою для тих, хто ввімкнув їх на сторінці акаунта. Пишеться трьома мовами, кожен отримує своєю.',
    adminsOnly: 'Писати розсилки можуть лише адміни.',
    loadFailed: 'Розсилки не завантажилися. Оновіть сторінку.',
    subscribers: count => `Підписників зараз: ${count}`,
    startEffect: count =>
      `Лист отримають усі, хто погодився (зараз: ${count}), до 50 на день. Зупинити чи скасувати це не можна.`,
    sentTitle: 'Надіслані',
    progress: (sent, recipients) => `надіслано ${sent} з ${recipients}`,
    form: {
      title: 'Чернетка',
      languages: { en: 'Англійська', uk: 'Українська', ru: 'Російська' },
      subject: 'Тема',
      body: 'Текст',
      bodyHint: 'Порожній рядок починає новий абзац. Адреси з https:// стають посиланнями.',
      intents: {
        save: 'Зберегти чернетку',
        test: 'Зберегти й надіслати мені пробний',
        start: 'Надіслати всім'
      },
      done: {
        save: 'Чернетку збережено.',
        test: 'Три листи, по одному кожною мовою, вже в дорозі до вас.'
      },
      startTitle: 'Надіслати всім?'
    }
  },
  actionErrors: {
    not_staff: 'Ваш сеанс більше не має доступу співробітника. Увійдіть знову.',
    second_factor_required: 'Увійдіть знову з додатком автентифікації.',
    not_yourself: 'Не можна діяти щодо себе.',
    not_allowed: 'Щодо модератора може діяти лише адмін, а щодо іншого адміна — ніхто.',
    person_not_found: 'Цього акаунта більше немає.',
    taken_by_someone_else: 'Скаргами на цю людину вже займається хтось інший: дивіться «У роботі».',
    already_banned:
      'Людину вже заблоковано назавжди. Щоб призупинити акаунт, спершу зніміть блокування.',
    no_reported_content: 'Немає тексту, який можна приховати. Оновіть сторінку.',
    not_found: 'Це вже не приховано або видалено.',
    no_open_reports: 'Ці скарги вже закрито. Оновіть сторінку.',
    invalid_decision: 'Виберіть рішення.',
    invalid_days: 'Виберіть, на скільки.',
    reason_required: 'Напишіть причину для журналу.',
    reason_too_long: 'Причина задовга: не більше 500 символів.',
    nothing_to_lift: 'Обмеження вже немає. Оновіть сторінку.',
    invalid_role: 'Виберіть роль.',
    role_unchanged: 'Людина вже має цю роль.',
    last_admin: 'Це останній адмін. Спершу зробіть адміном когось іншого.',
    invalid_event: 'Цю подію не вдалося прочитати. Оновіть сторінку.',
    too_many_pinned: 'Закріпити можна не більше 3 подій. Спершу відкріпіть одну.',
    no_decision: 'Цього рішення вже немає. Оновіть сторінку.',
    message_not_found: 'Цього повідомлення вже немає. Оновіть сторінку.',
    invalid_status: 'Не вдалося. Оновіть сторінку.',
    invalid_newsletter: 'Заповніть тему й текст кожною мовою.',
    test_first: 'Спершу надішліть собі пробний лист саме з цими текстами й дочекайтеся всіх трьох.',
    no_subscribers: 'Новини ще ніхто не ввімкнув.',
    invalid_section_names: 'Потрібна назва кожною мовою, від 2 до 40 символів.',
    section_exists: 'Розділ з однією з цих назв уже є.',
    section_not_found: 'Цей розділ змінився. Перезавантажте сторінку.',
    suggestion_not_found:
      'На цю пропозицію вже відповіли або її відкликали. Перезавантажте сторінку.',
    invalid_post: 'Потрібні заголовок і текст кожною мовою: до 120 і 600 символів.',
    invalid_link: 'Посилання має починатися з https:// і вести на сторінку.',
    invalid_feed: 'Назва сайту має бути від 2 до 40 символів.',
    post_not_found: 'Цю новину вже видалено. Перезавантажте сторінку.',
    feed_not_found: 'Цю стрічку вже видалено. Перезавантажте сторінку.',
    feed_exists: 'Цю стрічку вже додано.',
    too_many_feeds: 'Не більше 10 стрічок. Спочатку видаліть одну.',
    failed: 'Не вийшло. Спробуйте за хвилину.'
  }
};
