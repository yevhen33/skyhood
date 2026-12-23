'use client';

import { useSyncExternalStore, type ReactElement } from 'react';
import { AuthCard } from '@/components/AuthCard';
import { RetryButton } from '@/components/RetryButton';
import { pickLanguage, type Language } from '@/i18n/language';
import { UNAVAILABLE } from '@/i18n/unavailable';

const subscribe = () => () => {};
// The same list the browser sends as Accept-Language, which the server reads.
const browserLanguage = (): Language => pickLanguage(navigator.languages.join(','));
const serverLanguage = (): Language => 'en';

/** A page or its layout failed, for example because the database didn't answer. */
export default function ErrorPage(): ReactElement {
  const text = UNAVAILABLE[useSyncExternalStore(subscribe, browserLanguage, serverLanguage)];
  return (
    <AuthCard title={text.title} lead={text.lead}>
      <RetryButton label={text.retry} />
    </AuthCard>
  );
}
