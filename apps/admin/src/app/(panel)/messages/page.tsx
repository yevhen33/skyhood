import type { Metadata } from 'next';
import type { ReactElement } from 'react';
import { SectionPage } from '@/components/SectionPage';
import { getMessages } from '@/i18n';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getMessages()).nav.messages };
}

export default function MessagesPage(): ReactElement {
  return <SectionPage section="messages" />;
}
