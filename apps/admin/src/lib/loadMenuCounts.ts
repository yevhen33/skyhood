import 'server-only';
import { getMessages } from '@/i18n';
import { countNewMessages } from './contactMessages';
import { countNewSuggestions } from './forumSections';
import type { MenuCount, MenuCounts } from './menuCounts';
import { countNewReports } from './reports';
import type { StaffMember } from './staff';

const withLabel = (count: number | null, label: (count: number) => string): MenuCount | null =>
  count === null ? null : { count, label: label(count) };

export async function loadMenuCounts(role: StaffMember['role']): Promise<MenuCounts> {
  // Messages hold email addresses, and sections are up to admins: nobody else sees these counts.
  const isAdmin = role === 'admin';
  const [text, reports, sections, messages] = await Promise.all([
    getMessages(),
    countNewReports(),
    isAdmin ? countNewSuggestions() : null,
    isAdmin ? countNewMessages() : null
  ]);
  return {
    reports: withLabel(reports, text.reports.newBadge),
    sections: withLabel(sections, text.forumSections.newCount),
    messages: withLabel(messages, text.inbox.newCount)
  };
}
