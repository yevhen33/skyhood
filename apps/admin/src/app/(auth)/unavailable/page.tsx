import type { Metadata } from 'next';
import type { ReactElement } from 'react';
import { AuthCard } from '@/components/AuthCard';
import { RetryButton } from '@/components/RetryButton';
import { getLanguage } from '@/i18n';
import { UNAVAILABLE } from '@/i18n/unavailable';

export async function generateMetadata(): Promise<Metadata> {
  return { title: UNAVAILABLE[await getLanguage()].title };
}

/** The proxy shows it in place of any page while it can't check who is asking. */
export default async function UnavailablePage(): Promise<ReactElement> {
  const text = UNAVAILABLE[await getLanguage()];
  return (
    <AuthCard title={text.title} lead={text.lead}>
      <RetryButton label={text.retry} />
    </AuthCard>
  );
}
