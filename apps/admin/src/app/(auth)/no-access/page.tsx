import type { Metadata } from 'next';
import type { ReactElement } from 'react';
import { AuthCard } from '@/components/AuthCard';
import { SignOutButton } from '@/components/SignOutButton';
import { getMessages } from '@/i18n';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getMessages()).noAccess.title };
}

export default async function NoAccessPage(): Promise<ReactElement> {
  const text = await getMessages();
  return (
    <AuthCard title={text.noAccess.title} lead={text.noAccess.lead}>
      <SignOutButton label={text.signOut} />
    </AuthCard>
  );
}
