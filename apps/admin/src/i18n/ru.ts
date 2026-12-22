import type { Messages } from './en';
import { plural } from './plural';

export const ru: Messages = {
  admin: 'Admin',
  skipToContent: 'Перейти к содержимому',
  sections: 'Разделы',
  nav: {
    overview: 'Обзор',
    reports: 'Жалобы',
    users: 'Пользователи',
    news: 'Новости',
    messages: 'Сообщения',
    log: 'Журнал действий'
  },
  roles: { moderator: 'Модератор', admin: 'Админ' },
  withSecondFactor: 'вход с 2FA',
  signOut: 'Выйти',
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
    lead: 'Новые сверху. Модератор видит причину и пояснение, но не переписку: её не хранит никто.',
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
      inappropriate: 'Оскорбительное имя',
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
      'К жалобам не прикладываются ни переписка, ни скриншоты: разговоры никто не хранит. Решайте по профилю и пояснениям.',
    decisionTitle: 'Решение',
    decisions: {
      no_violation: 'Без нарушений',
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
    loadFailed: 'Жалобы не загрузились. Обновите страницу через минуту.',
    errors: {
      not_staff: 'У вашего сеанса больше нет доступа сотрудника. Войдите снова.',
      second_factor_required: 'Войдите снова с приложением аутентификации.',
      not_yourself: 'Нельзя решать жалобы на себя.',
      not_allowed: 'Жалобы на модератора или админа рассматривает только админ.',
      person_not_found: 'Этого аккаунта больше нет.',
      taken_by_someone_else: 'Эти жалобы уже взял кто-то другой. Обновите страницу.',
      no_open_reports: 'Эти жалобы уже закрыты. Обновите страницу.',
      invalid_decision: 'Выберите решение.',
      invalid_days: 'Выберите, на сколько.',
      reason_required: 'Напишите причину для журнала.',
      reason_too_long: 'Причина слишком длинная: не больше 500 символов.',
      failed: 'Не получилось. Попробуйте через минуту.'
    }
  },
  soon: 'Этот раздел ещё в работе.'
};
