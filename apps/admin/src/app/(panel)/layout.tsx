import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import type { ReactElement, ReactNode } from 'react';
import { AutoRefresh } from '@/components/AutoRefresh';
import { Sidebar } from '@/components/Sidebar';
import { getMessages } from '@/i18n';
import { NO_ACCESS_PATH } from '@/lib/gate';
import { countNewMessages } from '@/lib/contactMessages';
import { countNewReports } from '@/lib/reports';
import { getStaffMember } from '@/lib/staff';
import { parseTheme, THEME_COOKIE } from '@/lib/theme';

interface PanelLayoutProps {
  children: ReactNode;
}

export default async function PanelLayout({ children }: PanelLayoutProps): Promise<ReactElement> {
  const [text, staff, cookieStore] = await Promise.all([
    getMessages(),
    getStaffMember(),
    cookies()
  ]);
  if (!staff) redirect(NO_ACCESS_PATH);
  // Messages hold email addresses: only admins see them, and their count.
  const [newReports, newMessages] = await Promise.all([
    countNewReports(),
    staff.role === 'admin' ? countNewMessages() : Promise.resolve(0)
  ]);
  return (
    <div className="grid min-h-dvh grid-cols-[3.5rem_minmax(0,1fr)] lg:grid-cols-[16rem_minmax(0,1fr)]">
      <AutoRefresh />
      <Sidebar
        text={{
          sections: text.sections,
          nav: text.nav,
          roles: text.roles,
          withSecondFactor: text.withSecondFactor,
          signOut: text.signOut,
          accountMenu: text.accountMenu,
          theme: text.theme,
          badges: {
            reports: text.reports.newBadge(newReports),
            messages: text.inbox.newCount(newMessages)
          }
        }}
        staff={staff}
        counts={{ reports: newReports, messages: newMessages }}
        theme={parseTheme(cookieStore.get(THEME_COOKIE)?.value)}
      />
      <main id="main" className="min-w-0 px-4 py-8 md:px-10 md:py-12">
        {children}
      </main>
    </div>
  );
}
