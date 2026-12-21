import type { Metadata } from 'next';
import type { ReactElement } from 'react';
import { SectionPage } from '@/components/SectionPage';
import { getMessages } from '@/i18n';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getMessages()).nav.users };
}

export default function UsersPage(): ReactElement {
  return <SectionPage section="users" />;
}
