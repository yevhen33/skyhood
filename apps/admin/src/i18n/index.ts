import 'server-only';
import { headers } from 'next/headers';
import type { Messages } from './en';
import { en } from './en';
import { pickLanguage, type Language } from './language';
import { ru } from './ru';
import { uk } from './uk';

const MESSAGES: Record<Language, Messages> = { en, uk, ru };

/** Staff read the panel in their browser's language. */
export async function getLanguage(): Promise<Language> {
  return pickLanguage((await headers()).get('accept-language'));
}

export async function getMessages(): Promise<Messages> {
  return MESSAGES[await getLanguage()];
}
