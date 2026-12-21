import type { Metadata } from 'next';
import type { ReactElement } from 'react';
import { SectionPage } from '@/components/SectionPage';
import { getMessages } from '@/i18n';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getMessages()).nav.log };
}

export default function LogPage(): ReactElement {
  return <SectionPage section="log" />;
}
