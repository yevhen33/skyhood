import { parseBefore } from './paging';

/** Everything the database may write into the log, in the order the filter lists them. */
export const LOG_ACTIONS = [
  'close_reports',
  'take_reports',
  'suspend',
  'ban',
  'lift',
  'hide_name',
  'show_content',
  'set_role',
  'delete_account',
  'hide_news',
  'unhide_news',
  'pin_news',
  'unpin_news',
  'open_section',
  'rename_section',
  'close_section',
  'reopen_section',
  'decline_section',
  'open_news_section',
  'rename_news_section',
  'close_news_section',
  'reopen_news_section',
  'publish_post',
  'edit_post',
  'remove_post',
  'add_feed',
  'remove_feed'
] as const;
export type LogAction = (typeof LOG_ACTIONS)[number];

export const isLogAction = (value: unknown): value is LogAction =>
  (LOG_ACTIONS as readonly unknown[]).includes(value);

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const DAY = /^\d{4}-\d{2}-\d{2}$/;
// Usernames are lowercase in the database; people type them any way.
const USERNAME = /^[a-z0-9_]{1,20}$/;
const MAX_PERSON_LENGTH = 40;

export interface LogFilters {
  staff?: string;
  /**
   * A username without @, or an id when the link comes from a person without one. Whatever else was
   * typed stays too: dropping it would show the whole log as if it were the answer.
   */
  person?: string;
  action?: LogAction;
  /** Days as YYYY-MM-DD, both included. */
  from?: string;
  to?: string;
  /** Show entries older than this id: the next page. */
  before?: number;
}

type Params = Record<string, string | string[] | undefined>;

const one = (value: string | string[] | undefined): string =>
  (typeof value === 'string' ? value : '').trim();

function isDay(value: string): boolean {
  if (!DAY.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value);
}

/** Anything malformed in the address is dropped; only `person` is kept, see there. */
export function parseLogFilters(params: Params): LogFilters {
  const filters: LogFilters = {};
  const staff = one(params.staff);
  if (UUID.test(staff)) filters.staff = staff;
  const person = one(params.person).slice(0, MAX_PERSON_LENGTH).replace(/^@/, '').toLowerCase();
  if (person) filters.person = person;
  const action = one(params.action);
  if (isLogAction(action)) filters.action = action;
  const from = one(params.from);
  if (isDay(from)) filters.from = from;
  const to = one(params.to);
  if (isDay(to)) filters.to = to;
  const before = parseBefore(params.before);
  if (before !== null) filters.before = before;
  return filters;
}

export const isPersonId = (person: string): boolean => UUID.test(person);
export const isUsername = (person: string): boolean => USERNAME.test(person);

/** The day after `day`, for an end that includes the whole day. */
export function nextDay(day: string): string {
  const date = new Date(`${day}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + 1);
  return date.toISOString().slice(0, 10);
}

/** The address of the log with these filters, for links such as the next page. */
export function logHref(filters: LogFilters): string {
  const params = new URLSearchParams();
  for (const key of ['staff', 'person', 'action', 'from', 'to', 'before'] as const) {
    const value = filters[key];
    if (value !== undefined) params.set(key, String(value));
  }
  const query = params.toString();
  return query ? `/log?${query}` : '/log';
}
