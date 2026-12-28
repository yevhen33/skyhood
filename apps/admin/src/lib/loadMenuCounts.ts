import 'server-only';
import { getMessages } from '@/i18n';
import { countNewMessages } from './contactMessages';
import type { MenuCounts } from './menuCounts';
import { countNewReports } from './reports';
import type { StaffMember } from './staff';

/** Null for a count that could not be loaded. */
export interface LoadedCounts {
  reports: number | null;
  messages: number | null;
}

export async function loadCounts(role: StaffMember['role']): Promise<LoadedCounts> {
  // Messages hold email addresses: only admins see them, and their count.
  const [reports, messages] = await Promise.all([
    countNewReports(),
    role === 'admin' ? countNewMessages() : Promise.resolve(0)
  ]);
  return { reports, messages };
}

export async function toMenuCounts(reports: number, messages: number): Promise<MenuCounts> {
  const text = await getMessages();
  return {
    reports,
    messages,
    reportsLabel: text.reports.newBadge(reports),
    messagesLabel: text.inbox.newCount(messages)
  };
}
