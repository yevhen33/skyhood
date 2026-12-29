/** For when the part of the chat that had the focus is gone. */
export function focusPage(): void {
  document.getElementById('main')?.focus({ preventScroll: true });
}
