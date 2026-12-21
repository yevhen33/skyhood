import type { Metadata } from 'next';
import type { ReactElement } from 'react';
import { SectionPage } from '@/components/SectionPage';
import { getMessages } from '@/i18n';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getMessages()).nav.news };
}

export default function NewsPage(): ReactElement {
  return <SectionPage section="news" />;
}
