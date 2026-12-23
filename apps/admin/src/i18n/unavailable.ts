import type { Language } from './language';

export interface UnavailableText {
  title: string;
  lead: string;
  retry: string;
}

/** Apart from the other texts: the error page is a client component, and they stay on the server. */
export const UNAVAILABLE: Record<Language, UnavailableText> = {
  en: {
    title: 'The panel is not available',
    lead: 'The database did not answer. Your access has not changed. Try again in a minute.',
    retry: 'Try again'
  },
  uk: {
    title: 'Панель зараз недоступна',
    lead: 'База даних не відповіла. Ваш доступ не змінився. Спробуйте ще раз за хвилину.',
    retry: 'Спробувати ще раз'
  },
  ru: {
    title: 'Панель сейчас недоступна',
    lead: 'База данных не ответила. Ваш доступ не изменился. Попробуйте ещё раз через минуту.',
    retry: 'Попробовать ещё раз'
  }
};
