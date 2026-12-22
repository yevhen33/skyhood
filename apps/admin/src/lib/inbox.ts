/** Tabs of the messages section: one status each. */
export const INBOX_TABS = ['new', 'read', 'archived'] as const;
export type InboxTab = (typeof INBOX_TABS)[number];

export const isInboxTab = (value: unknown): value is InboxTab =>
  (INBOX_TABS as readonly unknown[]).includes(value);

/** The database deletes a message this long after it came, unless it is kept. */
export const KEEP_DAYS = 90;

export const RATINGS = ['very-good', 'good', 'bad', 'very-bad'] as const;
export type Rating = (typeof RATINGS)[number];
export const isRating = (value: unknown): value is Rating =>
  (RATINGS as readonly unknown[]).includes(value);

export const INBOX_INTENTS = [
  'read',
  'unread',
  'archive',
  'restore',
  'keep',
  'unkeep',
  'delete'
] as const;
export type InboxIntent = (typeof INBOX_INTENTS)[number];
export const isInboxIntent = (value: unknown): value is InboxIntent =>
  (INBOX_INTENTS as readonly unknown[]).includes(value);

/** When the daily cleanup removes the message. */
export function deletionDate(createdAt: string): Date {
  const date = new Date(createdAt);
  date.setUTCDate(date.getUTCDate() + KEEP_DAYS);
  return date;
}

/** The buttons a message gets in its tab; delete is always there. */
export function intentsFor(status: InboxTab, kept: boolean): InboxIntent[] {
  const byStatus: Record<InboxTab, InboxIntent[]> = {
    new: ['read', 'archive'],
    read: ['unread', 'archive'],
    archived: ['restore']
  };
  return [...byStatus[status], kept ? 'unkeep' : 'keep', 'delete'];
}
