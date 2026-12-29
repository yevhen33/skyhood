import type { Messages } from '@/i18n/en';
import { isDecision } from './reportQueue';
import { isRole } from './personRules';

interface Entry {
  action: string;
  details: Record<string, unknown>;
}

const numberOf = (value: unknown): number => (typeof value === 'number' ? value : 0);

/** What a log entry did, in words: "Suspended for 7 days", "Closed reports: Ban". */
export function logLabel(entry: Entry, text: Messages): string {
  const label = actionLabel(entry, text);
  return entry.details.longer_stays === true ? text.users.longerStays(label) : label;
}

function actionLabel(entry: Entry, text: Messages): string {
  const log = text.users.logActions;
  const { details } = entry;
  switch (entry.action) {
    case 'take_reports':
      return log.take_reports(numberOf(details.count));
    case 'close_reports': {
      const decision = isDecision(details.decision) ? text.reports.decisions[details.decision] : '';
      const days = numberOf(details.days);
      return log.close_reports(days ? `${decision}, ${text.reports.days(days)}` : decision);
    }
    case 'suspend':
      return log.suspend(numberOf(details.days));
    case 'set_role':
      return log.set_role(isRole(details.to) ? text.users.roleNames[details.to] : '');
    case 'hide_news':
    case 'unhide_news':
    case 'pin_news':
    case 'unpin_news':
    case 'open_section':
    case 'rename_section':
    case 'close_section':
    case 'reopen_section':
    case 'decline_section':
    case 'open_news_section':
    case 'rename_news_section':
    case 'close_news_section':
    case 'reopen_news_section':
    case 'publish_post':
    case 'edit_post':
    case 'remove_post':
    case 'add_feed':
    case 'remove_feed':
      return log[entry.action](typeof details.title === 'string' ? details.title : '');
    case 'ban':
    case 'lift':
    case 'hide_name':
    case 'show_content':
    case 'delete_account':
      return log[entry.action];
    default:
      return entry.action;
  }
}
