// Texts of the emails about the account, sent by api/account.ts. Apart from the other messages, so
// that the function doesn't load the whole app's and the app doesn't load these.
import type { Language } from '../languages.js';

interface EmailMessages {
  welcome: {
    subject: string;
    title: string;
    intro: string;
    profile: { link: string; text: string };
    friends: { link: string; text: string };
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
        text: 'choose a username and an avatar, and who can see them'
      },
      friends: { link: 'Add friends', text: 'find them by username or send an invite link' },
      alerts: {
        link: 'Turn on weather warnings',
        text: 'storms, strong wind, heat and frost in your cities, on the account page'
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
    privacy: 'Privacy'
  },
  uk: {
    welcome: {
      subject: 'Вітаємо у Skyhood',
      title: 'Ваш акаунт Skyhood готовий',
      intro: 'Погода й новини працюють, як і раніше. А з акаунтом можна ще:',
      profile: {
        link: 'Заповнити профіль',
        text: 'обрати ім’я користувача й аватар та вирішити, хто їх бачить'
      },
      friends: {
        link: 'Додати друзів',
        text: 'знайти їх за іменем користувача або надіслати запрошення'
      },
      alerts: {
        link: 'Увімкнути попередження про погоду',
        text: 'гроза, сильний вітер, спека й мороз у ваших містах, на сторінці акаунта'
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
    privacy: 'Приватність'
  },
  ru: {
    welcome: {
      subject: 'Добро пожаловать в Skyhood',
      title: 'Ваш аккаунт Skyhood готов',
      intro: 'Погода и новости работают как раньше. А с аккаунтом можно ещё:',
      profile: {
        link: 'Заполнить профиль',
        text: 'выбрать имя пользователя и аватар и решить, кто их видит'
      },
      friends: {
        link: 'Добавить друзей',
        text: 'найти их по имени пользователя или отправить приглашение'
      },
      alerts: {
        link: 'Включить предупреждения о погоде',
        text: 'гроза, сильный ветер, жара и мороз в ваших городах, на странице аккаунта'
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
    privacy: 'Приватность'
  }
};
