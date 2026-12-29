/** New items in a section, with the words a screen reader says. */
export interface MenuCount {
  count: number;
  label: string;
}

/** The badges of the menu; null for a count that could not be loaded. */
export interface MenuCounts {
  reports: MenuCount | null;
  sections: MenuCount | null;
  messages: MenuCount | null;
}

export const MENU_COUNTS_PATH = '/menu-counts';

function isMenuCount(value: unknown): value is MenuCount | null {
  if (value === null) return true;
  if (typeof value !== 'object') return false;
  const { count, label } = value as Partial<Record<keyof MenuCount, unknown>>;
  return typeof count === 'number' && typeof label === 'string';
}

function isMenuCounts(value: unknown): value is MenuCounts {
  if (typeof value !== 'object' || value === null) return false;
  const { reports, sections, messages } = value as Partial<Record<keyof MenuCounts, unknown>>;
  return isMenuCount(reports) && isMenuCount(sections) && isMenuCount(messages);
}

/** A count that could not be loaded keeps the number shown before. */
export function mergeCounts(shown: MenuCounts, loaded: MenuCounts): MenuCounts {
  return {
    reports: loaded.reports ?? shown.reports,
    sections: loaded.sections ?? shown.sections,
    messages: loaded.messages ?? shown.messages
  };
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
