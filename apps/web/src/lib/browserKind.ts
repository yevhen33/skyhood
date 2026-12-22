/** Browsers whose location settings are found in different places. */
export type BrowserKind = 'iosSafari' | 'ios' | 'android' | 'macSafari' | 'firefox' | 'desktop';

/** Only to pick the right instructions: a wrong guess shows steps for another browser. */
export function detectBrowserKind({
  userAgent,
  maxTouchPoints
}: Pick<Navigator, 'userAgent' | 'maxTouchPoints'> = navigator): BrowserKind {
  // An iPad says it is a Mac, but no Mac has a touch screen.
  const isIos =
    /iPhone|iPad|iPod/.test(userAgent) || (userAgent.includes('Macintosh') && maxTouchPoints > 1);
  if (isIos) return /CriOS|FxiOS|EdgiOS|OPT\/|GSA\//.test(userAgent) ? 'ios' : 'iosSafari';
  if (userAgent.includes('Android')) return 'android';
  if (userAgent.includes('Firefox/')) return 'firefox';
  if (userAgent.includes('Safari/') && !/Chrome|Chromium/.test(userAgent)) return 'macSafari';
  return 'desktop';
}
