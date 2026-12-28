// Texts of the emails to people with an account, sent by api/account.ts and api/send-emails.ts. Apart from the other messages, so
// that the function doesn't load the whole app's and the app doesn't load these.
import type { Language } from '../languages.js';

interface EmailMessages {
  welcome: {
    subject: string;
    title: string;
    intro: string;
    profile: { link: string; text: string };
    friends: { link: string; text: string };
    settings: { link: string; text: string };
    alerts: { link: string; text: string };
    why: string;
  };
  deleted: {
    subject: string;
    title: string;
    text: string;
    comeBack: string;
    why: string;
  };
  /** Decisions of the staff. `until` is a date with its time, for a suspension only. */
  notices: Record<
    'suspended' | 'banned' | 'removed',
    { subject: string; title: string; text: (until: string) => string }
  > & {
    weather: string;
    terms: { link: string; text: string };
    appeal: { link: string; text: string };
    why: string;
  };
  newsWhy: string;
  unsubscribe: string;
  privacy: string;
}

export const EMAIL_MESSAGES: Record<Language, EmailMessages> = {
  en: {
    welcome: {
      subject: 'Welcome to Skyhood',
      title: 'Your Skyhood account is ready',
      intro: 'Weather and news work as before. With an account you can also:',
      profile: {
        link: 'Set up your profile',
        text: 'choose a name and a username, and copy your invite link'
      },
      friends: { link: 'Add friends', text: 'find them by username' },
      settings: {
        link: 'Open the settings',
        text: 'choose an avatar and who can see your profile'
      },
      alerts: {
        link: 'Turn on weather warnings',
        text: 'storms, strong wind, heat and frost in your cities, in the account settings'
      },
      why: 'You got this email once, because someone signed in to Skyhood with this address. If it wasn’t you, check the security of your Google account.'
    },
    deleted: {
      subject: 'Your Skyhood account is deleted',
      title: 'Your account is deleted',
      text: 'Your profile, friends, settings and consent to news are gone from our database and can’t be brought back.',
      comeBack: 'Weather and news still work without an account.',
      why: 'This is the last email about this account. If you didn’t delete it, check the security of your Google account.'
    },
    notices: {
      suspended: {
        subject: 'Your Skyhood account is suspended',
        title: 'Your account is suspended',
        text: until =>
          `Our moderators decided that the account broke the terms of use. Until ${until} you can sign in, but friends and changes to the profile are not available. After that everything works again by itself.`
      },
      banned: {
        subject: 'Your Skyhood account is blocked',
        title: 'Your account is blocked',
        text: () =>
          'Our moderators decided that the account broke the terms of use. It is blocked with no end date: friends and changes to the profile are not available.'
      },
      removed: {
        subject: 'Your Skyhood account was deleted',
        title: 'We deleted your account',
        text: () =>
          'The Skyhood team deleted your account. Your profile, friends and settings are gone from our database and can’t be brought back.'
      },
      weather: 'Weather and news still work without an account.',
      terms: { link: 'Terms of use', text: 'what is not allowed and how moderation works' },
      appeal: { link: 'Write to us', text: 'if you think the decision was wrong' },
      why: 'You got this email because it is about your Skyhood account.'
    },
    newsWhy: 'You got this email because you turned on Skyhood news in your account settings.',
    unsubscribe: 'Unsubscribe',
    privacy: 'Privacy'
  },
  uk: {
    welcome: {
      subject: 'Вітаємо у Skyhood',
      title: 'Ваш акаунт Skyhood готовий',
      intro: 'Погода й новини працюють, як і раніше. А з акаунтом можна ще:',
      profile: {
        link: 'Заповнити профіль',
        text: 'обрати ім’я та ім’я користувача, скопіювати посилання-запрошення'
      },
      friends: {
        link: 'Додати друзів',
        text: 'знайти їх за іменем користувача'
      },
      settings: {
        link: 'Відкрити налаштування',
        text: 'обрати аватар і вирішити, хто бачить ваш профіль'
      },
      alerts: {
        link: 'Увімкнути попередження про погоду',
        text: 'гроза, сильний вітер, спека й мороз у ваших містах, у налаштуваннях акаунта'
      },
      why: 'Цей лист надходить один раз, бо хтось увійшов у Skyhood із цією адресою. Якщо це були не ви, перевірте безпеку свого акаунта Google.'
    },
    deleted: {
      subject: 'Ваш акаунт Skyhood видалено',
      title: 'Ваш акаунт видалено',
      text: 'Профіль, друзів, налаштування та згоду на новини стерто з нашої бази даних. Відновити їх не можна.',
      comeBack: 'Погода й новини й далі працюють без акаунта.',
      why: 'Це останній лист про цей акаунт. Якщо ви його не видаляли, перевірте безпеку свого акаунта Google.'
    },
    notices: {
      suspended: {
        subject: 'Ваш акаунт Skyhood призупинено',
        title: 'Ваш акаунт призупинено',
        text: until =>
          `Модератори вирішили, що акаунт порушив умови користування. Увійти можна, але друзі та зміни профілю недоступні. Обмеження діє до ${until}, потім усе запрацює саме.`
      },
      banned: {
        subject: 'Ваш акаунт Skyhood заблоковано',
        title: 'Ваш акаунт заблоковано',
        text: () =>
          'Модератори вирішили, що акаунт порушив умови користування. Його заблоковано безстроково: друзі та зміни профілю недоступні.'
      },
      removed: {
        subject: 'Ваш акаунт Skyhood видалено',
        title: 'Ми видалили ваш акаунт',
        text: () =>
          'Команда Skyhood видалила ваш акаунт. Профіль, друзів і налаштування стерто з нашої бази даних. Відновити їх не можна.'
      },
      weather: 'Погода й новини й далі працюють без акаунта.',
      terms: { link: 'Умови користування', text: 'що заборонено та як працює модерація' },
      appeal: { link: 'Написати нам', text: 'якщо вважаєте рішення помилковим' },
      why: 'Цей лист надійшов, бо він стосується вашого акаунта Skyhood.'
    },
    newsWhy: 'Цей лист надійшов, бо ви ввімкнули новини Skyhood у налаштуваннях акаунта.',
    unsubscribe: 'Відписатися',
    privacy: 'Приватність'
  },
  ru: {
    welcome: {
      subject: 'Добро пожаловать в Skyhood',
      title: 'Ваш аккаунт Skyhood готов',
      intro: 'Погода и новости работают как раньше. А с аккаунтом можно ещё:',
      profile: {
        link: 'Заполнить профиль',
        text: 'выбрать имя и имя пользователя, скопировать ссылку-приглашение'
      },
      friends: {
        link: 'Добавить друзей',
        text: 'найти их по имени пользователя'
      },
      settings: {
        link: 'Открыть настройки',
        text: 'выбрать аватар и решить, кто видит ваш профиль'
      },
      alerts: {
        link: 'Включить предупреждения о погоде',
        text: 'гроза, сильный ветер, жара и мороз в ваших городах, в настройках аккаунта'
      },
      why: 'Это письмо приходит один раз, потому что кто-то вошёл в Skyhood с этим адресом. Если это были не вы, проверьте безопасность своего аккаунта Google.'
    },
    deleted: {
      subject: 'Ваш аккаунт Skyhood удалён',
      title: 'Ваш аккаунт удалён',
      text: 'Профиль, друзья, настройки и согласие на новости стёрты из нашей базы данных. Восстановить их нельзя.',
      comeBack: 'Погода и новости по-прежнему работают без аккаунта.',
      why: 'Это последнее письмо об этом аккаунте. Если вы его не удаляли, проверьте безопасность своего аккаунта Google.'
    },
    notices: {
      suspended: {
        subject: 'Ваш аккаунт Skyhood приостановлен',
        title: 'Ваш аккаунт приостановлен',
        text: until =>
          `Модераторы решили, что аккаунт нарушил условия использования. Войти можно, но друзья и изменения профиля недоступны. Ограничение действует до ${until}, потом всё заработает само.`
      },
      banned: {
        subject: 'Ваш аккаунт Skyhood заблокирован',
        title: 'Ваш аккаунт заблокирован',
        text: () =>
          'Модераторы решили, что аккаунт нарушил условия использования. Он заблокирован бессрочно: друзья и изменения профиля недоступны.'
      },
      removed: {
        subject: 'Ваш аккаунт Skyhood удалён',
        title: 'Мы удалили ваш аккаунт',
        text: () =>
          'Команда Skyhood удалила ваш аккаунт. Профиль, друзья и настройки стёрты из нашей базы данных. Восстановить их нельзя.'
      },
      weather: 'Погода и новости по-прежнему работают без аккаунта.',
      terms: { link: 'Условия использования', text: 'что запрещено и как работает модерация' },
      appeal: { link: 'Написать нам', text: 'если считаете решение ошибочным' },
      why: 'Это письмо пришло, потому что оно касается вашего аккаунта Skyhood.'
    },
    newsWhy: 'Это письмо пришло, потому что вы включили новости Skyhood в настройках аккаунта.',
    unsubscribe: 'Отписаться',
    privacy: 'Приватность'
  }
};
