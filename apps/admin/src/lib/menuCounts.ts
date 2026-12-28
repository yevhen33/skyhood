/** New items per section, for the badges in the menu, with the words a screen reader says. */
export interface MenuCounts {
  reports: number;
  messages: number;
  reportsLabel: string;
  messagesLabel: string;
}

export const MENU_COUNTS_PATH = '/menu-counts';

export function isMenuCounts(value: unknown): value is MenuCounts {
  if (typeof value !== 'object' || value === null) return false;
  const counts = value as Partial<Record<keyof MenuCounts, unknown>>;
  return (
    typeof counts.reports === 'number' &&
    typeof counts.messages === 'number' &&
    typeof counts.reportsLabel === 'string' &&
    typeof counts.messagesLabel === 'string'
  );
}

/** The current counts, or null when they can't be had: the menu then keeps the ones it shows. */
export async function fetchMenuCounts(): Promise<MenuCounts | null> {
  try {
    // An ended session answers with a redirect to the sign-in page, which is no reason to leave.
    const response = await fetch(MENU_COUNTS_PATH, { redirect: 'error', cache: 'no-store' });
    if (!response.ok) return null;
    const body: unknown = await response.json();
    return isMenuCounts(body) ? body : null;
  } catch {
    // Offline, or the laptop has just woken up: the next minute tries again.
    return null;
  }
}
