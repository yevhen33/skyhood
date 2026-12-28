import 'server-only';
import { getMessages } from '@/i18n';
import { countNewMessages } from './contactMessages';
import type { MenuCount, MenuCounts } from './menuCounts';
import { countNewReports } from './reports';
import type { StaffMember } from './staff';

const withLabel = (count: number | null, label: (count: number) => string): MenuCount | null =>
  count === null ? null : { count, label: label(count) };

export async function loadMenuCounts(role: StaffMember['role']): Promise<MenuCounts> {
  // Messages hold email addresses: only admins see them, and their count.
  const [text, reports, messages] = await Promise.all([
    getMessages(),
    countNewReports(),
    role === 'admin' ? countNewMessages() : Promise.resolve(null)
  ]);
  return {
    reports: withLabel(reports, text.reports.newBadge),
    messages: withLabel(messages, text.inbox.newCount)
  };
}
