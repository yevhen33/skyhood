import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import type { ReactElement } from 'react';
import { ReportList } from '@/components/reports/ReportList';
import { ReportPanel } from '@/components/reports/ReportPanel';
import { ReportTabs } from '@/components/reports/ReportTabs';
import { getLanguage, getMessages } from '@/i18n';
import { NO_ACCESS_PATH } from '@/lib/gate';
import { parseTab } from '@/lib/reportQueue';
import { loadReportQueue, type ReportQueue } from '@/lib/reports';
import { getStaffMember } from '@/lib/staff';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getMessages()).nav.reports };
}

interface ReportsPageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export default async function ReportsPage({
  searchParams
}: ReportsPageProps): Promise<ReactElement> {
  const [params, messages, language, staff] = await Promise.all([
    searchParams,
    getMessages(),
    getLanguage(),
    getStaffMember()
  ]);
  if (!staff) redirect(NO_ACCESS_PATH);
  const text = messages.reports;
  const tab = parseTab(params.tab);
  const selected = typeof params.person === 'string' ? params.person : undefined;

  let queue: ReportQueue | null = null;
  try {
    queue = await loadReportQueue(tab);
  } catch (error) {
    console.error('Reports did not load', error instanceof Error ? error.message : error);
  }
  const group = queue?.groups.find(item => item.key === selected);

  return (
    <div className="grid gap-6">
      <header className="grid gap-2">
        <h1 className="text-2xl md:text-3xl">{messages.nav.reports}</h1>
        <p className="text-text-secondary">{text.lead}</p>
      </header>
      {queue ? (
        <>
          <ReportTabs tab={tab} counts={queue.counts} text={text} />
          <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_26rem]">
            <ReportList
              groups={queue.groups}
              tab={tab}
              selected={group?.key}
              people={queue.people}
              text={text}
              language={language}
            />
            {group ? (
              <ReportPanel
                key={group.key}
                group={group}
                tab={tab}
                people={queue.people}
                staff={staff}
                text={text}
                openCard={messages.users.openCard}
                errors={messages.actionErrors}
                language={language}
              />
            ) : (
              queue.groups.length > 0 && (
                <p className="hidden text-sm text-text-secondary xl:block">{text.choose}</p>
              )
            )}
          </div>
        </>
      ) : (
        <p role="alert" className="text-danger">
          {text.loadFailed}
        </p>
      )}
    </div>
  );
}
