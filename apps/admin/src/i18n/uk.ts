import type { Messages } from './en';
import { plural } from './plural';

export const uk: Messages = {
  admin: 'Admin',
  skipToContent: 'Перейти до вмісту',
  sections: 'Розділи',
  nav: {
    overview: 'Огляд',
    reports: 'Скарги',
    users: 'Користувачі',
    news: 'Новини',
    messages: 'Повідомлення',
    log: 'Журнал дій'
  },
  roles: { moderator: 'Модератор', admin: 'Адмін' },
  withSecondFactor: 'вхід з 2FA',
  signOut: 'Вийти',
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
    lead: 'Нові згори. Модератор бачить причину й пояснення, але не листування: його не зберігає ніхто.',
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
      inappropriate: 'Образливе ім’я',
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
      'До скарг не додається ні листування, ні скриншотів: розмови ніхто не зберігає. Вирішуйте за профілем і поясненнями.',
    decisionTitle: 'Рішення',
    decisions: {
      no_violation: 'Без порушень',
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
    loadFailed: 'Скарги не завантажилися. Оновіть сторінку за хвилину.',
    errors: {
      not_staff: 'Ваш сеанс більше не має доступу співробітника. Увійдіть знову.',
      second_factor_required: 'Увійдіть знову з додатком автентифікації.',
      not_yourself: 'Не можна вирішувати скарги на себе.',
      not_allowed: 'Скарги на модератора чи адміна розглядає лише адмін.',
      person_not_found: 'Цього акаунта більше немає.',
      taken_by_someone_else: 'Ці скарги вже взяв хтось інший. Оновіть сторінку.',
      no_open_reports: 'Ці скарги вже закрито. Оновіть сторінку.',
      invalid_decision: 'Виберіть рішення.',
      invalid_days: 'Виберіть, на скільки.',
      reason_required: 'Напишіть причину для журналу.',
      reason_too_long: 'Причина задовга: не більше 500 символів.',
      failed: 'Не вийшло. Спробуйте за хвилину.'
    }
  },
  soon: 'Цей розділ ще в роботі.'
};
