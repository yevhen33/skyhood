// Cities deleted from the list for weather warnings. Without it they would come back the next time:
// the list also offers the favorite and the recently viewed ones.

export const HIDDEN_ALERT_CITIES_STORAGE_KEY = 'skyhood:hidden-alert-cities';

export function hiddenAlertCities(): number[] {
  try {
    const stored: unknown = JSON.parse(
      localStorage.getItem(HIDDEN_ALERT_CITIES_STORAGE_KEY) ?? '[]'
    );
    return Array.isArray(stored) ? stored.filter(id => typeof id === 'number') : [];
  } catch {
    // Storage is blocked or damaged: nothing is hidden.
    return [];
  }
}

export function saveHiddenAlertCities(ids: number[]): void {
  try {
    if (ids.length > 0) localStorage.setItem(HIDDEN_ALERT_CITIES_STORAGE_KEY, JSON.stringify(ids));
    else localStorage.removeItem(HIDDEN_ALERT_CITIES_STORAGE_KEY);
  } catch {
    // Storage is blocked: then the city is offered again next time.
  }
}
