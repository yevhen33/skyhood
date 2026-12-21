import type { ReactElement } from 'react';
import { getMessages } from '@/i18n';

interface SectionPageProps {
  section: 'overview' | 'reports' | 'users' | 'news' | 'messages' | 'log';
}

/** A section that has its own issue (#170–#175) and isn't built yet. */
export async function SectionPage({ section }: SectionPageProps): Promise<ReactElement> {
  const text = await getMessages();
  return (
    <div className="grid gap-3">
      <h1 className="text-2xl">{text.nav[section]}</h1>
      <p className="text-text-secondary">{text.soon}</p>
    </div>
  );
}
