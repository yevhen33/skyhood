export const LANGUAGES = ['en', 'uk', 'ru'] as const;
export type Language = (typeof LANGUAGES)[number];

/** The first supported language in Accept-Language, by quality; English otherwise. */
export function pickLanguage(acceptLanguage: string | null): Language {
  const ranked = (acceptLanguage ?? '')
    .split(',')
    .map((part, index) => {
      const [tag = '', ...params] = part.trim().split(';');
      const quality = params.find(param => param.trim().startsWith('q='));
      return {
        base: tag.toLowerCase().split('-')[0] ?? '',
        q: quality ? Number(quality.trim().slice(2)) : 1,
        index
      };
    })
    .filter(entry => entry.q > 0)
    .sort((a, b) => b.q - a.q || a.index - b.index);
  return ranked.map(entry => entry.base).find(isLanguage) ?? 'en';
}

function isLanguage(value: string): value is Language {
  return (LANGUAGES as readonly string[]).includes(value);
}
